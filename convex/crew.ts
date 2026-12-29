// Crew: people who said yes to each other (docs/tech/SOCIAL.md; the rule is `crewOf`). Voting on the same plan is not a
// yes: it only offers the other person (`ask`). A yes from both is an answered ask or the crew link (/c/<token>, as a
// QR code for the person next to you), both stored in crewLinks, or "Gerne wieder" from both after a round (roundMates).
// Also the crew's own things: "Ich bin heute unterwegs" (crewOut) and what the crew has fixed in the next days (`upcoming`).
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { optionalUser, requireUser } from './lib/access';
import { cached } from './lib/cache';
import { pushTo } from './lib/notify';
import { hit, tryHit } from './lib/rateLimit';
import { pushSend } from './lib/send';
import { ageOf, blocked, firstName, homeFrom, isAdult, mayAsk, tooYoung } from './lib/social';
import { isToken, newToken } from './lib/token';
import { CITY_TZ, DAY, HOUR, NIGHT_CUT_H, nightOf, wallClock } from './lib/time';
import { partRounds } from './rounds';
import { visitedBy } from './visits';

const PLANS = 30; // newest plans looked at, per direction
const SHARED_VOTES = 100; // vote rows read per plan (a row per option): 60 plans stay well inside one query's read limit
const CREW_MAX = 50;
// shortcut: crew nights use the launch city's timezone (people have no city); use the user's city once they have one
const TZ = CITY_TZ;
const AHEAD = 7 * DAY; // crew plans: the next week
const UPCOMING_MAX = 8;
const LINKS_MAX = 200; // people per person who came by the crew link
const PLANNED_MAX = 12; // people from shared plans offered at once
const ASKS_MAX = 20; // open asks to one person that are looked at
const ASKS_KEEP = 365 * DAY;
const SEEN_MAX = 500; // crew members a person was told about (`users.crewSeen`)

/** The signed-in user for anything the crew does: 14 or older by what they said (`MEET_MIN_AGE`), else 'too young'. */
async function requireCrew(ctx: QueryCtx) {
  const me = await requireUser(ctx);
  if (tooYoung(me, Date.now())) throw new ConvexError('too young');
  return me;
}

function linksOf(ctx: QueryCtx, userId: Id<'users'>) {
  return ctx.db
    .query('crewLinks')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(LINKS_MAX);
}

