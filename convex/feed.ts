import { v, type ObjectType } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { internal } from './_generated/api';
import { internalMutation, query, type QueryCtx } from './_generated/server';
import { authUserId } from './lib/access';
import { followedIds } from './follows';
import { hasSignal } from './lib/awareness';
import { byPlace, dealAt, dealTeaser, pickDeal, standingDeal } from './lib/deals';
import { cached } from './lib/cache';
import { PUBS } from './lib/categories';
import { cityBySlug, publishedPlaces } from './lib/city';
import { foldDates } from './lib/dates';
import { dealIn, inCategories, inPrice, onePerPlace, placeInPrice } from './lib/feed';
import { imageFor } from './lib/images';
import { proofOf } from './lib/hype';
import { openAt, openRank } from './lib/hours';
import { marked, marksOf } from './lib/longRun';
import { hypeWeight, tierWeight } from './lib/rank';
import { isSolo } from './lib/social';
import { cardTime, isLongRun, LAST_DAYS, longRunTime, MAX_RUN_MS, stillOn, type CardTime } from './lib/span';
import { CITY_TZ, DAY, endOf, feedWindow, nightOf, sameNight, wallClock } from './lib/time';
import { nightBounds } from './lib/visits';
import { classify, dayWindow, tonightWindow, weatherBadge, weatherFactor, type WeatherBadge } from './lib/weather';
import { feedRange, forecast } from './weather';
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

const LONG_CAP = 200;

/**
 * The city's published events that are on in [from, to): first the ones that started before `from` and belong in a
 * list starting there (convex/lib/span.ts `stillOn`: a club night until its end while `from` is in its own night, a
 * festival on each of its days), then the ones starting in it, by start. Every list of "what's on" reads through this.
 * `long`: also the runs of more than a week that began over a week ago (an exhibition), first of all. They have no
 * evening of their own, so a caller that cannot tell whether one is open (`longRunTime`) leaves them out.
 */
export async function eventsIn(ctx: QueryCtx, cityId: Id<'cities'>, from: number, to?: number, { long = true }: { long?: boolean } = {}) {
  const tz = (await ctx.db.get(cityId))?.timezone ?? CITY_TZ;
  const [night] = nightBounds(nightOf(from, tz), tz); // 06:00 of the night `from` is in
  const oldest = from - MAX_RUN_MS;
  // Only the runs that are not over (convex/lib/longRun.ts): unset and null sort before every number.
  const longRuns = ctx.db
    .query('events')
    .withIndex('by_city_status_long', (q) => q.eq('cityId', cityId).eq('status', 'published').gt('longUntil', from))
    .take(LONG_CAP);
  const shortRuns = ctx.db
    .query('events')
    .withIndex('by_city_status_run', (q) => q.eq('cityId', cityId).eq('status', 'published').gt('runUntil', from).lte('runUntil', from + MAX_RUN_MS))
    .take(SAMPLE_CAP);
  // Not marked yet, so any of them may be a run: none once `backfillRuns` ran.
  const unmarked = ctx.db
    .query('events')
    .withIndex('by_city_status_run', (q) => q.eq('cityId', cityId).eq('status', 'published').eq('runUntil', undefined).gte('startsAt', oldest).lt('startsAt', night))
    .order('desc')
    .take(SAMPLE_CAP);
  const sinceNight = ctx.db
    .query('events')
    .withIndex('by_city_status_start', (q) => {
      const lower = q.eq('cityId', cityId).eq('status', 'published').gte('startsAt', night);
      return to === undefined ? lower : lower.lt('startsAt', to);
    })
    .take(SAMPLE_CAP);
  const [longs, shorts, rest, within] = await Promise.all([longRuns, shortRuns, unmarked, sinceNight]);
  const carriedIn = [...longs, ...shorts, ...rest.filter((e) => e.longUntil === undefined)].filter((e) => e.startsAt >= oldest && e.startsAt < night && stillOn(e, from, tz));
  return [
    ...(long ? longs.filter((e) => e.startsAt < oldest) : []),
    ...carriedIn.sort((a, b) => a.startsAt - b.startsAt),
    ...within.filter((e) => e.startsAt >= from || stillOn(e, from, tz)),
  ];
}

