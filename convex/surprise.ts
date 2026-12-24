import { v } from 'convex/values';

import { query } from './_generated/server';
import { eventRow, eventsIn, placeRow } from './feed';
import { followedIds } from './follows';
import { optionalUser } from './lib/access';
import { fitsAge } from './lib/age';
import { cityBySlug } from './lib/city';
import { byPlace, pickDeal } from './lib/deals';
import { dealUntil, nightClock } from './lib/evening';
import { confirmedHours, covers, spans, type Hours } from './lib/hours';
import { proofOf } from './lib/hype';
import { hypeLevel } from './lib/rank';
import { buildEvening, dealCounts, eventPriceLevel, placeAgeMin, placeStopType, type Candidate, type Vibe } from './lib/surprise';
import { DAY, fromWallClock, MIN } from './lib/time';
import { classify, weatherFactor } from './lib/weather';
import { cityWalks } from './walks';
import { forecast } from './weather';

// shortcut: the region's published places in one in-memory scan, the feed's and the search's limit (feed.ts SAMPLE_CAP); index places by stop type past that
const CAP = 1000;
const DAYS_AHEAD = 7; // the day menu reaches a week (src/screens/surprise/start.ts)

// Hype as the feed ranks it (lib/rank.ts): only the two computed levels, never on "listed" entries.
const hypeOf = (doc: Parameters<typeof proofOf>[0], tier: Parameters<typeof proofOf>[1]) => hypeLevel(proofOf(doc, tier));
const vibe = v.union(...(['chill', 'party', 'kultur', 'aktiv'] satisfies Vibe[]).map((x) => v.literal(x)));