function votesOf(ctx: QueryCtx, planId: Id<'plans'>) {
  return ctx.db
    .query('votes')
    .withIndex('by_plan_guest', (q) => q.eq('planId', planId))
    .take(SHARED_VOTES);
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

/**
 * The user's crew: people who said yes to each other (owner, 2026-12-25: voting on the same plan is not a yes, see
 * `ask`). People who removed them (or were removed) left out. Names may be empty for accounts without one.
 * Nobody who says they are under 14 has a crew or is in one, and a banned account is in nobody's: every crew feature
 * (signals, nights out, crew plans, crew rounds, crew pushes) reads the crew here.
 */
export async function crewOf(ctx: QueryCtx, me: Doc<'users'>, now = Date.now()) {
  if (tooYoung(me, now)) return [];
  const [mates, links] = await Promise.all([matesOf(ctx, me._id), linksOf(ctx, me._id)]);
  // A yes from both, whichever way: the crew link, an answered ask (`crewLinks`), "Gerne wieder?" after a round.
  const ids = new Set<Id<'users'>>([...links.map((link) => link.mateId), ...mates]);
  ids.delete(me._id);
  const users = await Promise.all([...ids].slice(0, CREW_MAX * 2).map((id) => ctx.db.get(id)));
  return users
    .filter((u) => u !== null)
    .filter((u) => !blocked(me, u) && !u.bannedAt && !tooYoung(u, now))
    .slice(0, CREW_MAX);
}

/** Crew members `me` was not told about yet (`crew.seen`). Crew comes by itself, so this is how a person hears of it. */
const freshIn = (me: Doc<'users'>, crew: Doc<'users'>[]) => crew.filter((u) => !me.crewSeen?.includes(u._id));

/** Crew screen and the strip in the Pläne tab. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const me = await optionalUser(ctx);
    if (!me) return null;
    const crew = await crewOf(ctx, me);
    const fresh = new Set<string>(freshIn(me, crew).map((u) => u._id));
    return {
      visible: me.crewVisible ?? true,
      // Says they are under 14: no crew (docs/tech/AGE.md rule 11). The crew page says so.
      young: tooYoung(me, Date.now()),
      // `fresh`: new since the person last looked at their crew; those lead the list.
      members: crew
        .map((u) => ({ _id: u._id, name: firstName(u.name), fresh: fresh.has(u._id) }))
        .filter((u) => u.name)
        .sort((a, b) => Number(b.fresh) - Number(a.fresh) || a.name.localeCompare(b.name)),
    };
  },
});

/**
 * The person looked at their crew: everyone in it now counts as known. Crew membership is computed, so this list is
 * the only thing that makes "new in your crew" show once per person and never again.
 */
export const seen = mutation({
  args: {},
  handler: async (ctx) => {
    const me = await requireUser(ctx);
    const fresh = freshIn(me, await crewOf(ctx, me));
    if (fresh.length) await ctx.db.patch(me._id, { crewSeen: [...(me.crewSeen ?? []), ...fresh.map((u) => u._id)].slice(-SEEN_MAX) });
    return null;
  },
});

/** Takes someone out of the crew for good, in both directions: no signals, no rounds, no crew pushes between the two. */
export const remove = mutation({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    const me = await requireUser(ctx, true);
    const removed = me.crewRemoved ?? [];
    if (userId === me._id || removed.includes(userId)) return;
    if (removed.length >= 500) throw new ConvexError('too many');
    await ctx.db.patch(me._id, { crewRemoved: [...removed, userId] });
    // And out of each other's rounds: hidden from each other inside one, neither could act on the other.
    await partRounds(ctx, me, userId);
    // A crew link between the two goes with it (the privacy text says so); `crewRemoved` alone already hides them.
    const pair = (a: Id<'users'>, b: Id<'users'>) =>
      ctx.db
        .query('crewLinks')
        .withIndex('by_user', (q) => q.eq('userId', a).eq('mateId', b))
        .unique();
    const links = await Promise.all([pair(me._id, userId), pair(userId, me._id)]);
    await Promise.all(links.map((l) => l && ctx.db.delete(l._id)));
  },
});

// --- The crew link (2026-11-30) ---

const byCrewToken = (ctx: QueryCtx, token: string) =>
  isToken(token)
    ? ctx.db
        .query('users')
        .withIndex('by_crew_token', (q) => q.eq('crewToken', token))
        .unique()
    : null;

/** My crew link's token, made on first use. The link is /c/<token>; the crew screen shows it as a QR code too. */
export const inviteLink = mutation({
  args: {},
  handler: async (ctx) => {
    const me = await requireCrew(ctx);
    if (me.crewToken) return me.crewToken;
    const crewToken = newToken();
    await ctx.db.patch(me._id, { crewToken });
    return crewToken;
  },
});

/**
 * The landing page of a crew link: whose it is (first name only) and where the viewer stands. Null when the link is
 * unknown, or its owner and the viewer removed each other: it then doesn't exist for them.
 */
export const invite = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const [owner, me] = await Promise.all([byCrewToken(ctx, token), optionalUser(ctx)]);
    const name = firstName(owner?.name);
    if (!owner || !name || owner.bannedAt || tooYoung(owner, Date.now()) || (me && blocked(me, owner))) return null;
    if (!me) return { name, state: 'open' as const };
    if (me._id === owner._id) return { name, state: 'mine' as const };
    // The page says it; builds that don't know the word offer "Bin dabei", which `acceptInvite` refuses.
    if (tooYoung(me, Date.now())) return { name, state: 'young' as const };
    return { name, state: (await crewOf(ctx, me)).some((u) => u._id === owner._id) ? ('crew' as const) : ('open' as const) };
  },
});

