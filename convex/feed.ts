import { getAuthUserId } from '@convex-dev/auth/server';
import { v } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import { query, type QueryCtx } from './_generated/server';
import { followedPlaces } from './follows';
import { activeDeal, dealTeaser, dealValidAt } from './lib/deals';
import { imageFor } from './lib/images';
import { proofOf } from './lib/hype';
import { hypeWeight, tierWeight } from './lib/rank';
import { isSolo } from './lib/social';
import { feedWindow } from './lib/time';
import { classify, DEFAULT_EVENT_MS, tonightWindow, weatherBadge, weatherFactor, type WeatherBadge } from './lib/weather';
import { forecast } from './weather';

/** The viewer's followed places; read only when the "Folge ich" filter is on, so every other feed stays shared in the cache. */
async function myFollows(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);
  return userId ? followedPlaces(ctx, userId) : new Set<string>();
}

const SAMPLE_CAP = 1000; // shortcut: in-memory filtering, fine for one city; add filtered indexes past ~1k events/week

/**
 * One event card row. `place` = its published place or null, `deal` = the deal valid at the event's start or null,
 * `weather` = the card's weather badge (WEATHER.md), only the feed sets it. `proof` = its social-proof label (HYPE.md).
 */
export async function eventRow(
  ctx: QueryCtx,
  event: Doc<'events'>,
  place: Doc<'places'> | null,
  deal: Doc<'deals'> | null,
  weather: WeatherBadge = null,
) {
  const tier = event.tier ?? place?.tier ?? 'normal';
  return {
    _id: event._id,
    title: event.title,
    startsAt: event.startsAt,
    categories: event.categories,
    isFree: event.isFree,
    priceMin: event.priceMin ?? null,
    ageMin: event.ageMin ?? null,
    ageMax: event.ageMax ?? null,
    tier,
    proof: proofOf(event, tier),
    fitAgeMin: event.fitAgeMin ?? null,
    fitAgeMax: event.fitAgeMax ?? null,
    solo: isSolo(event, place),
    isSample: event.source === 'sample',
    ...(await imageFor(ctx, event, place)),
    place: place ? { _id: place._id, name: place.name, lat: place.lat, lng: place.lng } : null,
    deal: deal ? dealTeaser(deal) : null,
    weather,
  };
}

/** One place card row. `now` only where "Neu" may show (the feed). */
export async function placeRow(ctx: QueryCtx, place: Doc<'places'>, deal: Doc<'deals'> | null, weather: WeatherBadge = null, now?: number) {
  return {
    _id: place._id,
    name: place.name,
    categories: place.categories,
    priceLevel: place.priceLevel,
    tier: place.tier ?? 'normal',
    proof: proofOf(place, place.tier ?? 'normal', now),
    isFree: place.tags.includes('free'),
    solo: isSolo(null, place),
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
    following: v.optional(v.boolean()), // only places the signed-in user follows; nothing for guests
    category: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const city = await ctx.db
      .query('cities')
      .withIndex('by_slug', (q) => q.eq('slug', args.citySlug))
      .unique();
    if (!city) return [];

    const [from, to] = feedWindow(args.range, args.now, city.timezone);
    const events = await ctx.db
      .query('events')
      .withIndex('by_city_status_start', (q) =>
        q.eq('cityId', city._id).eq('status', 'published').gte('startsAt', from).lt('startsAt', to),
      )
      .take(SAMPLE_CAP);

    const placeCache = new Map<string, Promise<Doc<'places'> | null>>();
    const dealCache = new Map<string, Promise<Doc<'deals'> | null>>();
    const items = await Promise.all(
      events.map(async (event) => {
        const pid = event.placeId;
        if (pid && !placeCache.has(pid)) {
          placeCache.set(pid, ctx.db.get(pid));
          dealCache.set(pid, activeDeal(ctx, pid));
        }
        const place = pid ? await placeCache.get(pid)! : null;
        const deal = pid ? await dealCache.get(pid)! : null;
        const dealValid = deal && dealValidAt(deal, event.startsAt, city.timezone) ? deal : null;
        return { event, place: place?.status === 'published' ? place : null, deal: dealValid };
      }),
    );

    const followed = args.following ? await myFollows(ctx) : null;
    const visible = items.filter(({ event, place, deal }) => {
      if (args.solo && !isSolo(event, place)) return false;
      if (followed && !(place && followed.has(place._id))) return false;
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
      visible.map(({ event, place, deal }) => {
        const w = classify(rows, event.startsAt, event.endsAt ?? event.startsAt + DEFAULT_EVENT_MS, args.now);
        return eventRow(ctx, event, place, deal, weatherBadge(w, event.setting));
      }),
    );
  },
});

const PLACE_CAP = 30;

/**
 * Places for the feed's "Orte" section: they have no time, so the same filters apply minus the range.
 * Ranked by editorial tier × hype × deal (×2) × tonight's weather factor (rain: indoor first), then by name. The viewer's own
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
    following: v.optional(v.boolean()), // only places the signed-in user follows; nothing for guests
    category: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const city = await ctx.db
      .query('cities')
      .withIndex('by_slug', (q) => q.eq('slug', args.citySlug))
      .unique();
    if (!city) return [];
    // shortcut: reads the city's places and filters in memory, fine for a few hundred; index by category past that
    const all = await ctx.db
      .query('places')
      .withIndex('by_city', (q) => q.eq('cityId', city._id))
      .take(SAMPLE_CAP);
    const followed = args.following ? await myFollows(ctx) : null;
    const matching = all.filter((place) => {
      if (place.status !== 'published') return false;
      if (args.solo && !isSolo(null, place)) return false;
      if (followed && !followed.has(place._id)) return false;
      if (args.free && !place.tags.includes('free')) return false;
      if (args.indoor && place.setting === 'outdoor') return false;
      if (args.alcoholFree && !place.tags.includes('alcohol_free_friendly')) return false;
      if (args.category && !place.categories.includes(args.category)) return false;
      return true;
    });
    const w = args.now === undefined ? null : classify(await forecast(ctx, city._id), ...tonightWindow(args.now, city.timezone), args.now);
    const withDeals = await Promise.all(
      matching.map(async (place) => {
        const deal = await activeDeal(ctx, place._id);
        const tier = place.tier ?? 'normal';
        return { place, deal, score: tierWeight[tier] * hypeWeight(proofOf(place, tier)) * (deal ? 2 : 1) * weatherFactor(w, place.setting) };
      }),
    );
    return Promise.all(
      withDeals
        .filter(({ deal }) => !args.deals || deal)
        .sort((a, b) => b.score - a.score || a.place.name.localeCompare(b.place.name))
        .slice(0, PLACE_CAP)
        .map(({ place, deal }) => placeRow(ctx, place, deal, weatherBadge(w, place.setting), args.now)),
    );
  },
});
