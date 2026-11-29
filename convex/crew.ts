// Crew: the people you plan with (docs/tech/SOCIAL.md). Nobody adds anybody: whoever voted on your vote links with an
// account, and whoever's links you voted on, is your crew. Plans are deleted after 90 days, so a crew you stop
// planning with fades by itself. Nothing but the "removed" list is stored. Since 2026-11-29 also: two people who were
// in a round together and both said "Gerne wieder" (roundMates), and the crew's own things: "Ich bin heute unterwegs"
// (crewOut) and what the crew has fixed in the next days (`upcoming`).
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { optionalUser, requireUser } from './lib/access';
import { cached } from './lib/cache';
import { pushTo } from './lib/notify';
import { MAX_VOTE_ROWS } from './lib/plan';
import { hit, tryHit } from './lib/rateLimit';
import { blocked, firstName } from './lib/social';
import { CITY_TZ, DAY, nightOf } from './lib/time';
import { visitedBy } from './visits';

const PLANS = 30; // newest plans looked at, per direction
const CREW_MAX = 50;
// shortcut: crew nights use the launch city's timezone (people have no city); use the user's city once they have one
const TZ = CITY_TZ;
const AHEAD = 7 * DAY; // crew plans: the next week
const UPCOMING_MAX = 8;

function votesOf(ctx: QueryCtx, planId: Id<'plans'>) {
  return ctx.db
    .query('votes')
    .withIndex('by_plan_guest', (q) => q.eq('planId', planId))
    .take(MAX_VOTE_ROWS);
}

/** People this user and they both said "Gerne wieder" to, after a round together. */
async function matesOf(ctx: QueryCtx, userId: Id<'users'>) {
  const mine = await ctx.db
    .query('roundMates')
    .withIndex('by_pair', (q) => q.eq('userId', userId))
    .take(200);
  const wanted = [...new Set(mine.filter((m) => m.wanted).map((m) => m.mateId))];
  const back = await Promise.all(
    wanted.map(async (mateId) =>
      (
        await ctx.db
          .query('roundMates')
          .withIndex('by_pair', (q) => q.eq('userId', mateId).eq('mateId', userId))
          .take(20)
      ).some((m) => m.wanted),
    ),
  );
  return wanted.filter((_, i) => back[i]);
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
  const [votes, mates] = await Promise.all([Promise.all(plans.map((plan) => votesOf(ctx, plan._id))), matesOf(ctx, me._id)]);
  plans.forEach((plan, i) => {
    if (plan.creatorId) ids.add(plan.creatorId);
    for (const vote of votes[i]) if (vote.userId) ids.add(vote.userId);
  });
  // "Gerne wieder?" after a round (2026-11-29): both said yes = crew, with no plan between them.
  for (const id of mates) ids.add(id);
  ids.delete(me._id);
  const users = await Promise.all([...ids].slice(0, CREW_MAX * 2).map((id) => ctx.db.get(id)));
  return users
    .filter((u) => u !== null)
    .filter((u) => !blocked(me, u))
    .slice(0, CREW_MAX);
}

/** Crew screen and the strip in the Pläne tab. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const me = await optionalUser(ctx);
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
    const me = await optionalUser(ctx);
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
    const members = (await crewOf(ctx, me)).filter((m) => firstName(m.name) && m.crewVisible !== false);
    const reads = await Promise.all(
      members.map((member) =>
        Promise.all([
          ctx.db
            .query('lists')
            .withIndex('by_owner', (q) => q.eq('ownerId', member._id))
            .take(20),
          ctx.db
            .query('votes')
            .withIndex('by_user', (q) => q.eq('userId', member._id))
            .order('desc')
            .take(PLANS),
          visitedBy(ctx, member._id),
        ]),
      ),
    );
    members.forEach((member, i) => {
      const name = firstName(member.name);
      const [lists, votes, visits] = reads[i];
      for (const item of lists.flatMap((l) => l.items)) add(item.kind === 'event' ? events : places, item.id, name);
      // A row without an option is "can't come" (convex/plans.ts).
      for (const vote of votes) if (vote.eventId) add(events, vote.eventId, name);
      // A place as an option (docs/tech/SHARING.md "Places in a plan").
      for (const vote of votes) if (vote.placeId) add(places, vote.placeId, name);
      // "Wie war's?" (docs/tech/VISITS.md): where they have been. On the place, and on later dates of the same series.
      for (const visit of visits) {
        const to = visit.loved ? loved : been;
        if (visit.placeId) add(to.places, visit.placeId, name);
        for (const id of visit.later) add(to.events, id, name);
      }
    });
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
    await hit(ctx, `crewPush:${me._id}`, 5, DAY);
    const crew = await crewOf(ctx, me);
    await ctx.db.patch(plan._id, { crewNotifiedAt: Date.now() });
    await pushTo(ctx, crew.map((u) => u._id), `${firstName(me.name) || 'Deine Crew'} plant was`, 'Stimm ab, wo’s hingeht.', `/v/${token}`);
    return crew.length;
  },
});

// --- "Ich bin heute unterwegs" (2026-11-29) ---

/** Tonight's crewOut day. Queries pass the client's clock (cacheable); mutations and old builds use the server's. */
const tonight = (now = Date.now()) => nightOf(now, TZ);

