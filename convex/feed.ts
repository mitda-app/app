import { v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { query, type QueryCtx } from './_generated/server';
import { authUserId } from './lib/access';
import { followedIds } from './follows';
import { hasSignal } from './lib/awareness';
import { dealAt, dealTeaser, dealValidAt } from './lib/deals';
import { cached } from './lib/cache';
import { cityBySlug } from './lib/city';
import { imageFor } from './lib/images';
import { proofOf } from './lib/hype';
import { openAt, openRank } from './lib/hours';
import { hypeWeight, tierWeight } from './lib/rank';
import { isSolo } from './lib/social';
import { cardTime, carried, MAX_RUN_MS } from './lib/span';
import { endOf, feedWindow, wallClock } from './lib/time';
import { classify, tonightWindow, weatherBadge, weatherFactor, type WeatherBadge } from './lib/weather';
import { forecast } from './weather';
import { townName } from './cities';

/** The viewer's followed places and organizers; read only when the "Folge ich" filter is on, so every other feed stays shared in the cache. */
async function myFollows(ctx: QueryCtx) {
  const userId = await authUserId(ctx);
  return userId ? followedIds(ctx, userId) : new Set<string>();
}

/** The town filter: unset = the whole region, null = the region's city itself (no townId), an id = that town only. */
export const townFilter = v.optional(v.union(v.id('towns'), v.null()));
/** A distance step ("bis 10 km"): any of these, null = the city itself. Wins over `town`; older builds send only `town`. */
export const townsFilter = v.optional(v.array(v.union(v.id('towns'), v.null())));
export const inTown = (place: Pick<Doc<'places'>, 'townId'> | null, town: Id<'towns'> | null | undefined, towns?: (Id<'towns'> | null)[]) =>
  towns ? !!place && towns.includes(place.townId ?? null) : town === undefined || (!!place && (place.townId ?? null) === town);

const SAMPLE_CAP = 1000; // shortcut: in-memory filtering, fine for one city; add filtered indexes past ~1k events/week

/** A place's position as clients need it for distances and the map: the pin, and a big site's reach and ways in (src/utils/near.ts). */
export const siteOf = (p: Doc<'places'>) => ({ lat: p.lat, lng: p.lng, radiusM: p.radiusM ?? null, entrances: p.entrances ?? null });

/**
 * The city's published events of [from, to) by start, plus, first, the several-day ones that started before `from`
 * and are still on (convex/lib/span.ts). Every list of "what's on" reads through this, so a festival is in each of its days.
 */
export async function eventsIn(ctx: QueryCtx, cityId: Id<'cities'>, from: number, to?: number) {
  const starting = (lo: number, hi?: number) =>
    ctx.db
      .query('events')
      .withIndex('by_city_status_start', (q) => {
        const lower = q.eq('cityId', cityId).eq('status', 'published').gte('startsAt', lo);
        return hi === undefined ? lower : lower.lt('startsAt', hi);
      })
      .take(SAMPLE_CAP);
  const [before, within] = await Promise.all([starting(from - MAX_RUN_MS, from), starting(from, to)]);
  return [...before.filter((e) => carried(e, from)), ...within];
}

/**
 * One event card row. `place` = its published place or null, `deal` = the deal valid at the event's start or null,
 * `weather` = the card's weather badge (WEATHER.md), only the feed sets it. `proof` = its social-proof label (HYPE.md).
 * `time` = what the card says in a day's list when the event runs over several days (`cardTime`): `startsAt` is then
 * that day's time, and `runsUntil` is set when it is simply on.
 */
export async function eventRow(
  ctx: QueryCtx,
  event: Doc<'events'>,
  place: Doc<'places'> | null,
  deal: Doc<'deals'> | null,
  weather: WeatherBadge = null,
  time: ReturnType<typeof cardTime> = { startsAt: event.startsAt, runsUntil: null },
) {
  const tier = event.tier ?? place?.tier ?? 'normal';
  return {
    _id: event._id,
    title: event.title,
    ...time,
    series: event.seriesId ?? null,
    categories: event.categories,
    isFree: event.isFree,
    priceMin: event.priceMin ?? null,
    ageMin: event.ageMin ?? null,
    ageMax: event.ageMax ?? null,
    tier,
    proof: proofOf(event, tier),
    // Live signals (HYPE.md): "Heute was los" until then, and the end for "Läuft gerade". The client decides with its own clock.
    tonightUntil: event.tonightUntil ?? null,
    endsAt: event.endsAt ?? null,
    fitAgeMin: event.fitAgeMin ?? null,
    fitAgeMax: event.fitAgeMax ?? null,
    solo: isSolo(event, place),
    awareness: hasSignal(event, place), // one badge, no list: the detail page names the signals
    isSample: event.source === 'sample',
    ...(await imageFor(ctx, event, place)),
    place: place ? { _id: place._id, name: place.name, ...siteOf(place), town: await townName(ctx, place) } : null,
    organizerId: event.organizerId ?? null, // for "an event of an organizer you follow" (convex/lib/rank.ts); the id only
    deal: deal ? dealTeaser(deal) : null,
    weather,
  };
}

/** An event card outside the feed (drop, list, saved evening): the row with the deal of its published place valid at its start. */
export async function eventCard(ctx: QueryCtx, event: Doc<'events'>, place: Doc<'places'> | null, tz: string) {
  return eventRow(ctx, event, place, place && (await dealAt(ctx, place._id, event.startsAt, tz)));
}

/**
 * Every active deal by place: the first per place, as `activeDeal` picks it. One read instead of one per place.
 * shortcut: up to SAMPLE_CAP active deals across all cities; add a city to deals past that.
 */
export async function activeDeals(ctx: QueryCtx) {
  const byPlace = new Map<string, Doc<'deals'>>();
  for (const d of await ctx.db.query('deals').withIndex('by_status', (q) => q.eq('status', 'active')).take(SAMPLE_CAP)) {
    if (!byPlace.has(d.placeId)) byPlace.set(d.placeId, d);
  }
  return byPlace;
}

/** One place card row. `now` only where "Neu" may show (the feed). */
export async function placeRow(ctx: QueryCtx, place: Doc<'places'>, deal: Doc<'deals'> | null, weather: WeatherBadge = null, now?: number) {
  return {
    _id: place._id,
    name: place.name,
    ...siteOf(place),
    town: await townName(ctx, place),
    categories: place.categories,
    priceLevel: place.priceLevel,
    tier: place.tier ?? 'normal',
    proof: proofOf(place, place.tier ?? 'normal', now),
    tonightUntil: place.tonightUntil ?? null, // "Heute was los" until then (HYPE.md "Live signals")
    isFree: place.tags.includes('free'),
    solo: isSolo(null, place),
    awareness: hasSignal(place),
    hours: place.hours ?? null, // the client words it with its own clock (src/components/hours.tsx)
    ...(await imageFor(ctx, place)),
    deal: deal ? dealTeaser(deal) : null,
    weather,
  };
}

export const list = query({
  args: {
    citySlug: v.string(),
    range: v.union(
      v.literal('tonight'),
      v.literal('tomorrow'),
      v.literal('weekend'),
      v.literal('week'),
      // Single nights 2 … 6 days ahead (the day strip): convex/lib/time.ts.
      v.literal('day2'),
      v.literal('day3'),
      v.literal('day4'),
      v.literal('day5'),
      v.literal('day6'),
    ),
    // Client passes its clock; queries can't use Date.now() without losing caching.
    now: v.number(),
    free: v.optional(v.boolean()),
    deals: v.optional(v.boolean()),
    indoor: v.optional(v.boolean()),
    alcoholFree: v.optional(v.boolean()),
    solo: v.optional(v.boolean()), // "Auch solo"
    awareness: v.optional(v.boolean()), // at least one awareness signal (convex/lib/awareness.ts)
    following: v.optional(v.boolean()), // only places and organizers the signed-in user follows; nothing for guests
    openNow: v.optional(v.boolean()), // "Jetzt offen" narrows places only (feed.places); events keep their own time
    category: v.optional(v.string()),
    town: townFilter,
    towns: townsFilter,
  },
  handler: async (ctx, args) => {
    const city = await cityBySlug(ctx, args.citySlug);
    if (!city) return [];

    const [from, to] = feedWindow(args.range, args.now, city.timezone);
    const events = await eventsIn(ctx, city._id, from, to);

    const [get, deals] = [cached(ctx), await activeDeals(ctx)];
    const items = await Promise.all(
      events.map(async (event) => {
        const place = await get(event.placeId);
        const deal = (event.placeId && deals.get(event.placeId)) || null;
        // A festival's second day: the card, the deal and the weather are that day's, not the opening's.
        const time = cardTime(event, from, to, args.now);
        const dealValid = deal && dealValidAt(deal, time.startsAt, city.timezone) ? deal : null;
        return { event, time, place: place?.status === 'published' ? place : null, deal: dealValid };
      }),
    );

    const followed = args.following ? await myFollows(ctx) : null;
    const visible = items.filter(({ event, place, deal }) => {
      if (!inTown(place, args.town, args.towns)) return false;
      if (args.solo && !isSolo(event, place)) return false;
      if (args.awareness && !hasSignal(event, place)) return false;
      if (followed && !(place && followed.has(place._id)) && !(event.organizerId && followed.has(event.organizerId))) return false;
      if (args.free && !event.isFree) return false;
      if (args.deals && !deal) return false;
      if (args.indoor && event.setting === 'outdoor') return false;
      if (args.alcoholFree && !place?.tags.includes('alcohol_free_friendly')) return false;
      if (args.category && !event.categories.includes(args.category)) return false;
      return true;
    });
    // The list stays in time order; weather only badges outdoor events (they may still happen, the organizer decides).
    // Ranking ("Für dich", picks, compact rows) happens on the client from tier + fitAge: docs/tech/RANKING.md.
    const rows = await forecast(ctx, city._id);
    return Promise.all(
      visible.map(({ event, time, place, deal }) => {
        const w = classify(rows, time.startsAt, Math.min(endOf({ startsAt: time.startsAt, endsAt: event.endsAt }), to), args.now);
        return eventRow(ctx, event, place, deal, weatherBadge(w, event.setting), time);
      }),
    );
  },
});

const PLACE_CAP = 30;

/**
 * Places for the feed's "Orte" section: they have no time, so the same filters apply minus the range.
 * Open now first (with `now`), then by editorial tier × hype × deal (×2) × tonight's weather factor (rain: indoor first), then by name. The viewer's own
 * fit is applied on the client (docs/tech/RANKING.md), so this query stays shared in the cache.
 */
export const places = query({
  args: {
    citySlug: v.string(),
    now: v.optional(v.number()), // for tonight's weather; without it no weather ranking
    free: v.optional(v.boolean()),
    deals: v.optional(v.boolean()),
    indoor: v.optional(v.boolean()),
    alcoholFree: v.optional(v.boolean()),
    solo: v.optional(v.boolean()), // "Auch solo"
    awareness: v.optional(v.boolean()), // at least one awareness signal (convex/lib/awareness.ts)
    following: v.optional(v.boolean()), // only places the signed-in user follows; nothing for guests
    openNow: v.optional(v.boolean()), // "Jetzt offen" (needs `now`): open at `now`; unknown hours don't count
    category: v.optional(v.string()),
    town: townFilter,
    towns: townsFilter,
  },
  handler: async (ctx, args) => {
    const city = await cityBySlug(ctx, args.citySlug);
    if (!city) return [];
    // shortcut: reads the region's published places (up to SAMPLE_CAP) and filters in memory, fine for a few hundred; index by category or town past that
    const all = await ctx.db
      .query('places')
      .withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'published'))
      .take(SAMPLE_CAP);
    const followed = args.following ? await myFollows(ctx) : null;
    const clock = args.openNow && args.now !== undefined ? wallClock(args.now, city.timezone) : null;
    const matching = all.filter((place) => {
      if (!inTown(place, args.town, args.towns)) return false;
      if (clock && !(place.hours && openAt(place.hours, clock))) return false;
      if (args.solo && !isSolo(null, place)) return false;
      if (args.awareness && !hasSignal(place)) return false;
      if (followed && !followed.has(place._id)) return false;
      if (args.free && !place.tags.includes('free')) return false;
      if (args.indoor && place.setting === 'outdoor') return false;
      if (args.alcoholFree && !place.tags.includes('alcohol_free_friendly')) return false;
      if (args.category && !place.categories.includes(args.category)) return false;
      return true;
    });
    const w = args.now === undefined ? null : classify(await forecast(ctx, city._id), ...tonightWindow(args.now, city.timezone), args.now);
    const deals = await activeDeals(ctx);
    const at = args.now === undefined ? null : wallClock(args.now, city.timezone);
    const withDeals = matching.map((place) => {
      const deal = deals.get(place._id) ?? null;
      const tier = place.tier ?? 'normal';
      // What works now comes first: open, then opening later today, unknown, closed (convex/lib/hours.ts `openRank`).
      const open = at ? openRank(place.hours, at) : 0;
      return { place, deal, open, score: tierWeight[tier] * hypeWeight(proofOf(place, tier)) * (deal ? 2 : 1) * weatherFactor(w, place.setting) };
    });
    return Promise.all(
      withDeals
        .filter(({ deal }) => !args.deals || deal)
        .sort((a, b) => a.open - b.open || b.score - a.score || a.place.name.localeCompare(b.place.name))
        .slice(0, PLACE_CAP)
        .map(({ place, deal }) => placeRow(ctx, place, deal, weatherBadge(w, place.setting), args.now)),
    );
  },
});
