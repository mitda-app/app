import { v } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import { query } from './_generated/server';
import { eventRow, eventsIn, inTown, placeRow, townFilter } from './feed';
import { cityBySlug } from './lib/city';
import { activeDeal, dealValidAt } from './lib/deals';
import { matches, MIN_QUERY } from './lib/search';
import { cardTime } from './lib/span';

const SAMPLE_CAP = 1000; // shortcut: scans the city's upcoming events and its places in memory, fine for one region (places: published only); add a search index past ~1k
const LIMIT = 30;
const MAX_TEXT = 80;

/**
 * The search tab: everything upcoming and every place, whatever the feed's "Wann" and filters say.
 * `text` is matched against title, place name, address, the description (and its translation) and the programme's acts and stages. `labelHits` = the categories whose (translated) label
 * the client found the text in, so "Musik" finds music events. `category` narrows to one category (the chips).
 * A series shows its next date only. Rows are the feed's cards, without weather.
 */
export const find = query({
  args: {
    citySlug: v.string(),
    // Client passes its clock; queries can't use Date.now() without losing caching.
    now: v.number(),
    text: v.string(),
    category: v.optional(v.string()),
    labelHits: v.optional(v.array(v.string())),
    town: townFilter,
  },
  handler: async (ctx, args) => {
    const text = args.text.trim().slice(0, MAX_TEXT);
    const none = { events: [], places: [] };
    if (text.length < MIN_QUERY && !args.category) return none;
    const city = await cityBySlug(ctx, args.citySlug);
    if (!city) return none;

    const hit = (categories: string[], fields: (string | undefined)[]) =>
      (!args.category || categories.includes(args.category)) &&
      (matches(text, fields) || (args.labelHits ?? []).some((c) => categories.includes(c)));

    const upcoming = await eventsIn(ctx, city._id, args.now); // also a festival that is on right now
    const publishedPlaces = await ctx.db
      .query('places')
      .withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'published'))
      .take(SAMPLE_CAP);
    const published = new Map<string, Doc<'places'>>(publishedPlaces.map((p) => [p._id, p]));

    const series = new Set<string>();
    const events = upcoming
      .map((event) => ({ event, place: (event.placeId && published.get(event.placeId)) || null }))
      .filter(({ event, place }) => {
        if (!inTown(place, args.town)) return false;
        if (!hit(event.categories, [event.title, place?.name, place?.address, event.description, event.descriptionAlt?.text, ...(event.program ?? []).flatMap((s) => [s.title, s.stage])])) return false;
        if (!event.seriesId) return true;
        if (series.has(event.seriesId)) return false;
        series.add(event.seriesId);
        return true;
      })
      .slice(0, LIMIT);
    const places = [...published.values()]
      .filter((place) => inTown(place, args.town) && hit(place.categories, [place.name, place.address, place.description, place.descriptionAlt?.text]))
      // The ones the words name first ("Bar Eins" before a bar found by its category), then the alphabet.
      .sort((a, b) => Number(matches(text, [b.name])) - Number(matches(text, [a.name])) || a.name.localeCompare(b.name))
      .slice(0, LIMIT);

    const deals = new Map<string, ReturnType<typeof activeDeal>>();
    const dealOf = (place: Doc<'places'>) => deals.get(place._id) ?? deals.set(place._id, activeDeal(ctx, place._id)).get(place._id)!;
    return {
      events: await Promise.all(
        events.map(async ({ event, place }) => {
          const deal = place ? await dealOf(place) : null;
          const time = cardTime(event, args.now, Infinity, args.now);
          return eventRow(ctx, event, place, deal && dealValidAt(deal, time.startsAt, city.timezone) ? deal : null, null, time);
        }),
      ),
      places: await Promise.all(places.map(async (place) => placeRow(ctx, place, await dealOf(place)))),
    };
  },
});
