import { v } from 'convex/values';

import { query } from './_generated/server';
import { siteOf } from './feed';
import { townName } from './cities';
import { signals } from './lib/awareness';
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
      description: place.description, // descriptionAlt: its translation, shown when its lang is the viewer's
      descriptionAlt: place.descriptionAlt,
      town: await townName(ctx, place),
      ...siteOf(place),
      categories: place.categories,
      setting: place.setting,
      priceLevel: place.priceLevel,
      tags: place.tags,
      awareness: signals(place.awareness),
      verifiedAt: place.verifiedAt,
      hours: place.hours ?? null,
      proof: proofOf(place, place.tier ?? 'normal', now),
      tonightUntil: place.tonightUntil ?? null, // "Heute was los" until then (HYPE.md "Live signals")
      ...(await imageFor(ctx, place)),
      deal: deal ? publicDeal(deal, place) : null,
      events: upcoming.map((e) => ({ _id: e._id, title: e.title, subtitle: e.subtitle ?? null, categories: e.categories, ...cardTime(e, now, Infinity, now), isFree: e.isFree, priceMin: e.priceMin ?? null, ageMin: e.ageMin ?? null, ageMax: e.ageMax ?? null })),
    };
  },
});
