import { internalMutation } from './_generated/server';
import type { Id } from './_generated/dataModel';
import { fromWallClock, wallClock } from './lib/time';

// Fictional sample data (owner decision 2026-11-25). Run: npx convex run seed:run
// Safe to rerun: keeps city/places/deals, replaces sample events with fresh dates.

const TZ = 'Europe/Berlin';

const PLACES = [
  { name: 'Kellerbar Rotlicht', cat: ['bar'], setting: 'indoor', price: 1, tags: ['student'], lat: 50.8342, lng: 12.9221 },
  { name: 'Biergarten am Teich', cat: ['bar', 'beergarden'], setting: 'outdoor', price: 2, tags: [], lat: 50.8251, lng: 12.9102 },
  { name: 'Studentenclub Kiste', cat: ['club'], setting: 'indoor', price: 1, tags: ['student', 'alcohol_free_friendly'], lat: 50.8131, lng: 12.9299 },
  { name: 'Kulturfabrik Süd', cat: ['culture', 'music'], setting: 'mixed', price: 2, tags: ['alcohol_free_friendly'], lat: 50.8215, lng: 12.9367 },
  { name: 'Boulderhalle Wandwerk', cat: ['sport'], setting: 'indoor', price: 2, tags: ['alcohol_free_friendly'], lat: 50.8398, lng: 12.9412 },
  { name: 'Café Zwischenzeit', cat: ['cafe'], setting: 'indoor', price: 1, tags: ['alcohol_free_friendly', 'free'], lat: 50.8317, lng: 12.9246 },
  { name: 'Bowlingcenter Neun', cat: ['activity'], setting: 'indoor', price: 2, tags: [], lat: 50.8452, lng: 12.9180 },
] as const;

const DEALS: Record<string, { title: string; weekdays: number[]; from?: string; to?: string; age18: boolean; tiers: { minGroupSize: number; perk: string }[] }> = {
  'Kellerbar Rotlicht': {
    title: 'Dienstags-Retter',
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    from: '19:00',
    to: '02:00',
    age18: true,
    tiers: [
      { minGroupSize: 4, perk: 'Runde Shots aufs Haus' },
      { minGroupSize: 8, perk: 'Reservierter Tisch + Pitcher' },
    ],
  },
  'Bowlingcenter Neun': {
    title: 'Gruppenbahn',
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    age18: false,
    tiers: [{ minGroupSize: 6, perk: 'Zweite Bahnstunde gratis' }],
  },
};

// dayOffset from today, local hour, place, title, categories, price in cents (null = free)
const EVENTS: [number, number, string, string, string[], number | null][] = [
  [0, 20, 'Kellerbar Rotlicht', 'Kneipenquiz: Chemnitz-Edition', ['quiz'], null],
  [0, 21, 'Kulturfabrik Süd', 'Open Mic Night', ['music', 'culture'], null],
  [0, 19, 'Boulderhalle Wandwerk', 'Afterwork-Bouldern', ['sport'], 1200],
  [0, 22, 'Studentenclub Kiste', 'Clubnacht', ['party'], 300],
  [1, 20, 'Café Zwischenzeit', 'Spieleabend', ['games'], null],
  [2, 19, 'Bowlingcenter Neun', 'Black-Light-Bowling', ['activity'], 900],
  [2, 23, 'Studentenclub Kiste', 'Indie Disko', ['party', 'music'], 500],
  [3, 15, 'Biergarten am Teich', 'Flohmarkt & Glühwein', ['market'], null],
  [3, 21, 'Kulturfabrik Süd', 'Konzert: Lokale Bands', ['music'], 1200],
  [3, 22, 'Kellerbar Rotlicht', 'Karaoke-Samstag', ['party'], null],
  [4, 11, 'Café Zwischenzeit', 'Lesecafé', ['culture'], null],
  [4, 18, 'Kulturfabrik Süd', 'Kurzfilmabend', ['culture'], 600],
  [5, 20, 'Kellerbar Rotlicht', 'Kneipenquiz', ['quiz'], null],
];

export const run = internalMutation({
  args: {},
  handler: async (ctx) => {
    const city = await ctx.db.query('cities').withIndex('by_slug', (q) => q.eq('slug', 'chemnitz')).unique();
    const cityId: Id<'cities'> =
      city?._id ??
      (await ctx.db.insert('cities', { name: 'Chemnitz', slug: 'chemnitz', timezone: TZ, lat: 50.8323, lng: 12.9253 }));

    const now = Date.now();
    const placeIds = new Map<string, Id<'places'>>();
    const existing = await ctx.db.query('places').withIndex('by_city', (q) => q.eq('cityId', cityId)).collect();
    for (const p of PLACES) {
      const found = existing.find((e) => e.name === p.name);
      const id =
        found?._id ??
        (await ctx.db.insert('places', {
          cityId,
          name: p.name,
          lat: p.lat,
          lng: p.lng,
          address: 'Beispielstraße 1, 09111 Chemnitz',
          categories: [...p.cat],
          setting: p.setting,
          priceLevel: p.price,
          tags: [...p.tags],
          verifiedAt: now,
          status: 'published',
        }));
      placeIds.set(p.name, id);
      const deal = DEALS[p.name];
      if (!found && deal) {
        await ctx.db.insert('deals', {
          placeId: id,
          title: deal.title,
          validWeekdays: deal.weekdays,
          validFromTime: deal.from,
          validToTime: deal.to,
          requiresAge18: deal.age18,
          status: 'active',
          tiers: deal.tiers,
        });
      }
    }

    const old = await ctx.db
      .query('events')
      .withIndex('by_city_status_start', (q) => q.eq('cityId', cityId))
      .collect();
    for (const e of old) if (e.source === 'sample') await ctx.db.delete(e._id);

    const today = wallClock(now, TZ);
    for (const [day, hour, placeName, title, categories, price] of EVENTS) {
      const place = PLACES.find((p) => p.name === placeName)!;
      await ctx.db.insert('events', {
        cityId,
        placeId: placeIds.get(placeName),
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
      });
    }
    return { cityId, events: EVENTS.length };
  },
});