/**
 * One-off, after the deploy that adds `events.runUntil`: marks the events written before it. Until then `eventsIn` finds
 * their runs by start. `npx convex run feed:backfillRuns` (it pages by itself; running it again changes nothing).
 */
export const backfillRuns = internalMutation({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, { cursor }) => {
    const { page, isDone, continueCursor } = await ctx.db.query('events').paginate({ cursor: cursor ?? null, numItems: 500 });
    const stale = page.filter((e) => !marked(e));
    await Promise.all(stale.map((e) => ctx.db.patch(e._id, marksOf(e))));
    if (!isDone) await ctx.scheduler.runAfter(0, internal.feed.backfillRuns, { cursor: continueCursor });
    return { marked: stale.length, done: isDone };
  },
});

/**
 * One event card row. `place` = its published place or null, `deal` = the deal valid at the event's start or null,
 * `weather` = the card's weather badge (WEATHER.md), only the feed sets it. `proof` = its social-proof label (HYPE.md).
 * `time` = what the card says in a day's list when the event runs over several days (`cardTime`): `startsAt` is then
 * that day's time, and `runsUntil` is set when it is simply on. A long run (`longRunTime`) is a row of that day: `startsAt`
 * and `endsAt` are that day's opening and closing, `longUntil` its last day ("läuft noch bis 11.1.").
 */
export async function eventRow(
  ctx: QueryCtx,
  event: Doc<'events'>,
  place: Doc<'places'> | null,
  deal: Doc<'deals'> | null,
  weather: WeatherBadge = null,
  time: CardTime = { startsAt: event.startsAt, runsUntil: null },
) {
  const tier = event.tier ?? place?.tier ?? 'normal';
  return {
    _id: event._id,
    title: event.title,
    subtitle: event.subtitle ?? null,
    startsAt: time.startsAt,
    runsUntil: time.runsUntil,
    longUntil: time.longUntil ?? null,
    series: event.seriesId ?? null,
    categories: event.categories,
    isFree: event.isFree,
    priceMin: event.priceMin ?? null,
    tickets: event.tickets ?? null, // "Ausverkauft", said by its Place
    ageMin: event.ageMin ?? null,
    ageMax: event.ageMax ?? null,
    tier,
    proof: proofOf(event, tier),
    // Live signals (HYPE.md): "Heute was los" until then, and the end for "Läuft gerade". The client decides with its own clock.
    tonightUntil: event.tonightUntil ?? null,
    endsAt: (time.endsAt === undefined ? event.endsAt : time.endsAt) ?? null,
    fitAgeMin: event.fitAgeMin ?? null,
    fitAgeMax: event.fitAgeMax ?? null,
    solo: isSolo(event, place),
    awareness: hasSignal(event, place), // one badge, no list: the detail page names the signals
    isSample: event.source === 'sample',
    tip: event.tip ?? null, // the editorial tip line (GUIDES.md): a pick of the editorial tier shows it as its reason
    ...(await imageFor(ctx, event, place)),
    place: place ? { _id: place._id, name: place.name, ...siteOf(place), town: await townName(ctx, place) } : null,
    organizerId: event.organizerId ?? null, // for "an event of an organizer you follow" (convex/lib/rank.ts); the id only
    deal: deal ? dealTeaser(deal) : null,
    giveaway: event.giveaway ?? null, // the open Verlosung (since 1.109); the client hides it once `drawAt` is past
    weather,
  };
}

/** An event card outside the feed (drop, list, saved evening): the row with the deal of its published place valid at its start. */
export async function eventCard(ctx: QueryCtx, event: Doc<'events'>, place: Doc<'places'> | null, tz: string) {
  return eventRow(ctx, event, place, place && (await dealAt(ctx, place._id, event.startsAt, tz)));
}

