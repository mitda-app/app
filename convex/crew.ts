// Crew: the people you plan with (docs/tech/SOCIAL.md). Nobody adds anybody: whoever voted on your vote links with an
// account, and whoever's links you voted on, is your crew. Plans are deleted after 90 days, so a crew you stop
// planning with fades by itself. Nothing but the "removed" list is stored.
import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import { requireUser } from './lib/access';
import { pushTo } from './lib/notify';
import { MAX_VOTERS } from './lib/plan';
import { firstName } from './lib/social';

const PLANS = 30; // newest plans looked at, per direction
const CREW_MAX = 50;

function votesOf(ctx: QueryCtx, planId: Id<'plans'>) {
  return ctx.db
    .query('votes')
    .withIndex('by_plan_guest', (q) => q.eq('planId', planId))
    .take(MAX_VOTERS);
}

/** The user's crew, people who removed them (or were removed) left out. Names may be empty for accounts without one. */
export async function crewOf(ctx: QueryCtx, me: Doc<'users'>) {
  const mine = await ctx.db
    .query('plans')
    .withIndex('by_creator', (q) => q.eq('creatorId', me._id))
    .order('desc')
    .take(PLANS);
  const myVotes = await ctx.db
    .query('votes')
    .withIndex('by_user', (q) => q.eq('userId', me._id))
    .order('desc')
    .take(PLANS);
  const joined = (await Promise.all(myVotes.map((vote) => ctx.db.get(vote.planId)))).filter((p) => p !== null);
  const plans = [...new Map([...mine, ...joined].map((p) => [p._id, p])).values()];

  const ids = new Set<Id<'users'>>();
  for (const plan of plans) {
    if (plan.creatorId) ids.add(plan.creatorId);
    for (const vote of await votesOf(ctx, plan._id)) if (vote.userId) ids.add(vote.userId);
  }
  ids.delete(me._id);
  const users = await Promise.all([...ids].slice(0, CREW_MAX * 2).map((id) => ctx.db.get(id)));
  return users
    .filter((u) => u !== null)
    .filter((u) => !me.crewRemoved?.includes(u._id) && !u.crewRemoved?.includes(me._id))
    .slice(0, CREW_MAX);
}

/** Crew screen and the strip in the Pläne tab. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    const me = userId ? await ctx.db.get(userId) : null;
    if (!me) return null;
    const crew = await crewOf(ctx, me);
    return {
      visible: me.crewVisible ?? true,
      members: crew
        .map((u) => ({ _id: u._id, name: firstName(u.name) }))
        .filter((u) => u.name)
        .sort((a, b) => a.name.localeCompare(b.name)),
    };
  },
});

/** Takes someone out of the crew for good, in both directions: no signals, no rounds, no crew pushes between the two. */
export const remove = mutation({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    const me = await requireUser(ctx);
    const removed = me.crewRemoved ?? [];
    if (userId === me._id || removed.includes(userId)) return;
    if (removed.length >= 500) throw new ConvexError('too many');
    await ctx.db.patch(me._id, { crewRemoved: [...removed, userId] });
  },
});

/**
 * Friend signals for cards and detail pages: which crew members have an event or place "auf dem Schirm" (saved it to a
 * list, or voted for the event in any plan). Only members who left `crewVisible` on. Friend-scoped, so no threshold
 * (PRODUCT.md §4). One query for the whole feed; the client looks ids up.
 */
export const signals = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    const me = userId ? await ctx.db.get(userId) : null;
    const events: Record<string, string[]> = {};
    const places: Record<string, string[]> = {};
    if (!me) return { events, places };
    const add = (map: Record<string, string[]>, id: string, name: string) => {
      if (!(map[id] ??= []).includes(name)) map[id].push(name);
    };
    // shortcut: reads every visible crew member's lists and newest votes on each run; store a per-item index once crews pass ~50
    for (const member of await crewOf(ctx, me)) {
      const name = firstName(member.name);
      if (!name || member.crewVisible === false) continue;
      const lists = await ctx.db
        .query('lists')
        .withIndex('by_owner', (q) => q.eq('ownerId', member._id))
        .take(20);
      for (const item of lists.flatMap((l) => l.items)) add(item.kind === 'event' ? events : places, item.id, name);
      const votes = await ctx.db
        .query('votes')
        .withIndex('by_user', (q) => q.eq('userId', member._id))
        .order('desc')
        .take(PLANS);
      for (const vote of votes) add(events, vote.eventId, name);
    }
    return { events, places };
  },
});

/** "Crew Bescheid sagen" in the share sheet: one push per plan to the planner's crew, with the vote link. */
export const notifyPlan = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const me = await requireUser(ctx);
    const plan = await ctx.db
      .query('plans')
      .withIndex('by_token', (q) => q.eq('shareToken', token))
      .unique();
    if (!plan || plan.creatorId !== me._id) throw new ConvexError('unknown plan');
    if (plan.crewNotifiedAt) return 0;
    const crew = await crewOf(ctx, me);
    await ctx.db.patch(plan._id, { crewNotifiedAt: Date.now() });
    await pushTo(ctx, crew.map((u) => u._id), `${firstName(me.name) || 'Deine Crew'} plant was`, 'Stimm ab, wo’s hingeht.', `/v/${token}`);
    return crew.length;
  },
});
