// Crew: the people you plan with (docs/tech/SOCIAL.md). Nobody adds anybody: whoever voted on your vote links with an
// account, and whoever's links you voted on, is your crew. Plans are deleted after 90 days, so a crew you stop
// planning with fades by itself. Nothing but the "removed" list is stored.
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import { authUserId, requireUser } from './lib/access';
import { pushTo } from './lib/notify';
import { MAX_VOTE_ROWS } from './lib/plan';
import { hit } from './lib/rateLimit';
import { firstName } from './lib/social';
import { visitedBy } from './visits';

const PLANS = 30; // newest plans looked at, per direction
const CREW_MAX = 50;

function votesOf(ctx: QueryCtx, planId: Id<'plans'>) {
  return ctx.db
    .query('votes')
    .withIndex('by_plan_guest', (q) => q.eq('planId', planId))
    .take(MAX_VOTE_ROWS);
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
    const userId = await authUserId(ctx);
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
    const userId = await authUserId(ctx);
    const me = userId ? await ctx.db.get(userId) : null;
    const events: Record<string, string[]> = {};
    const places: Record<string, string[]> = {};
    // Who said "War super" (`loved`) or "War okay" (`been`) the morning after, by item id like the two above.
    const loved = { events: {} as Record<string, string[]>, places: {} as Record<string, string[]> };
    const been = { events: {} as Record<string, string[]>, places: {} as Record<string, string[]> };
    if (!me) return { events, places, loved, been };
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
      // A row without an option is "can't come" (convex/plans.ts).
      for (const vote of votes) if (vote.eventId) add(events, vote.eventId, name);
      // A place as an option (docs/tech/SHARING.md "Places in a plan").
      for (const vote of votes) if (vote.placeId) add(places, vote.placeId, name);
      // "Wie war's?" (docs/tech/VISITS.md): where they have been. On the place, and on later dates of the same series.
      for (const visit of await visitedBy(ctx, member._id)) {
        const to = visit.loved ? loved : been;
        if (visit.placeId) add(to.places, visit.placeId, name);
        for (const id of visit.later) add(to.events, id, name);
      }
    }
    return { events, places, loved, been };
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
    // Plans are cheap to make, so the push is limited per sender: a real evening needs one or two.
    await hit(ctx, `crewPush:${me._id}`, 5, 24 * 60 * 60 * 1000);
    const crew = await crewOf(ctx, me);
    await ctx.db.patch(plan._id, { crewNotifiedAt: Date.now() });
    await pushTo(ctx, crew.map((u) => u._id), `${firstName(me.name) || 'Deine Crew'} plant was`, 'Stimm ab, wo’s hingeht.', `/v/${token}`);
    return crew.length;
  },
});