/**
 * Every active deal by place, all of a place's: the caller picks the one valid at its time (`pickDeal`), or for a card
 * without a time `standingDeal`. One read instead of one per place.
 * shortcut: up to SAMPLE_CAP active deals across all cities; add a city to deals past that.
 */
export async function dealsByPlace(ctx: QueryCtx) {
  return byPlace(await ctx.db.query('deals').withIndex('by_status', (q) => q.eq('status', 'active')).take(SAMPLE_CAP));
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
    ageMin: place.ageMin ?? null, // the house's age lock: greyed for a viewer outside it, as an event (AGE.md)
    ageMax: place.ageMax ?? null,
    setting: place.setting, // with `tags` and `townId`: what the viewer's learned traits are matched against (lib/taste.ts `traitsOf`)
    tags: place.tags,
    townId: place.townId ?? null,
    tier: place.tier ?? 'normal',
    proof: proofOf(place, place.tier ?? 'normal', now),
    tonightUntil: place.tonightUntil ?? null, // "Heute was los" until then (HYPE.md "Live signals")
    isFree: place.tags.includes('free'),
    solo: isSolo(null, place),
    awareness: hasSignal(place),
    hours: place.hours ?? null, // the client words it with its own clock (src/components/hours.tsx)
    tip: place.tip ?? null,
    ...(await imageFor(ctx, place)),
    deal: deal ? dealTeaser(deal) : null,
    weather,
  };
}

/** Categories that are about drinking: an event of these without a place is not what "Alkoholfrei" asks for. */
const DRINKS = [...PUBS, 'club', 'party'];

/** The filters of 1.45, all optional: builds before it send the single `category` and `free`, which keep working. */
const newFilters = {
  categories: v.optional(v.array(v.string())), // "Kategorie": any of these; none = all
  priceMax: v.optional(v.number()), // "bis 10 €", euro cents: free, or from at most this; no price entered = not in
  outdoor: v.optional(v.boolean()), // "Draußen": nothing that is indoors only
  student: v.optional(v.boolean()), // "Studi-freundlich": the Place tag `student`
};

/** What narrows the events of a list: `feed.list` and the "Bald" rail (`feed.soon`) take the same. */
const eventFilters = {
  free: v.optional(v.boolean()),
  deals: v.optional(v.boolean()),
  indoor: v.optional(v.boolean()),
  alcoholFree: v.optional(v.boolean()),
  solo: v.optional(v.boolean()), // "Auch solo"
  awareness: v.optional(v.boolean()), // at least one awareness signal (convex/lib/awareness.ts)
  following: v.optional(v.boolean()), // only places and organizers the signed-in user follows; nothing for guests
  openNow: v.optional(v.boolean()), // "Jetzt offen" narrows places only (feed.placePage); events keep their own time
  category: v.optional(v.string()),
  town: townFilter,
  towns: townsFilter,
  ...newFilters,
};

/** Whether an event passes the filters; `followed`: the viewer's follows when "Folge ich" is on. The deal filter is the caller's: it knows the deal. */
function eventFits(args: ObjectType<typeof eventFilters>, event: Doc<'events'>, place: Doc<'places'> | null, followed: Set<string> | null) {
  if (!inTown(place, args.town, args.towns)) return false;
  if (args.solo && !isSolo(event, place)) return false;
  if (args.awareness && !hasSignal(event, place)) return false;
  if (followed && !(place && followed.has(place._id)) && !(event.organizerId && followed.has(event.organizerId))) return false;
  // Only what was entered as free: an unknown price is not free.
  if (args.free && !event.isFree) return false;
  if (!inPrice(event, args.priceMax)) return false;
  if (args.indoor && event.setting === 'outdoor') return false;
  if (args.outdoor && event.setting === 'indoor') return false;
  // The tags are the place's. Without a place (a flea market, a run) only an event about drinking is left out of "Alkoholfrei".
  if (args.alcoholFree && !(place ? place.tags.includes('alcohol_free_friendly') : !event.categories.some((c) => DRINKS.includes(c)))) return false;
  if (args.student && !place?.tags.includes('student')) return false;
  return inCategories(event.categories, args.category, args.categories);
}