function outRow(ctx: QueryCtx, userId: Id<'users'>, day: string) {
  return ctx.db
    .query('crewOut')
    .withIndex('by_user_day', (q) => q.eq('userId', userId).eq('day', day))
    .unique();
}

async function eventLine(ctx: QueryCtx, eventId: Id<'events'> | undefined) {
  const event = eventId ? await ctx.db.get(eventId) : null;
  if (!event || event.status !== 'published') return null;
  const place = event.placeId ? await ctx.db.get(event.placeId) : null;
  return { _id: event._id, title: event.title, startsAt: event.startsAt, placeName: place?.status === 'published' ? place.name : null };
}

/** First names, leaving out whoever removed `me` from their crew. */
const namesOf = async (ctx: QueryCtx, ids: Id<'users'>[], me: Doc<'users'>) =>
  (
    await Promise.all(
      ids.map(async (id) => {
        const u = await ctx.db.get(id);
        return u && !blocked(me, u) ? firstName(u.name) : '';
      }),
    )
  ).filter(Boolean);

/**
 * Pläne's crew group: whether I said I'm out tonight (and who joined), and who of my crew is out tonight. Only crew
 * members who left `crewVisible` on. Null for guests.
 */
export const out = query({
  args: { now: v.optional(v.number()) }, // the client's clock; older builds send none
  handler: async (ctx, { now }) => {
    const me = await optionalUser(ctx);
    if (!me) return null;
    const day = tonight(now);
    const mine = await outRow(ctx, me._id, day);
    const members = (await crewOf(ctx, me)).filter((m) => firstName(m.name) && m.crewVisible !== false);
    const others = (
      await Promise.all(
        members.map(async (member) => {
          const row = await outRow(ctx, member._id, day);
          if (!row) return null;
          const [event, joined] = await Promise.all([
            eventLine(ctx, row.eventId),
            namesOf(ctx, row.joined.filter((id) => id !== me._id && !me.crewRemoved?.includes(id)), me),
          ]);
          return { userId: member._id, name: firstName(member.name), event, joined, iJoined: row.joined.includes(me._id) };
        }),
      )
    ).filter((o) => o !== null);
    return {
      mine: mine ? { event: await eventLine(ctx, mine.eventId), joined: await namesOf(ctx, mine.joined.filter((id) => !me.crewRemoved?.includes(id)), me) } : null,
      others: others.sort((a, b) => a.name.localeCompare(b.name)),
    };
  },
});

/**
 * "Ich bin heute unterwegs" on or off, for tonight. Switching it on tells the crew by push, at most once a night.
 * `eventId`: where, if the person knows (one of their plans); changing it later tells nobody again.
 */
export const setOut = mutation({
  args: { on: v.boolean(), eventId: v.optional(v.id('events')) },
  handler: async (ctx, { on, eventId }) => {
    const me = await requireUser(ctx);
    const day = tonight();
    const row = await outRow(ctx, me._id, day);
    if (!on) {
      if (row) await ctx.db.delete(row._id);
      return null;
    }
    const event = eventId ? await eventLine(ctx, eventId) : null;
    if (eventId && !event) throw new ConvexError('unknown event');
    if (row) {
      await ctx.db.patch(row._id, { eventId: event?._id });
      return null;
    }
    await ctx.db.insert('crewOut', { userId: me._id, day, eventId: event?._id, joined: [] });
    // On and off again must not be a way to push the crew all evening.
    if (await tryHit(ctx, `crewOut:${me._id}:${day}`, 1, DAY)) {
      const crew = await crewOf(ctx, me);
      await pushTo(ctx, crew.map((u) => u._id), `${firstName(me.name) || 'Jemand aus deiner Crew'} ist heute unterwegs`, event ? `${event.title}. Kommst du mit?` : 'Kommst du mit?', '/plans');
    }
    return null;
  },
});

