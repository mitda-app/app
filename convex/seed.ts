import { internal } from './_generated/api';
import { internalMutation } from './_generated/server';
import type { Id } from './_generated/dataModel';
import { ensureHouse } from './lib/access';
import places from './data/chemnitz-places.json';

// Real Chemnitz venues from OpenStreetMap (© OpenStreetMap contributors, ODbL); refresh the file with `node scripts/scrape-places.mjs`.
// Run: npx convex run seed:run. Safe to rerun: new places are added, old house-owned ones not in the file are removed
// (with their deals and events); claimed places stay. Everything belongs to the house organizer ("mitda Redaktion"),
// so admins edit it with the venue forms and venues can claim it. No events or deals are seeded: they need a real source.

const TZ = 'Europe/Berlin';

export const run = internalMutation({
  args: {},
  handler: async (ctx) => {
    const city = await ctx.db.query('cities').withIndex('by_slug', (q) => q.eq('slug', 'chemnitz')).unique();
    const cityId: Id<'cities'> =
      city?._id ??
      (await ctx.db.insert('cities', { name: 'Chemnitz', slug: 'chemnitz', timezone: TZ, lat: 50.8323, lng: 12.9253 }));

    const organizerId = await ensureHouse(ctx, cityId);
    const now = Date.now();
    const existing = await ctx.db.query('places').withIndex('by_city', (q) => q.eq('cityId', cityId)).collect();
    const names = new Set(places.map((p) => p.name));
    const have = new Set(existing.map((p) => p.name));

    // Drop house-owned places that are not in the data (e.g. the old fictional ones) with everything attached.
    const gone = existing.filter((p) => (!p.organizerId || p.organizerId === organizerId) && !names.has(p.name));
    const goneIds = new Set(gone.map((p) => p._id));
    const events = await ctx.db.query('events').withIndex('by_city_status_start', (q) => q.eq('cityId', cityId)).collect();
    for (const e of events) if (e.source === 'sample' || (e.placeId && goneIds.has(e.placeId))) await ctx.db.delete(e._id);
    for (const p of gone) {
      for (const d of await ctx.db.query('deals').withIndex('by_place_status', (q) => q.eq('placeId', p._id)).collect()) await ctx.db.delete(d._id);
      await ctx.db.delete(p._id);
    }

    let added = 0;
    for (const p of places) {
      if (have.has(p.name)) continue;
      await ctx.db.insert('places', {
        cityId,
        name: p.name,
        lat: p.lat,
        lng: p.lng,
        address: p.address,
        categories: p.categories,
        setting: p.setting as 'indoor' | 'outdoor' | 'mixed',
        priceLevel: 2, // OSM has no price data; neutral until a venue sets it
        tags: p.tags,
        verifiedAt: now,
        status: 'published',
        organizerId,
      });
      added++;
    }
    await ctx.scheduler.runAfter(0, internal.stock.fill, {}); // free photos for entries without one (convex/stock.ts)
    return { cityId, added, removed: gone.length };
  },
});
