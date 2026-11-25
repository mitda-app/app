import { ConvexError, v } from 'convex/values';

import { mutation, query } from './_generated/server';
import { activeDeal, dealValidAt } from './lib/deals';
import { checkName, checkToken, MAX_VOTERS, newShareToken } from './lib/plan';

/** Compose: 2–5 published events → a plan with an unguessable share token. No account needed (yet). */
export const create = mutation({
  args: { eventIds: v.array(v.id('events')) },
  handler: async (ctx, { eventIds }) => {
    const ids = [...new Set(eventIds)];
    if (ids.length < 2 || ids.length > 5) throw new ConvexError('2–5 options');
    const events = await Promise.all(ids.map((id) => ctx.db.get(id)));
    if (events.some((e) => !e || e.status !== 'published')) throw new ConvexError('unknown event');
    const cityId = events[0]!.cityId;
    if (events.some((e) => e!.cityId !== cityId)) throw new ConvexError('mixed cities');

    const shareToken = newShareToken();
    await ctx.db.insert('plans', { cityId, shareToken, eventIds: ids, status: 'open' });
    return shareToken;
  },
});

/** Vote page. Votes inside a plan are always visible to its participants (no public threshold). */
export const get = query({
  // Token and guest token come from the URL / device: plain strings, bad values give null, not a throw.
  args: { token: v.string(), guestToken: v.optional(v.string()) },
  handler: async (ctx, { token, guestToken }) => {
    const plan = await ctx.db
      .query('plans')
      .withIndex('by_token', (q) => q.eq('shareToken', token))
      .unique();
    if (!plan) return null;
    const city = await ctx.db.get(plan.cityId);
    const votes = await ctx.db
      .query('votes')
      .withIndex('by_plan_guest', (q) => q.eq('planId', plan._id))
      .take(MAX_VOTERS);

    const options = await Promise.all(
      plan.eventIds.map(async (id) => {
        const event = await ctx.db.get(id);
        if (!event || (event.status !== 'published' && event.status !== 'cancelled')) return null;
        const place = event.placeId ? await ctx.db.get(event.placeId) : null;
        const visiblePlace = place?.status === 'published' ? place : null;
        const deal = visiblePlace ? await activeDeal(ctx, visiblePlace._id) : null;
        const tier = deal && city && dealValidAt(deal, event.startsAt, city.timezone) ? [...deal.tiers].sort((a, b) => a.minGroupSize - b.minGroupSize)[0] : null;
        return {
          _id: event._id,
          title: event.title,
          startsAt: event.startsAt,
          isFree: event.isFree,
          priceMin: event.priceMin ?? null,
          cancelled: event.status === 'cancelled',
          placeName: visiblePlace?.name ?? null,
          deal: tier ?? null,
          voters: votes.filter((vote) => vote.eventId === id).map((vote) => vote.displayName),
        };
      }),
    );

    return {
      status: plan.status,
      options: options.filter((o) => o !== null),
      myVote: guestToken ? (votes.find((vote) => vote.guestToken === guestToken)?.eventId ?? null) : null,
    };
  },
});

/** Guest vote: one per device token per plan, changing it replaces the old one. */
export const vote = mutation({
  args: { token: v.string(), guestToken: v.string(), displayName: v.string(), eventId: v.id('events') },
  handler: async (ctx, args) => {
    const guestToken = checkToken(args.guestToken);
    const displayName = checkName(args.displayName);
    const plan = await ctx.db
      .query('plans')
      .withIndex('by_token', (q) => q.eq('shareToken', args.token))
      .unique();
    if (!plan || plan.status !== 'open') throw new ConvexError('plan closed');
    if (!plan.eventIds.includes(args.eventId)) throw new ConvexError('unknown option');

    const existing = await ctx.db
      .query('votes')
      .withIndex('by_plan_guest', (q) => q.eq('planId', plan._id).eq('guestToken', guestToken))
      .unique();
    if (existing) return ctx.db.patch(existing._id, { eventId: args.eventId, displayName });

    const count = (await ctx.db.query('votes').withIndex('by_plan_guest', (q) => q.eq('planId', plan._id)).take(MAX_VOTERS)).length;
    if (count >= MAX_VOTERS) throw new ConvexError('plan full');
    await ctx.db.insert('votes', { planId: plan._id, eventId: args.eventId, guestToken, displayName });
  },
});