/** "Bin dabei" on a crew link: the two are crew from now on, and the link's owner hears it once. */
export const acceptInvite = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const me = await requireCrew(ctx);
    const owner = await byCrewToken(ctx, token);
    // The same answer for a removed pair as for no link at all.
    if (!owner || owner._id === me._id || owner.bannedAt || tooYoung(owner, Date.now()) || blocked(me, owner)) throw new ConvexError('unknown link');
    await hit(ctx, `crewLink:${me._id}`, 20, DAY);
    if (await connect(ctx, me._id, owner._id)) await pushTo(ctx, [owner._id], 'crew.joined', { name: firstName(me.name) }, '/crew');
    return null;
  },
});

/** Both said yes: crew from now on. False when they were linked already. An ask between the two is answered with it. */
async function connect(ctx: MutationCtx, a: Id<'users'>, b: Id<'users'>) {
  const asks = await Promise.all([askOf(ctx, a, b), askOf(ctx, b, a)]);
  await Promise.all(asks.map((row) => row && ctx.db.delete(row._id)));
  const [mine, theirs] = await Promise.all([linksOf(ctx, a), linksOf(ctx, b)]);
  if (mine.some((l) => l.mateId === b)) return false;
  if (mine.length >= LINKS_MAX || theirs.length >= LINKS_MAX) throw new ConvexError('too many');
  await ctx.db.insert('crewLinks', { userId: a, mateId: b });
  await ctx.db.insert('crewLinks', { userId: b, mateId: a });
  return true;
}

// --- Asking someone from a shared plan (owner, 2026-12-25; docs/tech/SOCIAL.md "Crew") ---

const askOf = (ctx: QueryCtx, from: Id<'users'>, to: Id<'users'>) =>
  ctx.db
    .query('crewAsks')
    .withIndex('by_user', (q) => q.eq('userId', from).eq('mateId', to))
    .unique();

/** The accounts I share a plan with, each with the newest one: who made a plan I voted on, and everyone else who voted. */
async function sharedPlans(ctx: QueryCtx, me: Doc<'users'>) {
  const [mine, myVotes] = await Promise.all([
    ctx.db
      .query('plans')
      .withIndex('by_creator', (q) => q.eq('creatorId', me._id))
      .order('desc')
      .take(PLANS),
    ctx.db
      .query('votes')
      .withIndex('by_user', (q) => q.eq('userId', me._id))
      .order('desc')
      .take(PLANS),
  ]);
  const joined = (await Promise.all(myVotes.map((vote) => ctx.db.get(vote.planId)))).filter((p) => p !== null);
  const plans = [...new Map([...mine, ...joined].map((p) => [p._id, p])).values()].sort((a, b) => b._creationTime - a._creationTime);
  const votes = await Promise.all(plans.map((plan) => votesOf(ctx, plan._id)));
  const with_ = new Map<Id<'users'>, Doc<'plans'>>();
  plans.forEach((plan, i) => {
    for (const id of [plan.creatorId, ...votes[i].map((vote) => vote.userId)]) if (id && id !== me._id && !with_.has(id)) with_.set(id, plan);
  });
  return with_;
}

/** What a plan is called in "Ihr habt zusammen über … abgestimmt": where it goes, else its first option. Null: gone. */
async function planTitle(ctx: QueryCtx, plan: Doc<'plans'> | null) {
  if (!plan) return null;
  const eventId = plan.winnerId ?? (plan.winnerPlaceId ? undefined : plan.eventIds[0]);
  if (eventId) return (await ctx.db.get(eventId))?.title ?? null;
  const placeId = plan.winnerPlaceId ?? plan.placeIds?.[0];
  return placeId ? ((await ctx.db.get(placeId))?.name ?? null) : null;
}

