import { v } from 'convex/values';

import { query } from './_generated/server';
import { activeDeal, publicDeal } from './lib/deals';
import { proofOf } from './lib/hype';
import { imageFor } from './lib/images';

const UPCOMING_DAYS = 14;

/** Place detail with its active deal and published events of the next 14 days. */
export const get = query({
  args: { id: v.string(), now: v.number() },
  handler: async (ctx, { id, now }) => {
    const placeId = ctx.db.normalizeId('places', id);
    const place = placeId ? await ctx.db.get(placeId) : null;
    if (!place || place.status !== 'published') return null;

    const deal = await activeDeal(ctx, place._id);
    // shortcut: scans the city's upcoming events and filters by place; add a by_place index when cities get big
    const upcoming = await ctx.db
      .query('events')
      .withIndex('by_city_status_start', (q) =>
        q
          .eq('cityId', place.cityId)
          .eq('status', 'published')
          .gte('startsAt', now)
          .lt('startsAt', now + UPCOMING_DAYS * 86_400_000),
      )
      .take(500);

    return {
      _id: place._id,
      name: place.name,
      address: place.address,
      lat: place.lat,
      lng: place.lng,
      categories: place.categories,
      setting: place.setting,
      priceLevel: place.priceLevel,
      tags: place.tags,
      verifiedAt: place.verifiedAt,
      proof: proofOf(place, place.tier ?? 'normal', now),
      ...(await imageFor(ctx, place)),
      deal: deal ? publicDeal(deal) : null,
      events: upcoming
        .filter((e) => e.placeId === place._id)
        .map((e) => ({ _id: e._id, title: e.title, startsAt: e.startsAt, isFree: e.isFree, priceMin: e.priceMin ?? null, ageMin: e.ageMin ?? null, ageMax: e.ageMax ?? null })),
    };
  },
});
