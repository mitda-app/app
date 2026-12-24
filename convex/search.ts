import { v } from 'convex/values';

import { flagOn } from './flags';
import type { Doc } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import { eventRow, eventsIn, inTown, placeRow, townFilter, townsFilter } from './feed';
import { cityBySlug } from './lib/city';
import { activeDeals, dealAt, dealOn, dealPhase, dealValidAt } from './lib/deals';
import { hayOf, holds, IDEAS, ideasAsked, MIN_QUERY, missOf, ranked, wordsOf, type Fields } from './lib/search';
import { caller, tryHits } from './lib/rateLimit';
import { cardTime } from './lib/span';
import { HOUR, mondayOf } from './lib/time';

// shortcut: every keystroke pause scans the region in memory: up to SAMPLE_CAP upcoming events (plus as many still running), places (published only), active deals (all regions) and organizers, each folded and matched word by word. Fine for one region; add a search index past ~1k events
const SAMPLE_CAP = 1000;
const LIMIT = 30;
const MAX_TEXT = 80;
const MAX_LABELS = 100; // far above the app's category count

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
 * `labelHits` = the categories whose (translated) label the client found the text in, so "Musik" finds music events;
 * `labelTypos` = those it found one typo away ("cafee"), counted only in the typo pass (`labelHits` in lib/search.ts).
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
    categories: v.optional(v.array(v.string())), // any of them: a group's, or the one picked inside it
    labelHits: v.optional(v.array(v.string())),
    labelTypos: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const text = args.text.trim().slice(0, MAX_TEXT);
    const wanted = args.categories?.slice(0, MAX_LABELS) ?? (args.category ? [args.category] : undefined);
    if (text.length < MIN_QUERY && !wanted) return none;
    const city = await cityBySlug(ctx, args.citySlug);
    if (!city) return none;

    const [upcoming, allPlaces, everyDeal, organizers] = await Promise.all([
      eventsIn(ctx, city._id, args.now), // also a festival that is on right now
      publishedPlaces(ctx, city),
      ctx.db.query('deals').withIndex('by_status', (q) => q.eq('status', 'active')).take(SAMPLE_CAP),
      ctx.db.query('organizers').withIndex('by_city', (q) => q.eq('cityId', city._id)).take(SAMPLE_CAP),
    ]);
    const published = new Map<string, Doc<'places'>>(allPlaces.map((p) => [p._id, p]));
    // Deals carry no region. While one read holds every active deal, it is the region's too; past that, the region's places are asked one by one, so none of their perks goes missing.
    // shortcut: that is one index read per place and search; give deals a `cityId` with an index once there are that many.
    const deals = everyDeal.length < SAMPLE_CAP ? everyDeal.filter((d) => published.has(d.placeId)) : (await Promise.all(allPlaces.map((p) => activeDeals(ctx, p._id)))).flat();
    const dealsOf = new Map<string, Doc<'deals'>[]>();
    for (const d of deals) dealsOf.set(d.placeId, [...(dealsOf.get(d.placeId) ?? []), d]);
    // The house account ("mitda Redaktion") is on everything curated: its name finds nothing.
    const organizer = new Map<string, string>(organizers.filter((o) => o.status === 'active' && !o.isHouse).map((o) => [o._id, o.name]));
    const by = (id: string | undefined) => (id ? organizer.get(id) : undefined);

    // Category ids from the client: a few at most, capped so a crafted call can't make every item walk a long list.
    const hits = (args.labelHits ?? []).slice(0, MAX_LABELS);
    const typoHits = [...hits, ...(args.labelTypos ?? []).slice(0, MAX_LABELS)];
    const opts = <T>(doc: (item: T) => { categories: string[] }, typos: boolean) => ({
      limit: LIMIT,
      typos,
      only: (item: T) => !wanted || doc(item).categories.some((c) => wanted.includes(c)),
      also: (item: T) => (typos ? typoHits : hits).some((c) => doc(item).categories.includes(c)),
    });
    // The typo pass reads the same fields again: build them once per item.
    const once = <T, F>(of: (item: T) => F) => {
      const done = new Map<T, F>();
      return (item: T) => {
        if (!done.has(item)) done.set(item, of(item));
        return done.get(item)!;
      };
    };
    // Soonest first: equals keep that order.
    const events = upcoming
      .map((event) => ({ event, place: (event.placeId && published.get(event.placeId)) || null, time: cardTime(event, args.now, Infinity, args.now) }))
      .filter(({ place }) => inTown(place, args.town, args.towns));
    const eventFields = once(({ event, place, time }: (typeof events)[number]): Fields => ({
      title: [event.title],
      names: [
        place?.name,
        by(event.organizerId),
        ...(event.program ?? []).flatMap((s) => [s.title, s.stage]),
        ...((place && dealsOf.get(place._id)) || []).filter((d) => dealValidAt(d, time.startsAt, city.timezone)).flatMap(dealWords),
      ],
      text: [place?.address, event.description, event.descriptionAlt?.text],
    }));
    const findEvents = (typos: boolean) => ranked(text, events, eventFields, { ...opts<(typeof events)[number]>((x) => x.event, typos), once: (x) => x.event.seriesId ?? x.event.dates }); // a series or a found event's linked dates (lib/dates.ts) once
    // By the alphabet among equals ("Bar Eins" still before a bar found by its category: a name scores, a category doesn't).
    const places = allPlaces.filter((place) => inTown(place, args.town, args.towns)).sort((a, b) => a.name.localeCompare(b.name));
    const placeFields = once((place: Doc<'places'>): Fields => ({
      title: [place.name],
      // Only deals whose dates hold now: one that is over or not begun is on no card.
      names: [by(place.organizerId), ...(dealsOf.get(place._id) ?? []).filter((d) => dealPhase(d, args.now, city.timezone) === null).flatMap(dealWords)],
      text: [place.address, place.description, place.descriptionAlt?.text],
    }));
    const findPlaces = (typos: boolean) => ranked(text, places, placeFields, opts<Doc<'places'>>((x) => x, typos));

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
      places: await Promise.all(foundPlaces.map(async ({ item }) => placeRow(ctx, item, await dealOn(ctx, item._id, args.now, city.timezone)))),
    };
  },
});