export const list = query({
  args: {
    citySlug: v.string(),
    range: feedRange,
    // Client passes its clock; queries can't use Date.now() without losing caching.
    now: v.number(),
    ...eventFilters,
    // Long runs (an exhibition of months) as a row of each day they are open, with `longUntil`. Only a caller that
    // keeps them out of its rails and leads asks for them (Entdecken, the map): the widgets, the Pläne starter, the
    // site and builds before 1.45 rank every row as an event, and would lead with the same exhibition for months.
    long: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const city = await cityBySlug(ctx, args.citySlug);
    if (!city) return [];

    const [from, to] = feedWindow(args.range, args.now, city.timezone);
    const get = cached(ctx);
    const [events, deals, followed, rows] = await Promise.all([
      eventsIn(ctx, city._id, from, to, { long: !!args.long }),
      dealsByPlace(ctx),
      args.following ? myFollows(ctx) : null,
      forecast(ctx, city._id),
    ]);
    const all = await Promise.all(
      events.map(async (event) => {
        const found = await get(event.placeId);
        const place = found?.status === 'published' ? found : null;
        const placeDeals = (event.placeId && deals.get(event.placeId)) || [];
        // A festival's second day: the card, the deal and the weather are that day's, not the opening's. An exhibition
        // is a row of the days it is open, at that day's opening time.
        const time = args.long && isLongRun(event) ? longRunTime(event, place?.hours, from, to, args.now, city.timezone) : cardTime(event, from, to, args.now);
        const dealValid = time ? pickDeal(placeDeals, time.startsAt, city.timezone) : null;
        return time && { event, time, place, deal: dealValid };
      }),
    );
    // By the time the card says: what is running comes first, as the day goes.
    const items = all.filter((x) => x !== null).sort((a, b) => a.time.startsAt - b.time.startsAt);

    const visible = items.filter(({ event, place, deal }) => !(args.deals && !deal) && eventFits(args, event, place, followed));
    // The list stays in time order; weather only badges outdoor events (they may still happen, the organizer decides).
    // Ranking ("Für dich", picks, compact rows) happens on the client from tier + fitAge: docs/tech/RANKING.md.
    // One event on several dates is one card, its later dates in the window its `also` (convex/lib/dates.ts).
    return Promise.all(
      foldDates(visible, (x) => x.event.dates, (x) => x.time.startsAt, args.now).map(async ({ row: { event, time, place, deal }, also }) => {
        const end = endOf({ startsAt: time.startsAt, endsAt: time.endsAt === undefined ? event.endsAt : time.endsAt });
        const w = classify(rows, time.startsAt, Math.min(end, to), args.now);
        return { ...(await eventRow(ctx, event, place, deal, weatherBadge(w, event.setting), time)), ...(also.length > 0 && { also }) };
      }),
    );
  },
});

const SOON_DAYS = 42;
const SOON_SCAN = 400;
const SOON_MAX = 12;

/**
 * The "Bald" rail under the day list (docs/tech/RANKING.md): what is worth knowing about before it is on the strip.
 * From the end of the day strip to six weeks ahead, soonest first: an event of the editorial tier, with tickets, or
 * (with `follows`) of a place or organizer the viewer follows; one per place, SOON_MAX at most. An exhibition that is
 * on enters only in its last 14 days, as a card that says "Nur noch bis 20.12." (`longUntil` set, sorted by that day).
 * The filters are the feed's. No deals: a deal is tonight's business, and the rail is hidden under "Mit Deal".
 * `follows`: sent only by a viewer who follows something, so everyone else shares one cached answer.
 * shortcut: two bounded reads, the first SOON_SCAN published events after the strip by start and the SOON_SCAN long
 * runs ending next; a region with more than that in six weeks loses the far end of the rail. Index the tier (or mark
 * what qualifies when it is written) past that.
 */