/** "Bin dabei" to a crew member who is out tonight, or taking it back. Saying yes tells them by push. */
export const joinOut = mutation({
  args: { userId: v.id('users'), on: v.boolean() },
  handler: async (ctx, { userId, on }) => {
    const me = await requireUser(ctx);
    const row = await outRow(ctx, userId, tonight());
    if (!row || !(await crewOf(ctx, me)).some((u) => u._id === userId)) throw new ConvexError('not out');
    const has = row.joined.includes(me._id);
    if (on === has) return null;
    if (!on) {
      await ctx.db.patch(row._id, { joined: row.joined.filter((id) => id !== me._id) });
      return null;
    }
    if (row.joined.length >= CREW_MAX) throw new ConvexError('full');
    await ctx.db.patch(row._id, { joined: [...row.joined, me._id] });
    // Once per person and night: taking it back and saying it again tells nobody twice.
    if (await tryHit(ctx, `crewJoin:${me._id}:${row._id}`, 1, DAY)) await pushTo(ctx, [userId], `${firstName(me.name) || 'Jemand'} ist dabei`, 'Aus deiner Crew kommt jemand mit.', '/plans');
    return null;
  },
});

/**
 * What the crew has fixed in the next week: plans fixed on an event they voted for or made, and rounds they host or
 * are in. One row per event, with who of the crew goes. Only members with `crewVisible` on.
 */
export const upcoming = query({
  args: { now: v.number() }, // the client's clock, by the hour
  handler: async (ctx, { now }) => {
    const me = await optionalUser(ctx);
    if (!me) return [];
    const get = cached(ctx); // members share plans, rounds and events: each is read once
    // shortcut: reads every visible member's newest votes, plans and rounds on each run; fine for crews of ~50.
    const members = (await crewOf(ctx, me)).filter((m) => firstName(m.name) && m.crewVisible !== false);
    const perMember = await Promise.all(
      members.map(async (member) => {
        const [made, votes, hosted, joined] = await Promise.all([
          ctx.db
            .query('plans')
            .withIndex('by_creator', (q) => q.eq('creatorId', member._id))
            .order('desc')
            .take(10),
          ctx.db
            .query('votes')
            .withIndex('by_user', (q) => q.eq('userId', member._id))
            .order('desc')
            .take(PLANS),
          ctx.db
            .query('rounds')
            .withIndex('by_host', (q) => q.eq('hostId', member._id))
            .take(20),
          ctx.db
            .query('roundMembers')
            .withIndex('by_user', (q) => q.eq('userId', member._id))
            .take(20),
        ]);
        const [voted, rounds] = await Promise.all([
          Promise.all(votes.map((vote) => get(vote.planId))),
          Promise.all(joined.map((m) => (m.status === 'accepted' ? get(m.roundId) : null))),
        ]);
        return [
          ...made.flatMap((p) => (p.status === 'locked' && p.winnerId ? [p.winnerId] : [])),
          // Voted for the winner: going there. A vote for something else (or "can't come") says nothing.
          ...voted.flatMap((p, i) => (p?.status === 'locked' && p.winnerId && votes[i].eventId === p.winnerId ? [p.winnerId] : [])),
          ...hosted.map((r) => r.eventId),
          ...rounds.flatMap((r) => (r ? [r.eventId] : [])),
        ];
      }),
    );
    const going = new Map<Id<'events'>, Set<string>>();
    members.forEach((member, i) => {
      for (const id of perMember[i]) (going.get(id) ?? going.set(id, new Set()).get(id)!).add(firstName(member.name));
    });
    const rows = await Promise.all(
      [...going].map(async ([id, names]) => {
        const event = await get(id);
        if (!event || event.status !== 'published' || event.startsAt < now || event.startsAt >= now + AHEAD) return null;
        const place = await get(event.placeId);
        return { eventId: event._id, title: event.title, startsAt: event.startsAt, placeName: place?.status === 'published' ? place.name : null, names: [...names].sort() };
      }),
    );
    return rows
      .filter((r) => r !== null)
      .sort((a, b) => a.startsAt - b.startsAt)
      .slice(0, UPCOMING_MAX);
  },
});

// --- "Gerne wieder?" after a round (2026-11-29) ---

/**
 * The morning-after answer about one person from last night's round. Both yes = crew, and both hear it once. A no,
 * or a yes without one back, is never shown to the other person.
 */
