import { v } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import { query, type QueryCtx } from './_generated/server';
import { eventRow, eventsIn, inTown, placeRow, townFilter, townsFilter } from './feed';
import { cityBySlug } from './lib/city';
import { activeDeal, dealAt, dealValidAt } from './lib/deals';
import { MIN_QUERY, ranked, searchFold, type Fields } from './lib/search';
import { cardTime } from './lib/span';

// shortcut: every keystroke pause scans the region in memory: up to SAMPLE_CAP upcoming events (plus as many still running), places (published only), active deals (all regions) and organizers, each folded and matched word by word. Fine for one region; add a search index past ~1k events
const SAMPLE_CAP = 1000;
const LIMIT = 30;
const MAX_TEXT = 80;
const MAX_IDEAS = 12;

const none = { events: [], places: [] };
const region = { citySlug: v.string(), town: townFilter, towns: townsFilter };

const publishedPlaces = (ctx: QueryCtx, city: Doc<'cities'>) =>
  ctx.db
    .query('places')
    .withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'published'))
    .take(SAMPLE_CAP);

/** What a deal is found by: its title and perks, the alcohol-free ones too (the card shows the variant the viewer's age allows). */
const dealWords = (deal: Doc<'deals'>) => [deal.title, deal.titleAlcoholFree, ...deal.tiers.flatMap((tier) => [tier.perk, tier.perkAlcoholFree])];

/**
 * The search tab: everything upcoming and every place of the region (narrowed to a town or a distance step when
 * Entdecken is), whatever the feed's "Wann" and filters say.
 * `text` is matched against the title; the place, the organizer, the programme's acts and stages, the deal's title and
 * perks; the address and the description (and its translation). Ranked before the cut (`ranked`): the title before the
 * other names before the running text, sooner before later; one typo per word counts only when nothing fits as typed.
 * `labelHits` = the categories whose (translated) label the client found the text in, so "Musik" finds music events.
 * `category` narrows to one category (the chips).
 * A series shows its next date only. Rows are the feed's cards, without weather; the events come back by date, as shipped builds list them by day.
 */
