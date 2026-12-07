import { v } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import { query } from './_generated/server';
import { eventRow, eventsIn, placeRow } from './feed';
import { followedIds } from './follows';
import { authUserId } from './lib/access';
import { fitsAge } from './lib/age';
import { cityBySlug } from './lib/city';
import { dealValidAt } from './lib/deals';
import { dealUntil, nightClock } from './lib/evening';
import { confirmedHours, covers, spans, type Hours } from './lib/hours';
import { proofOf } from './lib/hype';
import { hypeLevel } from './lib/rank';
import { buildEvening, eventPriceLevel, placeStopType, type Candidate, type Vibe } from './lib/surprise';
import { fromWallClock, MIN } from './lib/time';
import { classify, weatherFactor } from './lib/weather';
import { cityWalks } from './walks';
import { forecast } from './weather';

const CAP = 200; // shortcut: same in-memory scan as the feed, fine for one city

// Hype as the feed ranks it (lib/rank.ts): only the two computed levels, never on "listed" entries.
const hypeOf = (doc: Parameters<typeof proofOf>[0], tier: Parameters<typeof proofOf>[1]) => hypeLevel(proofOf(doc, tier));
const vibe = v.union(...(['chill', 'party', 'kultur', 'aktiv'] satisfies Vibe[]).map((x) => v.literal(x)));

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
    vibe: v.optional(vibe),
    tour: v.optional(v.boolean()),
    startPlaceId: v.optional(v.string()),
    age: v.optional(v.number()),
    // Getting home (SURPRISE_ME.md item 5): end the evening by then, the last connection minus the way to it. Only a time: the home stays on the device.
    endBy: v.optional(v.number()),
    startAt: v.optional(v.number()), // "Wann geht's los?"
    keep: v.optional(v.array(v.string())), // stop ids kept through "Neu mischen" (event or place ids)
  },
  handler: async (ctx, args) => {
    const city = await cityBySlug(ctx, args.citySlug);
    if (!city) return null;
    const tz = city.timezone;
    const { day, midnight } = nightClock(args.now, tz);
    const windowEnd = Math.min(fromWallClock(day.y, day.m, day.d + 1, 2, tz), args.endBy ?? Infinity);
    if (windowEnd <= args.now) return null;

    const userId = await authUserId(ctx);
    const [places, events, rows, followed, active, walk] = await Promise.all([
      ctx.db.query('places').withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'published')).take(CAP),
      // What's on, as in the feed: a festival that is still running counts too (it joins from now on). No exhibition of months: its evening is its place's hours.
      eventsIn(ctx, city._id, args.now, windowEnd, { long: false }),
      forecast(ctx, city._id),
      userId ? followedIds(ctx, userId) : new Set<string>(),
      // One read for every active deal instead of one per place. shortcut: 1000 active deals in total; add cityId to deals past that.
      ctx.db.query('deals').withIndex('by_status', (q) => q.eq('status', 'active')).take(1000),
      cityWalks(ctx, city._id),
    ]);
    const published = new Map(places.map((p) => [p._id as string, p]));
    // A place's first active deal, as lib/deals.ts activeDeal picks it.
    const deals = new Map<string, Doc<'deals'>>();
    for (const d of active) if (published.has(d.placeId) && !deals.has(d.placeId)) deals.set(d.placeId, d);
    // A deal counts when it is valid then and its smallest tier fits the group. shortcut: ignores the deal's age rule.
    const dealAt = (placeId: string | undefined) => (ms: number) => {
      const d = placeId ? deals.get(placeId) : null;
      return !!d && dealValidAt(d, ms, tz) && d.tiers.some((t) => t.minGroupSize <= args.groupSize);
    };

    // Opening hours in minutes since the night's midnight (lib/hours.ts), read once per place. Unknown hours: lib/surprise.ts decides.
    const openOf = (hours: Hours | undefined) => {
      if (!hours) return undefined;
      const open = spans(hours, day, 2);
      return (from: number, to: number) => covers(open, (from - midnight) / MIN, (to - midnight) / MIN);
    };
    const candidates: Candidate[] = [
      ...[...published.values()].flatMap((p): Candidate[] => {
        const type = placeStopType(p.categories);
        return type
          ? [{ id: p._id, kind: 'place', venue: p._id, type, lat: p.lat, lng: p.lng, start: null, end: null, setting: p.setting, categories: p.categories, price: p.priceLevel, dealAt: dealAt(p._id), open: openOf(confirmedHours(p.hours, day)), followed: followed.has(p._id), hype: hypeOf(p, p.tier ?? 'normal') }]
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
            start: Math.max(e.startsAt, args.now),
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

    // Classified once per stop window: the engine asks again for every route it tries.
    const weatherOf = new Map<string, ReturnType<typeof classify>>();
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
      weather: (from, to, setting) => {
        const k = `${from}-${to}`;
        if (!weatherOf.has(k)) weatherOf.set(k, classify(rows, from, to, args.now));
        return weatherFactor(weatherOf.get(k)!, setting);
      },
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
          return { kind: 'event' as const, ...base(s, e.placeId), event: await eventRow(ctx, e, p, d && dealValidAt(d, s.at, tz) ? d : null) };
        }),
      ),
    };
  },
});