export const again = mutation({
  args: { mateId: v.id('users'), eventId: v.id('events'), yes: v.boolean() },
  handler: async (ctx, { mateId, eventId, yes }) => {
    const me = await requireUser(ctx);
    const rows = await ctx.db
      .query('roundMates')
      .withIndex('by_user_event', (q) => q.eq('userId', me._id).eq('eventId', eventId))
      .take(20);
    const row = rows.find((r) => r.mateId === mateId);
    if (!row) throw new ConvexError('not found');
    // Crew = a yes in each direction (any round), as in matesOf: one read per direction instead of all my mates, three times.
    const pair = (a: Id<'users'>, b: Id<'users'>) =>
      ctx.db
        .query('roundMates')
        .withIndex('by_pair', (q) => q.eq('userId', a).eq('mateId', b))
        .take(20);
    const [mine, theirs] = await Promise.all([pair(me._id, mateId), pair(mateId, me._id)]);
    const back = theirs.some((m) => m.wanted);
    // A yes is final (it may be a crew link already): no flipping that could push the other person again.
    if (row.wanted === true) return { crew: back };
    const before = back && mine.some((m) => m.wanted && m._id !== row._id);
    await ctx.db.patch(row._id, { wanted: yes });
    if (!yes || before || !back) return { crew: false };
    const mate = await ctx.db.get(mateId);
    if (!mate || blocked(me, mate)) return { crew: false };
    // The other one said yes first: they hear it now; this person sees it in the card.
    await pushTo(ctx, [mateId], `Du und ${firstName(me.name) || 'jemand'} seid jetzt Crew`, 'Ihr wolltet beide wieder zusammen los.', '/crew');
    return { crew: true };
  },
});

/** Written by the morning job (convex/visits.ts) for each pair in a round of that night. Safe to run again. */
export async function noteMates(ctx: MutationCtx, people: Id<'users'>[], eventId: Id<'events'>, day: string) {
  for (const userId of people) {
    const rows = await ctx.db
      .query('roundMates')
      .withIndex('by_user_event', (q) => q.eq('userId', userId).eq('eventId', eventId))
      .take(20);
    for (const mateId of people) if (mateId !== userId && !rows.some((r) => r.mateId === mateId)) await ctx.db.insert('roundMates', { userId, mateId, eventId, day });
  }
}

/** For the morning card: the people of a round night not answered yet, never anyone removed either way. */
export async function openMates(ctx: QueryCtx, userId: Id<'users'>, eventId: Id<'events'>, day: string) {
  const rows = await ctx.db
    .query('roundMates')
    .withIndex('by_user_event', (q) => q.eq('userId', userId).eq('eventId', eventId))
    .take(20);
  const me = await ctx.db.get(userId);
  const out: { _id: Id<'users'>; name: string }[] = [];
  for (const r of rows) {
    if (r.day !== day || r.wanted !== undefined) continue;
    const mate = await ctx.db.get(r.mateId);
    const name = firstName(mate?.name);
    if (mate && name && !blocked(me ?? { _id: userId }, mate)) out.push({ _id: mate._id, name });
  }
  return out;
}

/** Daily (convex/crons.ts): unanswered and "no" mates go after 14 days (a "yes" stays: it is the crew link); nights out after two days. */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    // By answer, so the yes rows that stay never block the queue.
    const cut = Date.now() - 14 * DAY;
    const old = [
      ...(await ctx.db.query('roundMates').withIndex('by_wanted', (q) => q.eq('wanted', undefined).lt('_creationTime', cut)).take(250)),
      ...(await ctx.db.query('roundMates').withIndex('by_wanted', (q) => q.eq('wanted', false).lt('_creationTime', cut)).take(250)),
    ];
    const outs = await ctx.db
      .query('crewOut')
      .withIndex('by_day', (q) => q.lt('day', nightOf(Date.now() - 2 * DAY, TZ)))
      .take(500);
    await Promise.all([...old, ...outs].map((r) => ctx.db.delete(r._id)));
    if (old.length >= 250 || outs.length === 500) await ctx.scheduler.runAfter(0, internal.crew.cleanup, {});
  },
});

/** Account deletion: the person's mates rows (both directions) and nights out go. */
export async function removeUserCrew(ctx: MutationCtx, userId: Id<'users'>) {
  const mine = await ctx.db
    .query('roundMates')
    .withIndex('by_pair', (q) => q.eq('userId', userId))
    .take(1000);
  const theirs = await ctx.db
    .query('roundMates')
    .withIndex('by_mate', (q) => q.eq('mateId', userId))
    .take(1000);
  const outs = await ctx.db
    .query('crewOut')
    .withIndex('by_user_day', (q) => q.eq('userId', userId))
    .take(100);
  await Promise.all([...mine, ...theirs, ...outs].map((r) => ctx.db.delete(r._id)));
}
