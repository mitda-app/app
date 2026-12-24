// What the Karte tab reads beside the feed (docs/tech/ARCHITECTURE.md "Map"): every Place of the region as a light
// row for its pin, and one Place's preview for the sheet a tap on a pin opens.
import { v } from 'convex/values';

import { query } from './_generated/server';
import { townName } from './cities';
import { inTown, siteOf, townFilter, townsFilter } from './feed';
import { cityBySlug } from './lib/city';
import { foldDates } from './lib/dates';
import { activeDeals, dealTeaser } from './lib/deals';
import { dealIn } from './lib/feed';
import { openRank } from './lib/hours';
import { cardTime, isLongRun, longRunTime, MAX_RUN_MS, stillOn } from './lib/span';
import { CITY_TZ, feedWindow, wallClock } from './lib/time';
import { feedRange } from './weather';

const PLACE_CAP = 1000; // shortcut: one answer with every Place of the region, fine for a few hundred; tile it by map bounds past ~1k
const PREVIEW_EVENTS = 2;

/**
 * Every published Place of the region (narrowed to the picked town or distance step, as the feed is) for its pin: where
 * it is, its categories, and whether it is closed at `now` in the region's time. One read for the whole map; whether
 * something is on that day comes from the feed the map already shares with Entdecken (src/screens/map/index.tsx).
 */
export const places = query({
  // `now`: the client's clock, rounded (src/utils/clock.ts), so everyone on the map shares one cached answer.
  args: { citySlug: v.string(), now: v.number(), town: townFilter, towns: townsFilter },
  handler: async (ctx, args) => {
    const city = await cityBySlug(ctx, args.citySlug);
    if (!city) return [];
    const at = wallClock(args.now, city.timezone);
    const all = await ctx.db
      .query('places')
      .withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'published'))
      .take(PLACE_CAP);
    // Past the cap the rest would be missing from the map without a word: say so where it is read.
    if (all.length === PLACE_CAP) console.warn(`map.places: ${args.citySlug} has ${PLACE_CAP} or more Places, the map shows only the first ${PLACE_CAP}`);
    return all
      .filter((place) => inTown(place, args.town, args.towns))
      .map((place) => {
        // Closed today or not open yet; unknown hours (or a holiday nobody confirmed) are not "closed" (lib/hours.ts `openRank`).
        const rank = openRank(place.hours, at);
        return { _id: place._id, name: place.name, lat: place.lat, lng: place.lng, radiusM: place.radiusM ?? null, categories: place.categories, closed: rank === 1 || rank === 3 };
      });
  },
});

/**
 * One Place for the map's preview: its name, hours and position (with a big site's entrances, for the distance and the
 * route), its deal for the picked day, and the first events of that day as the Place page lists them. `total` counts
 * all of that day's events, so "Ansehen" knows when one event is the subject. null: gone or not published.
 */
export const place = query({
  args: { id: v.string(), range: feedRange, now: v.number() },
  handler: async (ctx, { id, range, now }) => {
    const placeId = ctx.db.normalizeId('places', id);
    const found = placeId ? await ctx.db.get(placeId) : null;
    if (!found || found.status !== 'published') return null;
    const tz = (await ctx.db.get(found.cityId))?.timezone ?? CITY_TZ;
    const [from, to] = feedWindow(range, now, tz);
    // The day's events as the feed picks them (convex/feed.ts `eventsIn`, `list`), read by the Place's own index.
    // shortcut: a long run that began over a week ago is not read here (the Place page leaves it out too); read `by_city_status_long` if exhibitions should show.
    const rows = (
      await ctx.db
        .query('events')
        .withIndex('by_place_start', (q) => q.eq('placeId', found._id).gte('startsAt', from - MAX_RUN_MS).lt('startsAt', to))
        .take(200)
    )
      .filter((e) => e.status === 'published' && (e.startsAt >= from || stillOn(e, from, tz)))
      .flatMap((e) => {
        const time = isLongRun(e) ? longRunTime(e, found.hours, from, to, now, tz) : cardTime(e, from, to, now);
        return time ? [{ e, time }] : [];
      })
      .sort((a, b) => a.time.startsAt - b.time.startsAt);
    // One event on several dates once (convex/lib/dates.ts).
    const shown = foldDates(rows, (x) => x.e.dates, (x) => x.time.startsAt, now);
    // The picked day's deal, read as the feed's Place rows read it (convex/feed.ts `placesFor`), so the preview, the pin
    // and the Entdecken card agree: valid at some time in the day's window, by weekday and hours, not by dates alone.
    const deal = dealIn(await activeDeals(ctx, found._id), from, to, tz);
    return {
      _id: found._id,
      name: found.name,
      address: found.address,
      town: await townName(ctx, found),
      ...siteOf(found),
      hours: found.hours ?? null,
      deal: deal ? dealTeaser(deal) : null,
      total: shown.length,
      events: shown.slice(0, PREVIEW_EVENTS).map(({ row: { e, time }, also }) => ({
        _id: e._id,
        title: e.title,
        categories: e.categories,
        startsAt: time.startsAt,
        runsUntil: time.runsUntil,
        isFree: e.isFree,
        priceMin: e.priceMin ?? null,
        tickets: e.tickets ?? null,
        ageMin: e.ageMin ?? null,
        ageMax: e.ageMax ?? null,
        also,
      })),
    };
  },
});
