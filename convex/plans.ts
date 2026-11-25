import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import { internalMutation, mutation, query } from './_generated/server';
import { activeDeal, dealValidAt } from './lib/deals';
import { checkName, checkToken, MAX_VOTERS, newShareToken } from './lib/plan';
import { hit } from './lib/rateLimit';

const DAY = 24 * 60 * 60 * 1000;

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
    const creatorId = (await getAuthUserId(ctx)) ?? undefined;
    await ctx.db.insert('plans', { cityId, shareToken, eventIds: ids, status: 'open', creatorId });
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

/**
 * Guest vote: one per device token per plan, changing it replaces the old one.
 * Internal: clients vote via POST /vote (convex/http.ts), which adds the IP hash for the rate limit.
 */
export const vote = internalMutation({
  args: {
    token: v.string(),
    guestToken: v.string(),
    displayName: v.string(),
    eventId: v.string(),
    ipHash: v.string(),
    userId: v.optional(v.id('users')),
  },
  handler: async (ctx, args) => {
    await hit(ctx, `vote:${args.ipHash}:${args.token}`, 20, 10 * 60 * 1000);
    const guestToken = checkToken(args.guestToken);
    const displayName = checkName(args.displayName);
    const plan = await ctx.db
      .query('plans')
      .withIndex('by_token', (q) => q.eq('shareToken', args.token))
      .unique();
    if (!plan || plan.status !== 'open') throw new ConvexError('plan closed');
    const eventId = plan.eventIds.find((id) => id === args.eventId);
    if (!eventId) throw new ConvexError('unknown option');

    const existing = await ctx.db
      .query('votes')
      .withIndex('by_plan_guest', (q) => q.eq('planId', plan._id).eq('guestToken', guestToken))
      .unique();
    if (existing) return ctx.db.patch(existing._id, { eventId, displayName, userId: existing.userId ?? args.userId });

    const count = (await ctx.db.query('votes').withIndex('by_plan_guest', (q) => q.eq('planId', plan._id)).take(MAX_VOTERS)).length;
    if (count >= MAX_VOTERS) throw new ConvexError('plan full');
    await ctx.db.insert('votes', { planId: plan._id, eventId, guestToken, displayName, userId: args.userId });
  },
});

/** Daily (convex/crons.ts): delete plans older than 90 days with their votes, and stale rate-limit rows. */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - 90 * DAY;
    const plans = await ctx.db
      .query('plans')
      .withIndex('by_creation_time', (q) => q.lt('_creationTime', cutoff))
      .take(50);
    for (const plan of plans) {
      const votes = await ctx.db
        .query('votes')
        .withIndex('by_plan_guest', (q) => q.eq('planId', plan._id))
        .collect();
      await Promise.all(votes.map((vote) => ctx.db.delete(vote._id)));
      await ctx.db.delete(plan._id);
    }
    const limits = await ctx.db
      .query('rateLimits')
      .withIndex('by_creation_time', (q) => q.lt('_creationTime', Date.now() - DAY))
      .take(500);
    await Promise.all(limits.filter((l) => l.windowStart < Date.now() - DAY).map((l) => ctx.db.delete(l._id)));
    // More left than one batch: continue right away instead of waiting a day.
    if (plans.length === 50) await ctx.scheduler.runAfter(0, internal.plans.cleanup, {});
  },
});