export const soon = query({
  args: { citySlug: v.string(), now: v.number(), follows: v.optional(v.boolean()), ...eventFilters },
  handler: async (ctx, args) => {
    const city = await cityBySlug(ctx, args.citySlug);
    if (!city || args.deals) return [];
    // Before 06:00 the weekend can reach past the strip's last day.
    const from = Math.max(feedWindow('day6', args.now, city.timezone)[1], feedWindow('weekend', args.now, city.timezone)[1]);
    const published = (index: 'by_city_status_start' | 'by_city_status_long', field: 'startsAt' | 'longUntil', lo: number, hi: number) =>
      ctx.db
        .query('events')
        .withIndex(index, (q) => q.eq('cityId', city._id).eq('status', 'published').gt(field, lo).lte(field, hi))
        .take(SOON_SCAN);
    const [upcoming, ending, mine] = await Promise.all([
      published('by_city_status_start', 'startsAt', from - 1, args.now + SOON_DAYS * DAY),
      published('by_city_status_long', 'longUntil', args.now, args.now + LAST_DAYS),
      args.following || args.follows ? myFollows(ctx) : null,
    ]);
    const get = cached(ctx);
    const candidates = [
      ...upcoming.map((event) => ({ event, at: event.startsAt, time: undefined })),
      // Open already: one that has yet to open is an upcoming event, with its opening date.
      ...ending.filter((event) => event.startsAt <= args.now).map((event) => ({ event, at: event.longUntil!, time: { startsAt: event.startsAt, runsUntil: null, longUntil: event.longUntil } })),
    ].sort((a, b) => a.at - b.at);
    const fitting = (
      await Promise.all(
        candidates.map(async ({ event, time }) => {
          const found = await get(event.placeId);
          const place = found?.status === 'published' ? found : null;
          const followed = !!mine && ((!!place && mine.has(place._id)) || (!!event.organizerId && mine.has(event.organizerId)));
          const worth = (event.tier ?? place?.tier) === 'highlight' || !!event.ticketUrl || followed;
          return worth && eventFits(args, event, place, args.following ? mine : null) ? { _id: event._id, placeId: place?._id, event, place, time } : null;
        }),
      )
    ).filter((x) => x !== null);
    return Promise.all(onePerPlace(fitting, SOON_MAX).map(({ event, place, time }) => eventRow(ctx, event, place, null, null, time)));
  },
});

/**
 * On a day with nothing: the next night after `range` that has something (filters as the feed's), with its first event
 * and how many there are. Null: nothing within six weeks, or under "Mit Deal" (a deal is tonight's business).
 * shortcut: a run that began before that night is not counted; the day itself then lists one more.
 */
export const nextDay = query({
  args: { citySlug: v.string(), range: feedRange, now: v.number(), ...eventFilters },
  handler: async (ctx, args) => {
    const city = await cityBySlug(ctx, args.citySlug);
    if (!city || args.deals) return null;
    const [, from] = feedWindow(args.range, args.now, city.timezone);
    const upcoming = await ctx.db
      .query('events')
      .withIndex('by_city_status_start', (q) => q.eq('cityId', city._id).eq('status', 'published').gte('startsAt', from).lte('startsAt', args.now + SOON_DAYS * DAY))
      .take(SOON_SCAN);
    const [get, followed] = [cached(ctx), args.following ? await myFollows(ctx) : null];
    let first: Doc<'events'> | undefined;
    const things = new Set<string>(); // one event on several dates is one card
    for (const event of upcoming) {
      if (first && !sameNight(event.startsAt, first.startsAt, city.timezone)) break;
      const found = await get(event.placeId);
      if (!eventFits(args, event, found?.status === 'published' ? found : null, followed)) continue;
      first ??= event;
      things.add(event.dates ?? event._id);
    }
    return first ? { _id: first._id, title: first.title, at: first.startsAt, count: things.size } : null;
  },
});

const placeArgs = {
  citySlug: v.string(),
  now: v.optional(v.number()), // for the weather and "open first"; without it neither
  range: v.optional(feedRange), // the day picked on the strip: its weather ranks and badges. Unset (older builds) = tonight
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
  ...newFilters,
  priceLevel: v.optional(v.number()), // "€€": the Place's price level, exactly
};