/** /crew "Mitgestimmt": people from shared plans who are not crew. `asked`: I asked; an answer of no looks the same. */
export const planned = query({
  args: {},
  handler: async (ctx) => {
    const me = await optionalUser(ctx);
    const now = Date.now();
    if (!me || tooYoung(me, now)) return [];
    const [shared, crew] = await Promise.all([sharedPlans(ctx, me), crewOf(ctx, me, now)]);
    const known = new Set<string>(crew.map((u) => u._id));
    const out: { userId: Id<'users'>; name: string; title: string | null; asked: boolean }[] = [];
    const people = [...shared].filter(([userId]) => !known.has(userId));
    let open = 0; // the ones I have not asked yet
    for (let at = 0; at < people.length && open < PLANNED_MAX; at += PLANNED_MAX) {
      const rows = await Promise.all(
        people.slice(at, at + PLANNED_MAX).map(async ([userId, plan]) => {
          const [mate, mine, theirs] = await Promise.all([ctx.db.get(userId), askOf(ctx, me._id, userId), askOf(ctx, userId, me._id)]);
          // Their ask to me shows as a request (`asks`), or I said no to it.
          if (!mate || !mayAsk(me, mate, now) || mine?.state === 'hidden' || (theirs && theirs.state !== 'hidden')) return null;
          return { userId, name: firstName(mate.name), title: await planTitle(ctx, plan), asked: !!mine };
        }),
      );
      for (const row of rows) {
        if (!row || open >= PLANNED_MAX) continue;
        out.push(row);
        if (!row.asked) open++;
      }
    }
    return out;
  },
});

/** Who asked me and waits, the oldest first: the request on /crew and the row in Pläne's "Braucht dich". */
export const asks = query({
  args: {},
  handler: async (ctx) => {
    const me = await optionalUser(ctx);
    const now = Date.now();
    if (!me || tooYoung(me, now)) return [];
    const rows = await ctx.db
      .query('crewAsks')
      .withIndex('by_mate', (q) => q.eq('mateId', me._id).eq('state', 'asked'))
      .take(ASKS_MAX);
    if (!rows.length) return [];
    const known = new Set<string>((await crewOf(ctx, me, now)).map((u) => u._id));
    const out = await Promise.all(
      rows.map(async (row) => {
        const from = await ctx.db.get(row.userId);
        return from && !known.has(from._id) && mayAsk(me, from, now) ? { _id: row._id, name: firstName(from.name), title: await planTitle(ctx, await ctx.db.get(row.planId)) } : null;
      }),
    );
    return out.filter((r) => r !== null);
  },
});

/**
 * "Fragen": asks someone from a shared plan into the crew. One ask per pair, so nobody is asked twice; they hear it by
 * push, at most one such push a day whoever asks. `crew`: they had asked me, so this was the second yes.
 */
export const ask = mutation({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }): Promise<{ crew: boolean }> => {
    const me = await requireCrew(ctx);
    const mate = await ctx.db.get(userId);
    const plan = (await sharedPlans(ctx, me)).get(userId);
    if (!mate || !plan || !mayAsk(me, mate, Date.now())) throw new ConvexError('not found');
    const [mine, theirs] = await Promise.all([askOf(ctx, me._id, userId), askOf(ctx, userId, me._id)]);
    if (mine && mine.state !== 'hidden') return { crew: false };
    await hit(ctx, `crewAsk:${me._id}`, 20, DAY);
    if (theirs && theirs.state !== 'hidden') {
      if (await connect(ctx, me._id, userId)) await pushTo(ctx, [userId], 'crew.yes', { name: firstName(me.name) }, '/crew');
      return { crew: true };
    }
    if ((await crewOf(ctx, me)).some((u) => u._id === userId)) return { crew: true };
    if (mine) await ctx.db.patch(mine._id, { state: 'asked', planId: plan._id });
    else await ctx.db.insert('crewAsks', { userId: me._id, mateId: userId, planId: plan._id, state: 'asked' });
    if (await tryHit(ctx, `crewAsked:${userId}`, 1, DAY)) {
      await pushTo(ctx, [userId], 'crew.ask', { name: firstName(me.name), title: (await planTitle(ctx, plan)) ?? undefined }, '/crew');
    }
    return { crew: false };
  },
});

