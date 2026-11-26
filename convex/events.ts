import { v } from 'convex/values';

import { query } from './_generated/server';
import { activeDeal, dealValidAt, publicDeal } from './lib/deals';
import { proofOf } from './lib/hype';
import { imageFor } from './lib/images';
import { isSolo } from './lib/social';

/** Event detail. Returns null for unknown ids and for draft/hidden events. */
export const get = query({
  // Plain string: it comes straight from the URL, so a malformed id must give "not found", not a throw.
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const eventId = ctx.db.normalizeId('events', id);
    const event = eventId ? await ctx.db.get(eventId) : null;
    if (!event || (event.status !== 'published' && event.status !== 'cancelled')) return null;

    const city = await ctx.db.get(event.cityId);
    const place = event.placeId ? await ctx.db.get(event.placeId) : null;
    const visiblePlace = place?.status === 'published' ? place : null;
    const deal = visiblePlace ? await activeDeal(ctx, visiblePlace._id) : null;

    return {
      _id: event._id,
      title: event.title,
      startsAt: event.startsAt,
      endsAt: event.endsAt ?? null,
      categories: event.categories,
      setting: event.setting,
      isFree: event.isFree,
      priceMin: event.priceMin ?? null,
      priceMax: event.priceMax ?? null,
      ageMin: event.ageMin ?? null,
      ageMax: event.ageMax ?? null,
      solo: isSolo(event, visiblePlace),
      proof: proofOf(event, event.tier ?? visiblePlace?.tier ?? 'normal'),
      ticketUrl: event.ticketUrl ?? null,
      source: event.source,
      sourceUrl: event.sourceUrl ?? null,
      verifiedAt: event.verifiedAt,
      cancelled: event.status === 'cancelled',
      ...(await imageFor(ctx, event, visiblePlace)),
      place: visiblePlace ? { _id: visiblePlace._id, name: visiblePlace.name, address: visiblePlace.address } : null,
      deal: deal && city && dealValidAt(deal, event.startsAt, city.timezone) ? publicDeal(deal) : null,
    };
  },
});
