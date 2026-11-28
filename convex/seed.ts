import { internal } from './_generated/api';
import { internalMutation } from './_generated/server';
import type { Id } from './_generated/dataModel';
import { townsOf } from './cities';
import { ensureHouse } from './lib/access';
import places from './data/chemnitz-places.json';
import type { Stock } from './lib/stock';
import { fromWallClock, wallClock } from './lib/time';
import { townOf } from './lib/town';

// Real Chemnitz venues from OpenStreetMap (© OpenStreetMap contributors, ODbL); refresh the file with `node scripts/scrape-places.mjs`.
// Run: npx convex run seed:run. Safe to rerun: new places are added, old house-owned ones not in the file are removed
// (with their deals and events); claimed places stay. Everything belongs to the house organizer ("mitda Redaktion"),
// so admins edit it with the venue forms and venues can claim it.
// The events are mock data (source 'sample', labelled as such in the app) spread over matching venues; no deals are seeded.

const TZ = 'Europe/Berlin';

// place category, dayOffset from today, local hour, title, event categories, price in cents (null = free)
const EVENTS: [string, number, number, string, string[], number | null][] = [
  ['bar', 0, 20, 'Kneipenquiz', ['quiz'], null],
  ['bar', 1, 21, 'Karaoke-Abend', ['party'], null],
  ['bar', 3, 20, 'Kneipenquiz: Chemnitz-Edition', ['quiz'], null],
  ['bar', 4, 22, 'Live-Musik: Lokale Bands', ['music'], 800],
  ['bar', 6, 19, 'Spieleabend', ['games'], null],
  ['club', 0, 22, 'Clubnacht', ['party'], 300],
  ['club', 2, 23, 'Indie Disko', ['party', 'music'], 500],
  ['club', 4, 23, 'Studentenparty', ['party'], 400],
  ['cafe', 0, 19, 'Spieleabend', ['games'], null],
  ['cafe', 1, 11, 'Lesecafé', ['culture'], null],
  ['cafe', 3, 18, 'Open Mic', ['music', 'culture'], null],
  ['cafe', 5, 10, 'Sonntagsfrühstück', ['market'], 1200],
  ['culture', 1, 19, 'Kurzfilmabend', ['culture'], 600],
  ['culture', 2, 20, 'Konzert', ['music'], 1200],
  ['culture', 3, 20, 'Impro-Theater', ['culture'], 1000],
  ['culture', 5, 17, 'Führung & Gespräch', ['culture'], null],
  ['culture', 6, 20, 'Lesung', ['culture'], 800],
  ['sport', 0, 19, 'Afterwork-Training', ['sport'], 1000],
  ['sport', 2, 18, 'Schnupperkurs', ['sport'], 800],
  ['sport', 5, 14, 'Offenes Spielen', ['sport'], null],
  ['activity', 2, 19, 'Gruppen-Abend', ['activity'], 900],
  ['activity', 4, 18, 'Feierabend-Runde', ['activity'], 700],
  ['activity', 6, 15, 'Familiennachmittag', ['activity'], 600],
];

export const run = internalMutation({
  args: {},
  handler: async (ctx) => {
    const city = await ctx.db.query('cities').withIndex('by_slug', (q) => q.eq('slug', 'chemnitz')).unique();
    const cityId: Id<'cities'> =
      city?._id ??
      (await ctx.db.insert('cities', { name: 'Chemnitz', slug: 'chemnitz', timezone: TZ, lat: 50.8323, lng: 12.9253 }));

    const organizerId = await ensureHouse(ctx, cityId);
    const towns = await townsOf(ctx, cityId);
    const now = Date.now();
    const existing = await ctx.db.query('places').withIndex('by_city', (q) => q.eq('cityId', cityId)).collect();
    const names = new Set(places.map((p) => p.name));
    const have = new Set(existing.map((p) => p.name));

    // Drop house-owned places that are not in the data (e.g. the old fictional ones) with everything attached.
    const gone = existing.filter((p) => (!p.organizerId || p.organizerId === organizerId) && !names.has(p.name));
    const goneIds = new Set(gone.map((p) => p._id));
    const events = await ctx.db.query('events').withIndex('by_city_status_start', (q) => q.eq('cityId', cityId)).collect();
    for (const e of events) if (e.placeId && goneIds.has(e.placeId)) await ctx.db.delete(e._id);
    for (const p of gone) {
      for (const d of await ctx.db.query('deals').withIndex('by_place_status', (q) => q.eq('placeId', p._id)).collect()) await ctx.db.delete(d._id);
      await ctx.db.delete(p._id);
    }
    const sample = events.filter((e) => e.source === 'sample' && !goneIds.has(e.placeId!));
    for (const e of sample) await ctx.db.delete(e._id); // refreshed below with new dates

    let added = 0;
    for (const p of places) {
      const photo = (p as { stockImage?: Stock }).stockImage; // the venue's own geotagged Commons photo, when there is one
      const old = existing.find((e) => e.name === p.name);
      if (old) {
        // Refreshed fields of house-owned places; a claimed place keeps what its venue set.
        if (!old.organizerId || old.organizerId === organizerId) {
          await ctx.db.patch(old._id, { tags: p.tags, categories: p.categories, address: p.address, townId: townOf(p.address, towns)?._id, ...(old.imageId || old.imageUrl || old.imageHidden || !photo ? {} : { stockImage: photo }) });
        }
        continue;
      }
      await ctx.db.insert('places', {
        cityId,
        name: p.name,
        lat: p.lat,
        lng: p.lng,
        address: p.address,
        townId: townOf(p.address, towns)?._id,
        categories: p.categories,
        setting: p.setting as 'indoor' | 'outdoor' | 'mixed',
        priceLevel: 2, // OSM has no price data; neutral until a venue sets it
        tags: p.tags,
        verifiedAt: now,
        status: 'published',
        organizerId,
        stockImage: photo,
      });
      added++;
    }

    // Mock events: the n-th event of a category goes to the n-th of its places, spread over the list.
    const today = wallClock(now, TZ);
    const fresh = await ctx.db.query('places').withIndex('by_city', (q) => q.eq('cityId', cityId)).collect();
    const used: Record<string, number> = {};
    for (const [cat, day, hour, title, categories, price] of EVENTS) {
      const pool = fresh.filter((p) => p.organizerId === organizerId && p.categories.includes(cat) && p.status === 'published');
      if (!pool.length) continue;
      const n = (used[cat] = (used[cat] ?? -1) + 1);
      const place = pool[Math.floor((n + 0.5) * (pool.length / EVENTS.filter((e) => e[0] === cat).length)) % pool.length];
      await ctx.db.insert('events', {
        cityId,
        placeId: place._id,
        title,
        startsAt: fromWallClock(today.y, today.m, today.d + day, hour, TZ),
        categories,
        setting: place.setting,
        isFree: price === null,
        priceMin: price ?? undefined,
        ageMin: categories.includes('party') ? 18 : undefined,
        source: 'sample',
        verifiedAt: now,
        status: 'published',
        organizerId,
      });
    }
    await ctx.scheduler.runAfter(0, internal.stock.fill, {}); // free photos for entries without one (convex/stock.ts)
    await ctx.scheduler.runAfter(0, internal.mirror.backfill, {}); // copies the seeded Commons photos into storage (convex/mirror.ts)
    return { cityId, added, removed: gone.length, events: EVENTS.length };
  },
});