const MISSES_PER_HOUR = 60; // per caller; a shared IP gets ten times that
const MISSES_IN_ALL = 500; // an hour, everyone: a script can't fill the list

/**
 * A search in the whole region that found nothing: the words are counted for the week, so we see what is missing
 * (admin → Mehr → "Nicht gefunden"). Only the words: no account, no device, no time of day. Off until the flag
 * `searchMisses` is on, which waits for the privacy text (docs/tech/LEGAL.md). Never throws: nobody waits for it.
 */
export const missed = mutation({
  args: { citySlug: v.string(), text: v.string() },
  returns: v.null(),
  handler: async (ctx, { citySlug, text: raw }) => {
    const text = missOf(raw);
    const city = text && (await flagOn(ctx, 'searchMisses')) ? await cityBySlug(ctx, citySlug) : null;
    if (!text || !city) return null;
    const who = await caller(ctx);
    if (!(await tryHits(ctx, [{ key: `miss:${who.key}`, limit: who.user ? MISSES_PER_HOUR : MISSES_PER_HOUR * 10 }, { key: 'miss', limit: MISSES_IN_ALL }], HOUR))) return null;
    const week = mondayOf(Date.now(), city.timezone);
    const row = await ctx.db
      .query('searchMisses')
      .withIndex('by_city_week_text', (q) => q.eq('cityId', city._id).eq('week', week).eq('text', text))
      .unique();
    if (row) await ctx.db.patch(row._id, { count: row.count + 1 });
    else await ctx.db.insert('searchMisses', { cityId: city._id, week, text, count: 1 });
    return null;
  },
});

/**
 * "Probier mal" on the idle search tab: which of the words to try (`IDEAS`) are in the title, the description or the
 * programme of something upcoming, so a suggestion never leads to "Nichts gefunden". One read of the upcoming events
 * (the places only under a town filter).
 * Public and it scans, so it answers only what the app asks (`ideasAsked`: the clock on the full hour, the words ours)
 * and says "none" to anything else before reading: everyone in a region shares one cached answer per hour.
 * shortcut: a caller can still ask for other hours or towns, one scan each, as with any text in `find`; queries have no rate limit. Move both behind an action with one if that is abused.
 */
export const ideas = query({
  // `words`: sent by the app, must be `IDEAS`; optional because the server has the list.
  args: { ...region, now: v.number(), words: v.optional(v.array(v.string())) },
  handler: async (ctx, args) => {
    if (!ideasAsked(args.now, args.words)) return [];
    const city = await cityBySlug(ctx, args.citySlug);
    if (!city) return [];
    const narrowed = args.town !== undefined || !!args.towns;
    const [upcoming, places] = await Promise.all([eventsIn(ctx, city._id, args.now), narrowed ? publishedPlaces(ctx, city) : []]);
    const published = new Map<string, Doc<'places'>>(places.map((p) => [p._id, p]));
    const hays = upcoming
      .filter((event) => !narrowed || inTown((event.placeId && published.get(event.placeId)) || null, args.town, args.towns))
      .map((event) => hayOf([event.title, event.description, event.descriptionAlt?.text, ...(event.program ?? []).map((s) => s.title)]));
    return IDEAS.map((x) => x.word).filter((word) => {
      const parts = wordsOf(word);
      return hays.some((hay) => parts.every((part) => holds(hay, part)));
    });
  },
});
