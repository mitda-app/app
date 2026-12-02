// Free now, paid later (docs/PRODUCT.md §12.1): the monthly recap on Mein Place "Heute", the "Was kostet mitda?"
// page, and the founding partners on /for-places. No price anywhere: nothing here knows one.
import { v } from 'convex/values';

import { query, type QueryCtx } from './_generated/server';
import type { Id } from './_generated/dataModel';
import { requireRole } from './lib/access';
import { cityBySlug } from './lib/city';
import { env } from './lib/env';
import { imageFor } from './lib/images';
import { DEMAND_MIN_PLANS, foundingNumber, PROOF_MIN_PARTNERS, summarize } from './lib/recap';
import { activated } from './lib/redeem';
import { DAY, nightOf } from './lib/time';

// shortcut: counted on read like redemptions.forOrganizer; move to a daily rollup when a venue nears these bounds.
const SCAN = 5000;
const ORGS = 1000;
const FOLLOWS = 5000;

const announcedAt = () => (env.FEES_ANNOUNCED_AT ? Number(env.FEES_ANNOUNCED_AT) : null);

async function founding(ctx: QueryCtx, org: { _id: Id<'organizers'>; _creationTime: number; cityId: Id<'cities'> }) {
  const all = await ctx.db.query('organizers').withIndex('by_city', (q) => q.eq('cityId', org.cityId)).take(ORGS);
  const number = foundingNumber(org, all, announcedAt());
  return number === null ? null : { number, since: org._creationTime };
}

/** Distinct accounts following the venue or one of its places. */
async function followers(ctx: QueryCtx, organizerId: Id<'organizers'>, placeIds: Id<'places'>[]) {
  const lists = await Promise.all([
    ctx.db.query('follows').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId)).take(FOLLOWS),
    ...placeIds.map((id) => ctx.db.query('follows').withIndex('by_place', (q) => q.eq('placeId', id)).take(FOLLOWS)),
  ]);
  return new Set(lists.flat().map((f) => f.userId)).size;
}

/**
 * Mein Place: this month so far, founding status, and what stays free (followers, upcoming events). `demand` is set only
 * in a month without groups and only when the city's planning is big enough to impress (DEMAND_MIN_PLANS).
 * Staff may read it, as they read the redemption counts. `now` = the client's clock (queries stay cacheable).
 */
export const forOrganizer = query({
  args: { organizerId: v.id('organizers'), now: v.number() },
  handler: async (ctx, { organizerId, now }) => {
    const { organizer } = await requireRole(ctx, organizerId, 'staff');
    const city = await ctx.db.get(organizer.cityId);
    if (!city) return null;
    const raw = await ctx.db
      .query('redemptions')
      .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId).gt('_creationTime', now - 63 * DAY))
      .order('desc')
      .take(SCAN);
    const month = summarize(raw.filter(activated), nightOf(now, city.timezone));
    const places = await ctx.db.query('places').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId)).collect();
    const upcoming = await ctx.db
      .query('events')
      .withIndex('by_organizer_start', (q) => q.eq('organizerId', organizerId).gt('startsAt', now))
      .take(500);

    let demand: { plans: number; voters: number } | null = null;
    if (month.groups === 0) {
      const plans = (await ctx.db.query('plans').withIndex('by_creation_time', (q) => q.gt('_creationTime', now - 7 * DAY)).take(SCAN)).filter(
        (p) => p.cityId === organizer.cityId,
      );
      if (plans.length >= DEMAND_MIN_PLANS) {
        const ids = new Set(plans.map((p) => p._id as string));
        const votes = await ctx.db.query('votes').withIndex('by_creation_time', (q) => q.gt('_creationTime', now - 7 * DAY)).take(SCAN * 4);
        demand = { plans: plans.length, voters: new Set(votes.filter((x) => ids.has(x.planId)).map((x) => x.guestToken)).size };
      }
    }

    return {
      ...month,
      truncated: raw.length === SCAN,
      founding: await founding(ctx, organizer),
      followers: await followers(ctx, organizerId, places.map((p) => p._id)),
      events: upcoming.filter((e) => e.status === 'published').length,
      places: places.length,
      demand,
    };
  },
});

/** /for-places: the founding partners of a city, newest first, with a picture each. null below PROOF_MIN_PARTNERS. */
export const partners = query({
  args: { citySlug: v.string() },
  handler: async (ctx, { citySlug }) => {
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return null;
    const at = announcedAt();
    const orgs = (await ctx.db.query('organizers').withIndex('by_city', (q) => q.eq('cityId', city._id)).take(ORGS)).filter(
      (o) => !o.isHouse && o.status === 'active' && (at === null || o._creationTime < at),
    );
    if (orgs.length < PROOF_MIN_PARTNERS) return null;
    // One published place per venue, with its own picture: the faces of the row.
    const faces: { name: string; image: string }[] = [];
    for (const o of orgs.sort((a, b) => b._creationTime - a._creationTime)) {
      if (faces.length === 5) break;
      const place = (await ctx.db.query('places').withIndex('by_organizer', (q) => q.eq('organizerId', o._id)).take(5)).find((p) => p.status === 'published');
      if (!place) continue;
      const { image } = await imageFor(ctx, place);
      if (image) faces.push({ name: place.name, image });
    }
    return { count: orgs.length, faces };
  },
});