export const find = query({
  args: {
    ...region,
    // Client passes its clock; queries can't use Date.now() without losing caching.
    now: v.number(),
    text: v.string(),
    category: v.optional(v.string()),
    labelHits: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const text = args.text.trim().slice(0, MAX_TEXT);
    if (text.length < MIN_QUERY && !args.category) return none;
    const city = await cityBySlug(ctx, args.citySlug);
    if (!city) return none;

    const [upcoming, allPlaces, deals, organizers] = await Promise.all([
      eventsIn(ctx, city._id, args.now), // also a festival that is on right now
      publishedPlaces(ctx, city),
      ctx.db.query('deals').withIndex('by_status', (q) => q.eq('status', 'active')).take(SAMPLE_CAP),
      ctx.db.query('organizers').withIndex('by_city', (q) => q.eq('cityId', city._id)).take(SAMPLE_CAP),
    ]);
    const published = new Map<string, Doc<'places'>>(allPlaces.map((p) => [p._id, p]));
    const dealsOf = new Map<string, Doc<'deals'>[]>();
    for (const d of deals) dealsOf.set(d.placeId, [...(dealsOf.get(d.placeId) ?? []), d]);
    // The house account ("mitda Redaktion") is on everything curated: its name finds nothing.
    const organizer = new Map<string, string>(organizers.filter((o) => o.status === 'active' && !o.isHouse).map((o) => [o._id, o.name]));
    const by = (id: string | undefined) => (id ? organizer.get(id) : undefined);

    const opts = <T>(doc: (item: T) => { categories: string[] }) => ({
      limit: LIMIT,
      only: (item: T) => !args.category || doc(item).categories.includes(args.category),
      also: (item: T) => (args.labelHits ?? []).some((c) => doc(item).categories.includes(c)),
    });
    // Soonest first: equals keep that order.
    const events = upcoming
      .map((event) => ({ event, place: (event.placeId && published.get(event.placeId)) || null, time: cardTime(event, args.now, Infinity, args.now) }))
      .filter(({ place }) => inTown(place, args.town, args.towns));
    const eventFields = ({ event, place, time }: (typeof events)[number]): Fields => ({
      title: [event.title],
      names: [
        place?.name,
        by(event.organizerId),
        ...(event.program ?? []).flatMap((s) => [s.title, s.stage]),
        ...((place && dealsOf.get(place._id)) || []).filter((d) => dealValidAt(d, time.startsAt, city.timezone)).flatMap(dealWords),
      ],
      text: [place?.address, event.description, event.descriptionAlt?.text],
    });
    const findEvents = (typos: boolean) => ranked(text, events, eventFields, { ...opts<(typeof events)[number]>((x) => x.event), typos, once: (x) => x.event.seriesId });
    // By the alphabet among equals ("Bar Eins" still before a bar found by its category: a name scores, a category doesn't).
    const places = allPlaces.filter((place) => inTown(place, args.town, args.towns)).sort((a, b) => a.name.localeCompare(b.name));
    const placeFields = (place: Doc<'places'>): Fields => ({
      title: [place.name],
      names: [by(place.organizerId), ...(dealsOf.get(place._id) ?? []).flatMap(dealWords)],
      text: [place.address, place.description, place.descriptionAlt?.text],
    });
    const findPlaces = (typos: boolean) => ranked(text, places, placeFields, { ...opts<Doc<'places'>>((x) => x), typos });

    let foundEvents = findEvents(false);
    let foundPlaces = findPlaces(false);
    // Typos only when nothing fits as typed: they never stand between real hits.
    if (!foundEvents.length && !foundPlaces.length && text.length >= MIN_QUERY) {
      foundEvents = findEvents(true);
      foundPlaces = findPlaces(true);
    }

    return {
      events: await Promise.all(
        foundEvents
          .map((x) => x.item)
          .sort((a, b) => a.time.startsAt - b.time.startsAt)
          .map(async ({ event, place, time }) => eventRow(ctx, event, place, place && (await dealAt(ctx, place._id, time.startsAt, city.timezone)), null, time)),
      ),
      places: await Promise.all(foundPlaces.map(async ({ item }) => placeRow(ctx, item, await activeDeal(ctx, item._id)))),
    };
  },
});

/**
 * "Probier mal" on the idle search tab: which of `words` are in the title, the description or the programme of
 * something upcoming, so a suggestion never leads to "Nichts gefunden". One read of the upcoming events (the places
 * only under a town filter); the client rounds `now` to the hour, so everyone in a region shares one cached answer.
 */
export const ideas = query({
  args: { ...region, now: v.number(), words: v.array(v.string()) },
  handler: async (ctx, args) => {
    const city = await cityBySlug(ctx, args.citySlug);
    if (!city) return [];
    const narrowed = args.town !== undefined || !!args.towns;
    const [upcoming, places] = await Promise.all([eventsIn(ctx, city._id, args.now), narrowed ? publishedPlaces(ctx, city) : []]);
    const published = new Map<string, Doc<'places'>>(places.map((p) => [p._id, p]));
    const hays = upcoming
      .filter((event) => !narrowed || inTown((event.placeId && published.get(event.placeId)) || null, args.town, args.towns))
      .map((event) => searchFold([event.title, event.description, event.descriptionAlt?.text, ...(event.program ?? []).map((s) => s.title)].filter(Boolean).join(' ')));
    return args.words.slice(0, MAX_IDEAS).filter((word) => {
      const parts = searchFold(word.slice(0, MAX_TEXT)).split(/\s+/).filter(Boolean);
      return parts.length > 0 && hays.some((hay) => parts.every((part) => hay.includes(part)));
    });
  },
});
