import { v } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import { query, type QueryCtx } from './_generated/server';
import { siteOf } from './feed';
import { townName } from './cities';
import { signals } from './lib/awareness';
import { cityBySlug } from './lib/city';
import { foldDates } from './lib/dates';
import { dealOn, publicDeal } from './lib/deals';
import { proofOf } from './lib/hype';
import { imageFor } from './lib/images';
import { cardTime, carried, MAX_RUN_MS } from './lib/span';
import { CITY_TZ, DAY } from './lib/time';

const UPCOMING_DAYS = 14;

/** Place detail with its active deal and published events of the next 14 days. */
export const get = query({
  args: { id: v.string(), now: v.number() },
  handler: async (ctx, { id, now }) => {
    const placeId = ctx.db.normalizeId('places', id);
    const place = placeId ? await ctx.db.get(placeId) : null;
    if (!place || place.status !== 'published') return null;
    return placeView(ctx, place, now);
  },
});

/** What guests see of a published place: `get` above, and its link page (placePage.ts). */
export async function placeView(ctx: QueryCtx, place: Doc<'places'>, now: number) {
  // The deal guests get right now, never one past or before its dates (lib/deals.ts).
  const city = await ctx.db.get(place.cityId);
  const deal = await dealOn(ctx, place._id, now, city?.timezone ?? CITY_TZ);
  // Its own events only (a city's changes elsewhere leave this page's cache alone); a festival still running counts, as in the feed.
  const upcoming = (
    await ctx.db
      .query('events')
      .withIndex('by_place_start', (q) => q.eq('placeId', place._id).gte('startsAt', now - MAX_RUN_MS).lt('startsAt', now + UPCOMING_DAYS * DAY))
      .take(200)
  ).filter((e) => e.status === 'published' && (e.startsAt >= now || carried(e, now)));

  return {
    _id: place._id,
    name: place.name,
    address: place.address,
    website: place.website ?? null,
    tip: place.tip ?? null,
    description: place.description, // descriptionAlt: its translation, shown when its lang is the viewer's
    descriptionAlt: place.descriptionAlt,
    town: await townName(ctx, place),
    ...siteOf(place),
    categories: place.categories,
    setting: place.setting,
    priceLevel: place.priceLevel,
    ageMin: place.ageMin ?? null,
    ageMax: place.ageMax ?? null,
    tags: place.tags,
    awareness: signals(place.awareness),
    verifiedAt: place.verifiedAt,
    hours: place.hours ?? null,
    proof: proofOf(place, place.tier ?? 'normal', now),
    tonightUntil: place.tonightUntil ?? null, // "Heute was los" until then (HYPE.md "Live signals")
    ...(await imageFor(ctx, place)),
    deal: deal ? publicDeal(deal, place) : null,
    // One event on several dates once, its later ones as `also` (convex/lib/dates.ts).
    events: foldDates(upcoming, (e) => e.dates, (e) => e.startsAt, now).map(({ row: e, also }) => ({
      ...{ _id: e._id, title: e.title, subtitle: e.subtitle ?? null, categories: e.categories, ...cardTime(e, now, Infinity, now) },
      ...{ isFree: e.isFree, priceMin: e.priceMin ?? null, tickets: e.tickets ?? null, ageMin: e.ageMin ?? null, ageMax: e.ageMax ?? null, also },
    })),
  };
}

/**
 * How many Places a region lists, for Konto's "5 von 212 Orten" (since 1.47). The same for everyone in a region, so
 * one cached answer serves them all. 0 for an unknown region.
 */
export const count = query({
  args: { city: v.string() },
  returns: v.number(),
  handler: async (ctx, { city }) => {
    const region = await cityBySlug(ctx, city);
    if (!region) return 0;
    // shortcut: reads every published place of the region to count them; keep a counter on the city past a few thousand.
    const all = await ctx.db
      .query('places')
      .withIndex('by_city_status', (q) => q.eq('cityId', region._id).eq('status', 'published'))
      .collect();
    return all.length;
  },
});