/**
 * The region's places that match the filters, best first: open now (with `now`), then by editorial tier × hype × deal
 * (×2) × the weather factor of the picked day (rain: indoor first), then by name. The first `limit` as rows, and how
 * many there are. The viewer's own fit is applied on the client (docs/tech/RANKING.md), so this stays shared in the cache.
 */
async function placesFor(ctx: QueryCtx, args: ObjectType<typeof placeArgs>, limit: number) {
  const city = await cityBySlug(ctx, args.citySlug);
  if (!city) return { rows: [], total: 0 };
  // The weather of the picked day, or none where there is no forecast for it: Saturday's page is not ranked by tonight's rain.
  const window = args.now === undefined ? null : args.range ? dayWindow(args.range, args.now, city.timezone) : tonightWindow(args.now, city.timezone);
  const [all, followed, weather, deals] = await Promise.all([
    publishedPlaces(ctx, city._id),
    args.following ? myFollows(ctx) : null,
    window ? forecast(ctx, city._id) : [],
    dealsByPlace(ctx),
  ]);
  const w = window ? classify(weather, ...window, args.now!) : null;
  const at = args.now === undefined ? null : wallClock(args.now, city.timezone);
  const clock = args.openNow ? at : null;
  const matching = all.filter((place) => {
    if (!inTown(place, args.town, args.towns)) return false;
    // On a holiday the week still decides who is in; whoever entered no hours for the day ranks after those who did
    // (`openRank`) and the card says "Zeiten können abweichen" instead of "Offen bis 2".
    if (clock && !(place.hours && openAt(place.hours, clock))) return false;
    if (args.solo && !isSolo(null, place)) return false;
    if (args.awareness && !hasSignal(place)) return false;
    if (followed && !followed.has(place._id)) return false;
    if (!placeInPrice(place, args)) return false;
    if (args.indoor && place.setting === 'outdoor') return false;
    if (args.outdoor && place.setting === 'indoor') return false;
    if (args.alcoholFree && !place.tags.includes('alcohol_free_friendly')) return false;
    if (args.student && !place.tags.includes('student')) return false;
    return inCategories(place.categories, args.category, args.categories);
  });
  // The picked day's deal: on "Heute" from now to the end of the night (a bar at 14:00 with a deal from 20:00 has one tonight).
  const night = args.now === undefined ? null : feedWindow(args.range ?? 'tonight', args.now, city.timezone);
  const ranked = matching
    .map((place) => {
      // Without a clock (an older build), the deal a card without a time shows.
      const placeDeals = deals.get(place._id) ?? [];
      const deal = night ? dealIn(placeDeals, ...night, city.timezone) : standingDeal(placeDeals);
      const tier = place.tier ?? 'normal';
      // What works now comes first: open, then opening later today, closing before it is of use, unknown, closed (convex/lib/hours.ts `openRank`).
      const open = at ? openRank(place.hours, at, place.setting === 'outdoor') : 0;
      return { place, deal, open, score: tierWeight[tier] * hypeWeight(proofOf(place, tier)) * (deal ? 2 : 1) * weatherFactor(w, place.setting) };
    })
    .filter(({ deal }) => !args.deals || deal)
    .sort((a, b) => a.open - b.open || b.score - a.score || a.place.name.localeCompare(b.place.name));
  const rows = await Promise.all(ranked.slice(0, limit).map(({ place, deal }) => placeRow(ctx, place, deal, weatherBadge(w, place.setting), args.now)));
  return { rows, total: ranked.length };
}

const PAGE_MAX = 300;

/**
 * The places of the feed, as far as the list is scrolled: the first `limit` rows (the client asks for more as "Alle
 * Places" nears its end) and `total`, which the filter's button counts with.
 * shortcut: one answer of up to PAGE_MAX rows, growing with the scroll; cursor pages past a few hundred places per region.
 */
export const placePage = query({
  args: { ...placeArgs, limit: v.number() },
  handler: async (ctx, { limit, ...args }) => placesFor(ctx, args, Math.max(1, Math.min(Math.floor(limit), PAGE_MAX))),
});
