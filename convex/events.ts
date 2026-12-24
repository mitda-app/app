import { v } from 'convex/values';

import { query } from './_generated/server';
import { siteOf } from './feed';
import { townName } from './cities';
import { followableOrganizer } from './follows';
import { signals } from './lib/awareness';
import { dealAt, publicDeal } from './lib/deals';
import { proofOf } from './lib/hype';
import { imageFor } from './lib/images';
import { isOn } from './lib/items';
import { isSolo } from './lib/social';
import { DAY } from './lib/time';

/** Event detail. Returns null for unknown ids and for draft/hidden events. */
export const get = query({
  // Plain string: it comes straight from the URL, so a malformed id must give "not found", not a throw.
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const eventId = ctx.db.normalizeId('events', id);
    const event = eventId ? await ctx.db.get(eventId) : null;
    if (!event || (!isOn(event) && event.status !== 'cancelled')) return null;

    const [city, place] = await Promise.all([ctx.db.get(event.cityId), event.placeId ? ctx.db.get(event.placeId) : null]);
    const visiblePlace = place?.status === 'published' ? place : null;
    const deal = visiblePlace && city ? await dealAt(ctx, visiblePlace._id, event.startsAt, city.timezone) : null;
    // Its other dates (convex/lib/dates.ts), live ones; the client leaves out what is over by its own clock.
    const key = event.dates;
    const others = key
      ? (
          await ctx.db
            .query('events')
            .withIndex('by_dates', (q) => q.eq('dates', key).gte('startsAt', event.startsAt - 30 * DAY))
            .take(40)
        ).filter((e) => e._id !== event._id && e.status === 'published')
      : [];

    return {
      _id: event._id,
      title: event.title,
      subtitle: event.subtitle ?? null, // the second line: "Die 2010er Party" under "Good Feeling"
      startsAt: event.startsAt,
      endsAt: event.endsAt ?? null,
      categories: event.categories,
      series: event.seriesId ?? null, // "Weniger davon" can turn the series down
      setting: event.setting,
      isFree: event.isFree,
      priceMin: event.priceMin ?? null,
      priceMax: event.priceMax ?? null,
      tickets: event.tickets ?? null, // the Place says: none left, or only at the door
      ageMin: event.ageMin ?? null,
      ageMax: event.ageMax ?? null,
      solo: isSolo(event, visiblePlace),
      awareness: signals(event.awareness, visiblePlace?.awareness), // its own signals plus its place's
      proof: proofOf(event, event.tier ?? visiblePlace?.tier ?? 'normal'),
      tonightUntil: event.status === 'published' ? (event.tonightUntil ?? null) : null, // "Heute was los" until then (HYPE.md "Live signals")
      ticketUrl: event.ticketUrl ?? null,
      tip: event.tip ?? null,
      description: event.description, // descriptionAlt: its translation, shown when its lang is the viewer's
      descriptionAlt: event.descriptionAlt,
      source: event.source,
      sourceUrl: event.sourceUrl ?? null,
      verifiedAt: event.verifiedAt,
      cancelled: event.status === 'cancelled',
      cancelReason: (event.status === 'cancelled' && event.cancelReason) || null,
      ...(await imageFor(ctx, event, visiblePlace)),
      program: event.program ?? [],
      place: visiblePlace
        ? { _id: visiblePlace._id, name: visiblePlace.name, address: visiblePlace.address, ...siteOf(visiblePlace), town: await townName(ctx, visiblePlace) }
        : null,
      organizer: await followableOrganizer(ctx, event, visiblePlace), // { _id, name } when it can be followed apart from the place (docs/tech/SOCIAL.md "Folgen")
      deal: deal && publicDeal(deal, visiblePlace),
      dates: others.map((e) => ({ _id: e._id, startsAt: e.startsAt })), // "Weitere Termine" (since 1.79)
    };
  },
});
