import { v } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import { query } from './_generated/server';
import { eventRow, placeRow } from './feed';
import { followedIds } from './follows';
import { authUserId } from './lib/access';
import { fitsAge } from './lib/age';
import { activeDeal, dealValidAt } from './lib/deals';
import { dealUntil, nightOf } from './lib/evening';
import { covers, spans, type Hours } from './lib/hours';
import { proofOf } from './lib/hype';
import { buildEvening, eventPriceLevel, placeStopType, type Candidate } from './lib/surprise';
import { fromWallClock } from './lib/time';
import { classify, weatherFactor } from './lib/weather';
import { walksOf } from './walks';
import { forecast } from './weather';

const CAP = 200; // shortcut: same in-memory scan as the feed, fine for one city

// Hype as the feed ranks it (lib/rank.ts hypeWeight): only the two computed levels, never on "listed" entries.
const hypeOf = (doc: Parameters<typeof proofOf>[0], tier: Parameters<typeof proofOf>[1]) => {
  const proof = proofOf(doc, tier);
  return proof === 'angesagt' ? 1 : proof === 'beliebt' ? 0.5 : 0;
};

/**
 * "Überrasch mich" (docs/tech/SURPRISE_ME.md): one evening of 1–4 stops for tonight, from `startAt` (else now) → 02:00,
 * or null when nothing fits. `seed` comes from the client: a new one is "Neu mischen" (queries must stay deterministic).
 * Signed in, followed places (and organizers) count as a personal signal.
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
    startAt: v.optional(v.number()), // "Wann geht's los?"
    keep: v.optional(v.array(v.string())), // stop ids kept through "Neu mischen" (event or place ids)
  },
  handler: async (ctx, args) => {
    const city = await ctx.db.query('cities').withIndex('by_slug', (q) => q.eq('slug', args.citySlug)).unique();
    if (!city) return null;
    const tz = city.timezone;
    const { day, midnight } = nightOf(args.now, tz);
    const windowEnd = Math.min(fromWallClock(day.y, day.m, day.d + 1, 2, tz), args.endBy ?? Infinity);
    if (windowEnd <= args.now) return null;

    const userId = await authUserId(ctx);
    const [places, events, rows, followed] = await Promise.all([
      ctx.db.query('places').withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'published')).take(CAP),
      ctx.db
        .query('events')
        .withIndex('by_city_status_start', (q) =>
          q.eq('cityId', city._id).eq('status', 'published').gte('startsAt', args.now).lt('startsAt', windowEnd),
        )
        .take(CAP),
      forecast(ctx, city._id),
      userId ? followedIds(ctx, userId) : new Set<string>(),
    ]);
    const published = new Map(places.map((p) => [p._id as string, p]));
    const [deals, walk] = await Promise.all([
      Promise.all([...published.keys()].map(async (id) => [id, await activeDeal(ctx, id as Doc<'places'>['_id'])] as const)).then((d) => new Map<string, Doc<'deals'> | null>(d)),
      walksOf(ctx, [...published.keys()]),
    ]);
    // A deal counts when it is valid then and its smallest tier fits the group. shortcut: ignores the deal's age rule.
    const dealAt = (placeId: string | undefined) => (ms: number) => {
      const d = placeId ? deals.get(placeId) : null;
      return !!d && dealValidAt(d, ms, tz) && d.tiers.some((t) => t.minGroupSize <= args.groupSize);
    };

    // Opening hours in minutes since the night's midnight (lib/hours.ts), read once per place. Unknown hours: lib/surprise.ts decides.
    const openOf = (hours: Hours | undefined) => {
      if (!hours) return undefined;
      const open = spans(hours, day, 2);
      return (from: number, to: number) => covers(open, (from - midnight) / 60_000, (to - midnight) / 60_000);
    };
    const candidates: Candidate[] = [
      ...[...published.values()].flatMap((p): Candidate[] => {
        const type = placeStopType(p.categories);
        return type
          ? [{ id: p._id, kind: 'place', venue: p._id, type, lat: p.lat, lng: p.lng, start: null, end: null, setting: p.setting, categories: p.categories, price: p.priceLevel, dealAt: dealAt(p._id), open: openOf(p.hours), followed: followed.has(p._id), hype: hypeOf(p, p.tier ?? 'normal') }]
          : [];
      }),
      ...events
        .filter((e) => fitsAge(e, args.age) && (!e.placeId || published.has(e.placeId)))
        .map((e): Candidate => {
          const p = e.placeId ? published.get(e.placeId) : undefined;
          return {
            id: e._id,
            kind: 'event',
            venue: e.placeId,
            type: 'event',
            lat: p?.lat ?? null,
            lng: p?.lng ?? null,
            start: e.startsAt,
            end: e.endsAt ?? null,
            setting: e.setting,
            categories: e.categories,
            price: eventPriceLevel(e.isFree, e.priceMin ?? null),
            dealAt: dealAt(e.placeId),
            // Following the organizer counts like following its place, as in the feed (lib/rank.ts).
            followed: (!!e.placeId && followed.has(e.placeId)) || (!!e.organizerId && followed.has(e.organizerId)),
            hype: hypeOf(e, e.tier ?? p?.tier ?? 'normal'),
          };
        }),
    ];

    const placeOfEvent = new Map(events.flatMap((e) => (e.placeId ? [[e._id as string, e.placeId as string] as const] : [])));
    const evening = buildEvening(candidates, {
      now: args.now,
      startAt: args.startAt,
      midnight,
      // Walks are stored between places: an event walks from its place.
      walk: (a, b) => walk(placeOfEvent.get(a) ?? a, placeOfEvent.get(b) ?? b),
      windowEnd,
      budget: args.budget,
      vibe: args.vibe,
      tour: args.tour,
      startId: args.startPlaceId,
      keep: args.keep?.slice(0, 4),
      seed: args.seed,
      weather: (from, to, setting) => weatherFactor(classify(rows, from, to, args.now), setting),
    });

    if (!evening) return null;
    const eventById = new Map(events.map((e) => [e._id as string, e]));
    const base = (s: (typeof evening.stops)[number], placeId: string | undefined) => ({
      at: s.at,
      end: s.end ?? null,
      leg: s.leg ?? null,
      why: s.why ?? null,
      dealUntil: s.why === 'deal' ? dealUntil(dealAt(placeId), s.at, windowEnd) : null,
    });
    return {
      relaxed: evening.relaxed,
      single: evening.single ?? false,
      stops: await Promise.all(
        evening.stops.map(async (s) => {
          if (s.kind === 'place') {
            const p = published.get(s.id)!;
            const d = deals.get(s.id) ?? null;
            return { kind: 'place' as const, ...base(s, s.id), place: await placeRow(ctx, p, d && dealValidAt(d, s.at, tz) ? d : null) };
          }
          const e = eventById.get(s.id)!;
          const p = e.placeId ? (published.get(e.placeId) ?? null) : null;
          const d = e.placeId ? (deals.get(e.placeId) ?? null) : null;
          return { kind: 'event' as const, ...base(s, e.placeId), event: await eventRow(ctx, e, p, d && dealValidAt(d, e.startsAt, tz) ? d : null) };
        }),
      ),
    };
  },
});
