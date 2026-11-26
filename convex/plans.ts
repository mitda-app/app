import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import { internalMutation, mutation, query } from './_generated/server';
import type { Doc } from './_generated/dataModel';
import { dealFor } from './lib/age';
import { activeDeal, dealTeaser, dealValidAt } from './lib/deals';
import { imageFor } from './lib/images';
import { checkName, checkToken, leading, MAX_VOTERS, newShareToken } from './lib/plan';
import { hit } from './lib/rateLimit';

const DAY = 24 * 60 * 60 * 1000;
const NAMES_SHOWN = 8; // voter names per option on the Pläne tab: enough for the avatars

/** A plan follows its planner (docs/tech/AGE.md): a planner too young for the deal gets its alcohol-free variant, or none. */
function planDeal(deal: Doc<'deals'>, plannerAge: number | undefined) {
  const t = dealTeaser(deal);
  if (!t.firstTier) return null;
  const { minGroupSize, perk } = t.firstTier;
  const pick = dealFor({ minGroupSize, perk, ageMin: t.ageMin, alcoholFree: t.alcoholFree?.firstTier ?? null }, plannerAge);
  return pick && (pick.kind === 'full' ? pick.deal : { ...pick.deal, ageMin: null, alcoholFree: null });
}

/** Compose: 2–5 published events → a plan with an unguessable share token. No account needed (yet). `age` = the planner's, if known. */
export const create = mutation({
  args: { eventIds: v.array(v.id('events')), age: v.optional(v.number()) },
  handler: async (ctx, { eventIds, age }) => {
    if (age !== undefined && !(Number.isInteger(age) && age >= 0 && age <= 120)) throw new ConvexError('bad age');
    const ids = [...new Set(eventIds)];
    if (ids.length < 2 || ids.length > 5) throw new ConvexError('2–5 options');
    const events = await Promise.all(ids.map((id) => ctx.db.get(id)));
    if (events.some((e) => !e || e.status !== 'published')) throw new ConvexError('unknown event');
    const cityId = events[0]!.cityId;
    if (events.some((e) => e!.cityId !== cityId)) throw new ConvexError('mixed cities');

    const shareToken = newShareToken();
    const creatorId = (await getAuthUserId(ctx)) ?? undefined;
    await ctx.db.insert('plans', { cityId, shareToken, eventIds: ids, status: 'open', creatorId, dealAge: age !== undefined && age < 18 ? age : undefined });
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
        return {
          _id: event._id,
          title: event.title,
          startsAt: event.startsAt,
          isFree: event.isFree,
          priceMin: event.priceMin ?? null,
          cancelled: event.status === 'cancelled',
          placeName: visiblePlace?.name ?? null,
          deal: deal && city && dealValidAt(deal, event.startsAt, city.timezone) ? planDeal(deal, plan.dealAge) : null,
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
 * "Pläne" tab: the signed-in user's plans plus plans this device created (tokens kept locally, so it works without an
 * account). A token is the plan's secret, same access rule as `get`. Newest first. Per option what a card needs: the
 * picture (as `Media` takes it), when and where, its votes and the first voters' names. `winnerId` once the plan is fixed,
 * with the winner's `deal` as its planner may see it. Whether a plan is over is the client's call (`planState`), so this
 * query needs no clock. `mine` = the viewer created it and may fix it.
 */
export const mine = query({
  args: { tokens: v.array(v.string()) },
  handler: async (ctx, { tokens }) => {
    const userId = await getAuthUserId(ctx);
    const own = userId
      ? await ctx.db
          .query('plans')
          .withIndex('by_creator', (q) => q.eq('creatorId', userId))
          .order('desc')
          .take(20)
      : [];
    const local = await Promise.all(
      tokens
        .filter((tok) => /^[\w-]{16,64}$/.test(tok))
        .slice(0, 20)
        .map((tok) => ctx.db.query('plans').withIndex('by_token', (q) => q.eq('shareToken', tok)).unique()),
    );
    const plans = [...new Map([...own, ...local].filter((p) => p !== null).map((p) => [p._id, p])).values()]
      .sort((a, b) => b._creationTime - a._creationTime)
      .slice(0, 20);

    return Promise.all(
      plans.map(async (plan) => {
        const votes = await ctx.db
          .query('votes')
          .withIndex('by_plan_guest', (q) => q.eq('planId', plan._id))
          .take(MAX_VOTERS);
        const events = await Promise.all(plan.eventIds.map((id) => ctx.db.get(id)));
        const rows = await Promise.all(
          events.map(async (event) => {
            if (!event || (event.status !== 'published' && event.status !== 'cancelled')) return null;
            const found = event.placeId ? await ctx.db.get(event.placeId) : null;
            const place = found?.status === 'published' ? found : null;
            const voters = votes.filter((vote) => vote.eventId === event._id).map((vote) => vote.displayName);
            return {
              place,
              option: {
                _id: event._id,
                title: event.title,
                startsAt: event.startsAt,
                categories: event.categories,
                cancelled: event.status === 'cancelled',
                placeName: place?.name ?? null,
                ...(await imageFor(ctx, event, place)),
                votes: voters.length,
                voters: voters.slice(0, NAMES_SHOWN),
              },
            };
          }),
        );
        const options = rows.flatMap((r) => (r ? [r.option] : []));
        // Fixed is fixed: the stored winner stays, even cancelled (the card says so). Older locked plans have none stored.
        const winner = plan.status === 'locked' ? (options.find((o) => o._id === plan.winnerId) ?? (plan.winnerId ? null : leading(options))) : null;
        const at = winner && rows.find((r) => r?.option._id === winner._id)?.place;
        const deal = at ? await activeDeal(ctx, at._id) : null;
        const city = deal ? await ctx.db.get(plan.cityId) : null;
        const shown = winner && deal && city && dealValidAt(deal, winner.startsAt, city.timezone) ? planDeal(deal, plan.dealAge) : null;
        return {
          token: plan.shareToken,
          status: plan.status,
          mine: !!userId && plan.creatorId === userId,
          voters: votes.length,
          options,
          winnerId: winner?._id ?? null,
          deal: shown ? { minGroupSize: shown.minGroupSize, perk: shown.perk } : null,
        };
      }),
    );
  },
});

/**
 * "Festmachen": the planner closes the vote, the option in front wins (`leading`). Only the signed-in creator: the token
 * alone is shared with everyone who votes. Needs a vote, so there is a winner. It can't be reopened.
 */
export const lock = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const userId = await getAuthUserId(ctx);
    const plan = await ctx.db
      .query('plans')
      .withIndex('by_token', (q) => q.eq('shareToken', token))
      .unique();
    if (!plan || !userId || plan.creatorId !== userId) throw new ConvexError('unknown plan');
    if (plan.status === 'locked') return;
    const voted = await ctx.db
      .query('votes')
      .withIndex('by_plan_guest', (q) => q.eq('planId', plan._id))
      .first();
    if (!voted) throw new ConvexError('no votes');
    const votes = await ctx.db
      .query('votes')
      .withIndex('by_plan_guest', (q) => q.eq('planId', plan._id))
      .take(MAX_VOTERS);
    const events = await Promise.all(plan.eventIds.map((id) => ctx.db.get(id)));
    const winner = leading(
      events.flatMap((e) => (e ? [{ _id: e._id, startsAt: e.startsAt, cancelled: e.status !== 'published', votes: votes.filter((x) => x.eventId === e._id).length }] : [])),
    );
    if (!winner) throw new ConvexError('no votes');
    await ctx.db.patch(plan._id, { status: 'locked', winnerId: winner._id });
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
    // Privacy policy promise: audit entries and redemptions go after 3 years.
    const old = Date.now() - 3 * 365 * DAY;
    const logs = await ctx.db.query('auditLog').withIndex('by_creation_time', (q) => q.lt('_creationTime', old)).take(200);
    const redeemed = await ctx.db.query('redemptions').withIndex('by_creation_time', (q) => q.lt('_creationTime', old)).take(200);
    await Promise.all([...logs, ...redeemed].map((r) => ctx.db.delete(r._id)));
    // More left than one batch: continue right away instead of waiting a day.
    if (plans.length === 50 || logs.length === 200 || redeemed.length === 200) await ctx.scheduler.runAfter(0, internal.plans.cleanup, {});
  },
});