/**
 * "Überrasch mich" (docs/tech/SURPRISE_ME.md): one evening of 1–4 stops from `startAt` (else now) → 02:00 of that night,
 * or null when nothing fits. `startAt` on a later day builds that day's evening: its events, that weekday's hours, the
 * deals valid then, no hype (that is about now). `seed` comes from the client: a new one is "Neu mischen" (queries must
 * stay deterministic). Signed in, followed places (and organizers) count as a personal signal, a muted place or series
 * is never a stop and a turned-down category only when nothing else builds an evening ("Weniger davon").
 * `age` (AGE.md): a known under-18 gets no stop that does not fit (`placeAgeMin`, an event's own rule), an evening that
 * ends at midnight, no Kneipentour, and deals only as far as they are theirs (`dealCounts`). Unknown sees everything.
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
    const begin = Math.max(args.now, Number.isFinite(args.startAt) ? args.startAt! : 0);
    if (begin > args.now + (DAYS_AHEAD + 1) * DAY) return null;
    const { day, midnight } = nightClock(begin, tz);
    const tonight = midnight === nightClock(args.now, tz).midnight;
    const { age } = args;
    const minor = age !== undefined && age < 18;
    // shortcut: every known under-18 is home by midnight (16 and 17 may stay out that long alone, under 16 with a guardian only); refine per age once a venue can say its own rule.
    const windowEnd = Math.min(fromWallClock(day.y, day.m, day.d + 1, minor ? 0 : 2, tz), args.endBy ?? Infinity);
    if (windowEnd <= begin) return null;
    const tour = !!args.tour && !minor;
    const startPlaceId = tour ? args.startPlaceId : undefined;

    const user = await optionalUser(ctx);
    const less = user?.less;
    const [places, events, rows, followed, active, walk] = await Promise.all([
      ctx.db.query('places').withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'published')).take(CAP),
      // What's on, as in the feed: a festival that is still running counts too (it joins from now on). No exhibition of months: its evening is its place's hours.
      eventsIn(ctx, city._id, begin, windowEnd, { long: false }),
      forecast(ctx, city._id),
      user ? followedIds(ctx, user._id) : new Set<string>(),
      // One read for every active deal instead of one per place. shortcut: 1000 active deals in total; add cityId to deals past that.
      ctx.db.query('deals').withIndex('by_status', (q) => q.eq('status', 'active')).take(1000),
      cityWalks(ctx, city._id),
    ]);
    const published = new Map(places.map((p) => [p._id as string, p]));
    // A region past the scan: what the evening is asked to hold is read by id (the events' places, the tour's start, kept stops).
    if (places.length === CAP) {
      const asked = new Set([...events.map((e) => e.placeId as string | undefined), startPlaceId, ...(args.keep?.slice(0, 4) ?? [])]);
      await Promise.all(
        [...asked].map(async (x) => {
          const id = x && !published.has(x) ? ctx.db.normalizeId('places', x) : null;
          const p = id && (await ctx.db.get(id));
          if (p && p.status === 'published' && p.cityId === city._id) published.set(p._id, p);
        }),
      );
    }
    // Every active deal of each published place; the one guests get at a time is `pickDeal`'s (lib/deals.ts).
    const deals = byPlace(active.filter((d) => published.has(d.placeId)));
    const dealOf = (placeId: string | undefined, ms: number) => pickDeal((placeId && deals.get(placeId)) || [], ms, tz);
    // A deal counts when it is the place's deal then, a tier fits the group and the planner may have it (alcohol-free when too young).
    const dealAt = (placeId: string | undefined) => (ms: number) => {
      const deal = dealOf(placeId, ms);
      return !!deal && dealCounts(deal, args.groupSize, age);
    };
    // "Weniger davon" (RANKING.md). What the guest picked themselves (the tour's start, a kept stop) stays.
    const own = new Set([startPlaceId, ...(args.keep ?? [])]);
    const muted = (id: string | undefined) => !!id && !!less?.places.some((p) => p === id) && !own.has(id);
    const down = (categories: string[]) => !!less && categories.some((c) => less.categories.includes(c));

    // Opening hours in minutes since the night's midnight (lib/hours.ts), read once per place. Unknown hours: lib/surprise.ts decides.
    const openOf = (hours: Hours | undefined) => {
      if (!hours) return undefined;
      const open = spans(hours, day, 2);
      return (from: number, to: number) => covers(open, (from - midnight) / MIN, (to - midnight) / MIN);
    };
    const candidates: Candidate[] = [
      ...[...published.values()].flatMap((p): Candidate[] => {
        const type = placeStopType(p.categories);
        return type && fitsAge({ ageMin: p.ageMin ?? placeAgeMin(p.categories), ageMax: p.ageMax }, age) && !muted(p._id)
          ? [{ id: p._id, kind: 'place', venue: p._id, type, lat: p.lat, lng: p.lng, start: null, end: null, setting: p.setting, categories: p.categories, price: p.priceLevel, dealAt: dealAt(p._id), open: openOf(confirmedHours(p.hours, day)), followed: followed.has(p._id), hype: tonight ? hypeOf(p, p.tier ?? 'normal') : 0, less: down(p.categories) }]
          : [];
      }),
      ...events
        .filter((e) => (e.tickets !== 'soldOut' || own.has(e._id)) && fitsAge(e, age) && (!e.placeId || published.has(e.placeId)))
        .filter((e) => own.has(e._id) || !(muted(e.placeId) || (e.seriesId && less?.series.includes(e.seriesId))))
        .map((e): Candidate => {
          const p = e.placeId ? published.get(e.placeId) : undefined;
          return {
            id: e._id,
            kind: 'event',
            venue: e.placeId,
            type: 'event',
            lat: p?.lat ?? null,
            lng: p?.lng ?? null,
            start: Math.max(e.startsAt, begin), // already on: the group joins from the start of its evening
            end: e.endsAt ?? null,
            setting: e.setting,
            categories: e.categories,
            price: eventPriceLevel(e.isFree, e.priceMin ?? null),
            dealAt: dealAt(e.placeId),
            // Following the organizer counts like following its place, as in the feed (lib/rank.ts).
            followed: (!!e.placeId && followed.has(e.placeId)) || (!!e.organizerId && followed.has(e.organizerId)),
            hype: tonight ? hypeOf(e, e.tier ?? p?.tier ?? 'normal') : 0,
            less: down(e.categories),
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
      tour,
      startId: startPlaceId,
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
            return { kind: 'place' as const, ...base(s, s.id), place: await placeRow(ctx, p, dealOf(s.id, s.at)) };
          }
          const e = eventById.get(s.id)!;
          const p = e.placeId ? (published.get(e.placeId) ?? null) : null;
          return { kind: 'event' as const, ...base(s, e.placeId), event: await eventRow(ctx, e, p, dealOf(e.placeId, s.at)) };
        }),
      ),
    };
  },
});

/**
 * How far the programme reaches: the start of the region's last published event, null without one. The day menu of
 * Überrasch mich offers only the nights up to it. No clock in the args: one cached answer per region.
 */
export const horizon = query({
  args: { citySlug: v.string() },
  handler: async (ctx, { citySlug }) => {
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return null;
    const last = await ctx.db
      .query('events')
      .withIndex('by_city_status_start', (q) => q.eq('cityId', city._id).eq('status', 'published'))
      .order('desc')
      .first();
    return last?.startsAt ?? null;
  },
});