/** The answer to someone's ask. No is never told: they go on seeing "Gefragt". `null` takes a no back (the toast's undo). */
export const answer = mutation({
  args: { askId: v.id('crewAsks'), yes: v.union(v.boolean(), v.null()) },
  handler: async (ctx, { askId, yes }) => {
    const me = await requireCrew(ctx);
    const row = await ctx.db.get(askId);
    if (!row || row.mateId !== me._id || row.state === 'hidden') throw new ConvexError('not found');
    if (!yes) {
      await ctx.db.patch(askId, { state: yes === null ? 'asked' : 'no' });
      return null;
    }
    const from = await ctx.db.get(row.userId);
    if (!from || !mayAsk(me, from, Date.now())) throw new ConvexError('not found');
    if (await connect(ctx, me._id, from._id)) await pushTo(ctx, [from._id], 'crew.yes', { name: firstName(me.name) }, '/crew');
    return null;
  },
});

/** The cross beside "Fragen": this person is not offered to me again. They hear nothing and can still ask me. */
export const hidePlanned = mutation({
  args: { userId: v.id('users'), hidden: v.boolean() },
  handler: async (ctx, { userId, hidden }) => {
    const me = await requireCrew(ctx);
    const mine = await askOf(ctx, me._id, userId);
    if (!hidden) {
      if (mine?.state === 'hidden') await ctx.db.delete(mine._id);
      return null;
    }
    if (mine) return null;
    const plan = (await sharedPlans(ctx, me)).get(userId);
    if (plan) await ctx.db.insert('crewAsks', { userId: me._id, mateId: userId, planId: plan._id, state: 'hidden' });
    return null;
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
    await pushTo(ctx, crew.map((u) => u._id), 'crew.plan', { name: firstName(me.name) }, `/v/${token}`);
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

/** When `userId` said "Bin daheim" on `day` (convex/home.ts). */
export function homeRow(ctx: QueryCtx, userId: Id<'users'>, day: string) {
  return ctx.db
    .query('crewHome')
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

/** `me`'s crew, my night out on `day` and each member's (same order as `members`): read once, shared within `out`. */
async function outsOf(ctx: QueryCtx, me: Doc<'users'>, day: string, now?: number) {
  const [members, mine] = await Promise.all([crewOf(ctx, me, now), outRow(ctx, me._id, day)]);
  return { members, mine, rows: await Promise.all(members.map((m) => outRow(ctx, m._id, day))) };
}
type Known = Awaited<ReturnType<typeof outsOf>>;

/**
 * Who of `me`'s crew is out on `day`, by name. Only crew members who left `crewVisible` on. Someone who said "Bin
 * daheim" (`home`) stays only for the people who were out with them; for the rest they are simply no longer out.
 */
async function othersOut(ctx: QueryCtx, me: Doc<'users'>, day: string, now?: number, known?: Known) {
  const { members, mine, rows } = known ?? (await outsOf(ctx, me, day, now));
  const others = (
    await Promise.all(
      members
        .map((member, i) => [member, rows[i]] as const)
        .filter(([m]) => firstName(m.name) && m.crewVisible !== false)
        .map(async ([member, row]) => {
          if (!row) return null;
          const iJoined = row.joined.includes(me._id);
          const home = await homeRow(ctx, member._id, day);
          if (home && !iJoined && !mine?.joined.includes(member._id)) return null;
          const [event, joined] = await Promise.all([
            eventLine(ctx, row.eventId),
            namesOf(ctx, row.joined.filter((id) => id !== me._id && !me.crewRemoved?.includes(id)), me),
          ]);
          return { userId: member._id, name: firstName(member.name), event, joined, iJoined, home: home?.at ?? null };
        }),
    )
  ).filter((o) => o !== null);
  return others.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The crew `me` is out with on `day`: who said "Bin dabei" to my night out, and whose night out I said it to. Only
 * people still in my crew. "Bin daheim" goes to them (convex/home.ts).
 */
export async function crewWith(ctx: QueryCtx, me: Doc<'users'>, day: string, now?: number, known?: Known) {
  const { members, mine, rows } = known ?? (await outsOf(ctx, me, day, now));
  const theirs = members.map((m, i) => (rows[i]?.joined.includes(me._id) ? m._id : null));
  const crew = new Set<string>(members.map((m) => m._id));
  return [...new Set([...(mine?.joined ?? []).filter((id) => crew.has(id)), ...theirs.filter((id) => id !== null)])];
}

/** Whether "Bin daheim" leads tonight: from the event's `homeFrom` when there is one, else from 23:00. */
function homeLeads(now: number, event: { startsAt: number; endsAt?: number } | null) {
  if (event) return now >= homeFrom(event);
  const h = wallClock(now, TZ).h;
  return h >= 23 || h < NIGHT_CUT_H;
}

/**
 * Pläne's crew group: whether I said I'm out tonight (and who joined), and who of my crew is out tonight. Only crew
 * members who left `crewVisible` on. Null for guests.
 */
export const out = query({
  args: { now: v.optional(v.number()) }, // the client's clock; older builds send none
  handler: async (ctx, { now }) => {
    const me = await optionalUser(ctx);
    if (!me || tooYoung(me, now ?? Date.now())) return null;
    const day = tonight(now);
    // The crew and every night out read once, for all three below.
    const [known, home] = await Promise.all([outsOf(ctx, me, day, now), homeRow(ctx, me._id, day)]);
    const { members: crew, mine } = known;
    const [others, withIds] = await Promise.all([othersOut(ctx, me, day, now, known), crewWith(ctx, me, day, now, known)]);
    // The evening that decides when "Bin daheim" leads: mine, else the first one I joined.
    const eventId = mine?.eventId ?? others.find((o) => o.iJoined && o.event)?.event?._id;
    const event = eventId ? await ctx.db.get(eventId) : null;
    return {
      mine: mine ? { event: await eventLine(ctx, mine.eventId), joined: await namesOf(ctx, mine.joined.filter((id) => !me.crewRemoved?.includes(id)), me) } : null,
      others,
      // "Bin daheim" (2026-12-01): when I said it tonight, who I'm out with, and whether it leads now.
      home: home?.at ?? null,
      with: await namesOf(ctx, withIds, me),
      homeLeads: homeLeads(now ?? Date.now(), event),
      // New in my crew since I last looked at it (`crew.seen`): Pläne says so once, and leads to the crew page.
      fresh: freshIn(me, crew).map((u) => firstName(u.name)).filter(Boolean),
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
    const me = await requireCrew(ctx);
    const day = tonight();
    const row = await outRow(ctx, me._id, day);
    // Nothing changed: no write, no widget push.
    if (on ? row?.eventId === eventId && !!row : !row) return null;
    const event = eventId ? await eventLine(ctx, eventId) : null;
    if (eventId && !event) throw new ConvexError('unknown event');
    // Each change wakes every crew member's phone (`pushWidget`): a tap every two minutes is plenty.
    await hit(ctx, `crewSet:${me._id}`, 30, HOUR);
    const crew = await crewOf(ctx, me);
    // Every change, also off and a new place: the crew's widgets show it at once.
    if (crew.length) await ctx.scheduler.runAfter(0, internal.crew.pushWidget, { userIds: crew.map((u) => u._id) });
    if (!on) {
      await ctx.db.delete(row!._id);
      return null;
    }
    if (row) {
      await ctx.db.patch(row._id, { eventId: event?._id });
      return null;
    }
    await ctx.db.insert('crewOut', { userId: me._id, day, eventId: event?._id, joined: [] });
    // On and off again must not be a way to push the crew all evening.
    if (await tryHit(ctx, `crewOut:${me._id}:${day}`, 1, DAY)) {
      await pushTo(ctx, crew.map((u) => u._id), 'crew.out', { name: firstName(me.name), event: event?.title }, '/plans');
    }
    return null;
  },
});

/** "Bin dabei" to a crew member who is out tonight, or taking it back. Saying yes tells them by push. */
export const joinOut = mutation({
  args: { userId: v.id('users'), on: v.boolean() },
  handler: async (ctx, { userId, on }) => {
    const me = await requireCrew(ctx);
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
    if (await tryHit(ctx, `crewJoin:${me._id}:${row._id}`, 1, DAY)) await pushTo(ctx, [userId], 'crew.coming', { name: firstName(me.name) }, '/plans');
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
    // Rounds keep the two age pools apart (docs/tech/AGE.md), here too; without an age there are none to show.
    const age = ageOf(me, Date.now()); // the server's clock: a caller's `now` must not pick the pool
    const inPool = (r: Doc<'rounds'>) => age !== undefined && r.adult === isAdult(age);
    const get = cached(ctx); // members share plans, rounds and events: each is read once
    // shortcut: reads every visible member's newest votes, plans and rounds on each run; fine for crews of ~50.
    const members = (await crewOf(ctx, me, now)).filter((m) => firstName(m.name) && m.crewVisible !== false);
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
          ...hosted.filter(inPool).map((r) => r.eventId),
          ...rounds.flatMap((r) => (r && inPool(r) ? [r.eventId] : [])),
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
        return { eventId: event._id, title: event.title, startsAt: event.startsAt, placeName: place?.status === 'published' ? place.name : null, names: [...names].sort(), categories: event.categories };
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
    const me = await requireCrew(ctx);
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
    await pushTo(ctx, [mateId], 'crew.mutual', { name: firstName(me.name) }, '/crew');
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

/** Daily (convex/crons.ts): unanswered and "no" mates go after 14 days (a "yes" stays: it is the crew link); nights out and "Bin daheim" after two days; asks after a year. */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    // By answer, so the yes rows that stay never block the queue.
    const cut = Date.now() - 14 * DAY;
    const old = [
      ...(await ctx.db.query('roundMates').withIndex('by_wanted', (q) => q.eq('wanted', undefined).lt('_creationTime', cut)).take(250)),
      ...(await ctx.db.query('roundMates').withIndex('by_wanted', (q) => q.eq('wanted', false).lt('_creationTime', cut)).take(250)),
    ];
    const gone = nightOf(Date.now() - 2 * DAY, TZ);
    const outs = await ctx.db
      .query('crewOut')
      .withIndex('by_day', (q) => q.lt('day', gone))
      .take(500);
    const homes = await ctx.db
      .query('crewHome')
      .withIndex('by_day', (q) => q.lt('day', gone))
      .take(500);
    const asks = await ctx.db
      .query('crewAsks')
      .withIndex('by_creation_time', (q) => q.lt('_creationTime', Date.now() - ASKS_KEEP))
      .take(500);
    await Promise.all([...old, ...outs, ...homes, ...asks].map((r) => ctx.db.delete(r._id)));
    if (old.length >= 250 || asks.length === 500 || outs.length === 500 || homes.length === 500) await ctx.scheduler.runAfter(0, internal.crew.cleanup, {});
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
  const homes = await ctx.db
    .query('crewHome')
    .withIndex('by_user_day', (q) => q.eq('userId', userId))
    .take(100);
  const asked = await ctx.db
    .query('crewAsks')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(1000);
  const askedMe = await ctx.db
    .query('crewAsks')
    .withIndex('by_mate', (q) => q.eq('mateId', userId))
    .take(1000);
  // Crew links: mine, and each one's row back to me.
  const links = await linksOf(ctx, userId);
  const back = await Promise.all(
    links.map((l) =>
      ctx.db
        .query('crewLinks')
        .withIndex('by_user', (q) => q.eq('userId', l.mateId).eq('mateId', userId))
        .unique(),
    ),
  );
  await Promise.all([...mine, ...theirs, ...outs, ...homes, ...asked, ...askedMe, ...links, ...back.filter((r) => r !== null)].map((r) => ctx.db.delete(r._id)));
}

// --- The Crew widget (2026-11-30, docs/design/SYSTEM_INTEGRATION.md "Home-screen widgets") ---
// A widget can't fetch, and the app is closed: the server sends who is out tonight as a silent push, and the app's push
// task writes the widget from it (src/widgets/index.ios.ts; on Android the app's one push task, src/live/heimweg.android.ts). The widget shows it for 30 minutes (owner: never more than
// 30 minutes behind), so while anyone is out the push repeats every 15 (`widgetBeat`).
const WIDGET_NAMES = 6; // the widget shows four faces and three lines; APNs takes 4 KB
const BEAT_ROWS = 500;
// One crew read is a person's links, mates and at most 100 users, several hundred docs at worst: a few people per query
// (and a page of nights out per query) stay inside one transaction.
const CHUNK = 5;
const BEAT_PAGE = 10;

/** Per person: their phones and who of their crew is out tonight. Builds without a handler for it ignore the push. */
export const widgetStates = internalQuery({
  args: { userIds: v.array(v.id('users')), now: v.number() },
  handler: async (ctx, { userIds, now }) => {
    const day = tonight(now);
    const states = await Promise.all(
      userIds.map(async (userId) => {
        const tokens = (
          await ctx.db
            .query('pushTokens')
            .withIndex('by_user', (q) => q.eq('userId', userId))
            .take(20)
        ).filter((t) => t.platform === 'ios' || t.platform === 'android');
        const me = tokens.length ? await ctx.db.get(userId) : null;
        if (!me) return null;
        // Someone home is no longer out, also for the people who were with them.
        const out = (await othersOut(ctx, me, day, now)).filter((o) => o.home === null).slice(0, WIDGET_NAMES).map((o) => ({ name: o.name, title: o.event?.title, startsAt: o.event?.startsAt }));
        return { tokens: tokens.map((t) => t.token), out };
      }),
    );
    return states.filter((s) => s !== null);
  },
});

/** The crew of everyone who is out tonight, one page of nights out per call: the people whose widget says so. */
export const widgetTargets = internalQuery({
  args: { now: v.number(), cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, { now, cursor }) => {
    // shortcut: reads each person's crew (their links, mates and up to 100 users) on every beat; keep a crew table once
    // hundreds are out on one night.
    const page = await ctx.db
      .query('crewOut')
      .withIndex('by_day', (q) => q.eq('day', tonight(now)))
      .paginate({ numItems: BEAT_PAGE, cursor: cursor ?? null });
    const ids = new Set<Id<'users'>>();
    await Promise.all(
      page.page.map(async (row) => {
        const user = await ctx.db.get(row.userId);
        for (const mate of user ? await crewOf(ctx, user, now) : []) ids.add(mate._id);
      }),
    );
    return { ids: [...ids], cursor: page.continueCursor, done: page.isDone };
  },
});

/** Never throws. Silent: no alert, the app is woken to write the widget. iOS delivers these when it sees fit. */
export const pushWidget = internalAction({
  args: { userIds: v.array(v.id('users')) },
  handler: async (ctx, { userIds }): Promise<void> => {
    const now = Date.now();
    for (let i = 0; i < userIds.length; i += CHUNK) {
      // A chunk that fails leaves the others' widgets current.
      try {
        const states = await ctx.runQuery(internal.crew.widgetStates, { userIds: userIds.slice(i, i + CHUNK), now });
        const dead = await pushSend(ctx, states.flatMap((s) => s.tokens.map((to) => ({ to, data: { type: 'crew', out: JSON.stringify(s.out) }, _contentAvailable: true, priority: 'high' }))));
        if (dead.length) await ctx.runMutation(internal.notify.dropTokens, { tokens: dead });
      } catch (e) {
        console.error('crew.pushWidget failed', e);
      }
    }
  },
});

/** Every 15 minutes (convex/crons.ts): the same push again, so a widget that shows someone out keeps showing it. */
export const widgetBeat = internalAction({
  args: {},
  handler: async (ctx): Promise<void> => {
    const now = Date.now();
    const ids = new Set<Id<'users'>>();
    let cursor: string | null = null;
    for (let read = 0; read < BEAT_ROWS; read += BEAT_PAGE) {
      const page: { ids: Id<'users'>[]; cursor: string; done: boolean } = await ctx.runQuery(internal.crew.widgetTargets, { now, cursor });
      for (const id of page.ids) ids.add(id);
      if (page.done) break;
      cursor = page.cursor;
    }
    if (ids.size) await ctx.runAction(internal.crew.pushWidget, { userIds: [...ids] });
  },
});
