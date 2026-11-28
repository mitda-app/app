import { v } from 'convex/values';

import { query } from './_generated/server';
import { eventsIn, siteOf } from './feed';
import { townName } from './cities';
import { signals } from './lib/awareness';
import { activeDeal, publicDeal } from './lib/deals';
import { proofOf } from './lib/hype';
import { imageFor } from './lib/images';
import { cardTime } from './lib/span';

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
    const upcoming = await eventsIn(ctx, place.cityId, now, now + UPCOMING_DAYS * 86_400_000);

    return {
      _id: place._id,
      name: place.name,
      address: place.address,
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
      deal: deal ? publicDeal(deal) : null,
      events: upcoming
        .filter((e) => e.placeId === place._id)
        .map((e) => ({ _id: e._id, title: e.title, categories: e.categories, ...cardTime(e, now, Infinity, now), isFree: e.isFree, priceMin: e.priceMin ?? null, ageMin: e.ageMin ?? null, ageMax: e.ageMax ?? null })),
    };
  },
});
