import { v } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import { query } from './_generated/server';
import { eventRow, placeRow } from './feed';
import { fitsAge } from './lib/age';
import { activeDeal, dealValidAt } from './lib/deals';
import { covers, spans, type Hours } from './lib/hours';
import { buildEvenings, eventPriceLevel, placeStopType, type Candidate } from './lib/surprise';
import { fromWallClock, wallClock } from './lib/time';
import { classify, weatherFactor } from './lib/weather';
import { forecast } from './weather';

const CAP = 200; // shortcut: same in-memory scan as the feed, fine for one city

/**
 * "Überrasch mich" (docs/tech/SURPRISE_ME.md): up to 3 evenings of 1–4 stops for tonight, now → 02:00.
 * `seed` comes from the client: a new one is "Neu mischen" (queries must stay deterministic).
 */
export const build = query({
  args: {
    citySlug: v.string(),
    now: v.number(),
    seed: v.number(),
    groupSize: v.number(),
    budget: v.number(), // 1–3
    vibe: v.optional(v.union(v.literal('chill'), v.literal('party'), v.literal('kultur'), v.literal('aktiv'))),
    tour: v.optional(v.boolean()),
    startPlaceId: v.optional(v.string()),
    age: v.optional(v.number()),
    // Getting home (SURPRISE_ME.md item 5): end the evening by then, the last connection minus the way to it. Only a time: the home stays on the device.
    endBy: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const city = await ctx.db.query('cities').withIndex('by_slug', (q) => q.eq('slug', args.citySlug)).unique();
    if (!city) return [];
    const tz = city.timezone;
    const w = wallClock(args.now, tz);
    const windowEnd = Math.min(fromWallClock(w.y, w.m, w.h < 6 ? w.d : w.d + 1, 2, tz), args.endBy ?? Infinity);
    if (windowEnd <= args.now) return [];

    const [places, events, rows] = await Promise.all([
      ctx.db.query('places').withIndex('by_city', (q) => q.eq('cityId', city._id)).take(CAP),
      ctx.db
        .query('events')
        .withIndex('by_city_status_start', (q) =>
          q.eq('cityId', city._id).eq('status', 'published').gte('startsAt', args.now).lt('startsAt', windowEnd),
        )
        .take(CAP),
      forecast(ctx, city._id),
    ]);
    const published = new Map(places.filter((p) => p.status === 'published').map((p) => [p._id as string, p]));
    const deals = new Map<string, Doc<'deals'> | null>(
      await Promise.all([...published.keys()].map(async (id) => [id, await activeDeal(ctx, id as Doc<'places'>['_id'])] as const)),
    );
    // A deal counts when it is valid then and its smallest tier fits the group. shortcut: ignores the deal's age rule.
    const dealAt = (placeId: string | undefined) => (ms: number) => {
      const d = placeId ? deals.get(placeId) : null;
      return !!d && dealValidAt(d, ms, tz) && d.tiers.some((t) => t.minGroupSize <= args.groupSize);
    };

    // Opening hours in minutes since today's midnight (lib/hours.ts), read once per place. Unknown hours: lib/surprise.ts decides.
    const midnight = Math.floor(args.now / 60_000) * 60_000 - (w.h * 60 + w.min) * 60_000;
    const openOf = (hours: Hours | undefined) => {
      if (!hours) return undefined;
      const open = spans(hours, w, 2);
      return (from: number, to: number) => covers(open, (from - midnight) / 60_000, (to - midnight) / 60_000);
    };
    const candidates: Candidate[] = [
      ...[...published.values()].flatMap((p): Candidate[] => {
        const type = placeStopType(p.categories);
        return type
          ? [{ id: p._id, kind: 'place', type, lat: p.lat, lng: p.lng, start: null, end: null, setting: p.setting, categories: p.categories, price: p.priceLevel, dealAt: dealAt(p._id), open: openOf(p.hours) }]
          : [];
      }),
      ...events
        .filter((e) => fitsAge(e, args.age) && (!e.placeId || published.has(e.placeId)))
        .map((e): Candidate => {
          const p = e.placeId ? published.get(e.placeId) : undefined;
          return {
            id: e._id,
            kind: 'event',
            type: 'event',
            lat: p?.lat ?? null,
            lng: p?.lng ?? null,
            start: e.startsAt,
            end: e.endsAt ?? null,
            setting: e.setting,
            categories: e.categories,
            price: eventPriceLevel(e.isFree, e.priceMin ?? null),
            dealAt: dealAt(e.placeId),
          };
        }),
    ];

    const evenings = buildEvenings(candidates, {
      now: args.now,
      windowEnd,
      budget: args.budget,
      vibe: args.vibe,
      tour: args.tour,
      startId: args.startPlaceId,
      seed: args.seed,
      weather: (from, to, setting) => weatherFactor(classify(rows, from, to, args.now), setting),
    });

    const eventById = new Map(events.map((e) => [e._id as string, e]));
    return Promise.all(
      evenings.map(async (evening) => ({
        relaxed: evening.relaxed,
        single: evening.single ?? false,
        stops: await Promise.all(
          evening.stops.map(async (s) => {
            if (s.kind === 'place') {
              const p = published.get(s.id)!;
              const d = deals.get(s.id) ?? null;
              return { kind: 'place' as const, at: s.at, end: s.end ?? null, place: await placeRow(ctx, p, d && dealValidAt(d, s.at, tz) ? d : null) };
            }
            const e = eventById.get(s.id)!;
            const p = e.placeId ? (published.get(e.placeId) ?? null) : null;
            const d = e.placeId ? (deals.get(e.placeId) ?? null) : null;
            return { kind: 'event' as const, at: s.at, end: s.end ?? null, event: await eventRow(ctx, e, p, d && dealValidAt(d, e.startsAt, tz) ? d : null) };
          }),
        ),
      })),
    );
  },
});
