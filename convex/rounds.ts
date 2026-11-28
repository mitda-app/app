// "Offene Runde": a group at an event that takes people in (docs/tech/SOCIAL.md). Account, name and age are required.
// The two age pools (under 18 / 18+) never see each other's rounds; the rule is enforced here, the UI only mirrors it.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { audit, authUserId, requireUser } from './lib/access';
import { fitsAge } from './lib/age';
import { imageFor } from './lib/images';
import { pushTo } from './lib/notify';
import { hit } from './lib/rateLimit';
import { ageOf, checkRound, firstName, isAdult } from './lib/social';

const DAY = 86_400_000;
const HOUR = 3_600_000;
const PER_EVENT = 50; // shortcut: reads up to 50 rounds per event; paginate if one event ever has more

/** Taking someone out of your crew hides you from each other everywhere, rounds included. */
const blocked = (a: Doc<'users'>, b: Doc<'users'>) => !!a.crewRemoved?.includes(b._id) || !!b.crewRemoved?.includes(a._id);

function membersOf(ctx: QueryCtx, roundId: Id<'rounds'>) {
  return ctx.db
    .query('roundMembers')
    .withIndex('by_round', (q) => q.eq('roundId', roundId))
    .take(50);
}

async function removeRound(ctx: MutationCtx, roundId: Id<'rounds'>) {
  const members = await membersOf(ctx, roundId);
  await Promise.all(members.map((m) => ctx.db.delete(m._id)));
  await ctx.db.delete(roundId);
  return members;
}

/** The signed-in user ready for rounds: has a name and an age. Throws 'no name' / 'no age' so the client can ask. */
async function requireReady(ctx: QueryCtx) {
  const user = await requireUser(ctx);
  if (!firstName(user.name)) throw new ConvexError('no name');
  const age = ageOf(user, Date.now());
  if (age === undefined) throw new ConvexError('no age');
  return { user, age };
}

/**
 * Rounds at one event, for the event page. Guests and people without an age only learn whether there are any
 * (`hasRounds`), which is the reason to sign up or answer. Everyone else gets the rounds of their own age pool.
 */
export const forEvent = query({
  args: { eventId: v.string(), now: v.number() },
  handler: async (ctx, { eventId, now }) => {
    const id = ctx.db.normalizeId('events', eventId);
    const all = id
      ? await ctx.db
          .query('rounds')
          .withIndex('by_event', (q) => q.eq('eventId', id))
          .take(PER_EVENT)
      : [];
    const userId = await authUserId(ctx);
    const me = userId ? await ctx.db.get(userId) : null;
    const age = me ? ageOf(me, Date.now()) : undefined; // the server's clock: a caller's `now` must not pick the age pool
    const viewer = !me ? ('guest' as const) : age === undefined ? ('noAge' as const) : ('ready' as const);

    const rows = await Promise.all(
      all.map(async (round) => {
        const members = await membersOf(ctx, round._id);
        const accepted = members.filter((m) => m.status === 'accepted');
        return { round, members, accepted, spotsLeft: round.spots - accepted.length };
      }),
    );
    const hasRounds = rows.some((r) => r.spotsLeft > 0);
    if (!me || age === undefined) return { viewer, hasRounds, rounds: [] };

    const name = async (m: Doc<'roundMembers'>) => firstName((await ctx.db.get(m.userId))?.name);
    const rounds = await Promise.all(
      rows
        .filter((r) => r.round.adult === isAdult(age))
        .map(async ({ round, members, accepted, spotsLeft }) => {
          const host = await ctx.db.get(round.hostId);
          const mine = members.find((m) => m.userId === me._id);
          const my = round.hostId === me._id ? ('host' as const) : (mine?.status ?? null);
          if (!host || (!my && (spotsLeft <= 0 || blocked(me, host)))) return null;
          const inside = my === 'host' || my === 'accepted';
          const pending = my === 'host' ? members.filter((m) => m.status === 'pending') : [];
          return {
            _id: round._id,
            host: firstName(host.name),
            people: round.groupSize + accepted.length,
            spotsLeft,
            my,
            // Names of the others only once you are in; the host sees who is asking.
            members: inside ? await Promise.all(accepted.map(name)) : [],
            requests: await Promise.all(pending.map(async (m) => ({ _id: m._id, name: await name(m) }))),
          };
        }),
    );
    const order = { host: 0, accepted: 1, pending: 2 };
    return {
      viewer,
      hasRounds,
      rounds: rounds.filter((r) => r !== null).sort((a, b) => (a.my ? order[a.my] : 3) - (b.my ? order[b.my] : 3)),
    };
  },
});

/** "Runde aufmachen": one round per person per event. */
export const open = mutation({
  args: { eventId: v.id('events'), groupSize: v.number(), spots: v.number() },
  handler: async (ctx, { eventId, groupSize, spots }) => {
    const { user, age } = await requireReady(ctx);
    checkRound(groupSize, spots);
    const event = await ctx.db.get(eventId);
    if (!event || event.status !== 'published' || event.startsAt < Date.now() - 2 * HOUR) throw new ConvexError('unknown event');
    if (!fitsAge(event, age)) throw new ConvexError('age');
    const mine = await ctx.db
      .query('rounds')
      .withIndex('by_host', (q) => q.eq('hostId', user._id))
      .take(50);
    if (mine.some((r) => r.eventId === eventId)) throw new ConvexError('exists');
    await hit(ctx, `round:${user._id}`, 5, DAY);
    return ctx.db.insert('rounds', { eventId, hostId: user._id, adult: isAdult(age), groupSize, spots, startsAt: event.startsAt });
  },
});

/** "Mitkommen": asks the host. Same age pool only. */
export const join = mutation({
  args: { roundId: v.id('rounds') },
  handler: async (ctx, { roundId }) => {
    const { user, age } = await requireReady(ctx);
    const round = await ctx.db.get(roundId);
    const host = round && (await ctx.db.get(round.hostId));
    if (!round || !host || round.hostId === user._id) throw new ConvexError('unknown round');
    // Same answer as "unknown" for the other pool and for blocked people: a round outside your pool doesn't exist for you.
    if (round.adult !== isAdult(age) || blocked(user, host)) throw new ConvexError('unknown round');
    const members = await membersOf(ctx, roundId);
    if (members.some((m) => m.userId === user._id)) return;
    if (members.filter((m) => m.status === 'accepted').length >= round.spots) throw new ConvexError('full');
    await hit(ctx, `join:${user._id}`, 10, DAY);
    await ctx.db.insert('roundMembers', { roundId, userId: user._id, status: 'pending' });
    await pushTo(ctx, [host._id], `${firstName(user.name)} will mitkommen`, 'Sag kurz Ja oder Nein.', `/e/${round.eventId}`);
  },
});

/** The host says yes or no to a request. */
export const answer = mutation({
  args: { memberId: v.id('roundMembers'), accept: v.boolean() },
  handler: async (ctx, { memberId, accept }) => {
    const user = await requireUser(ctx);
    const member = await ctx.db.get(memberId);
    const round = member && (await ctx.db.get(member.roundId));
    if (!member || !round || round.hostId !== user._id || member.status !== 'pending') throw new ConvexError('unknown request');
    const url = `/e/${round.eventId}`;
    if (!accept) {
      await ctx.db.delete(memberId);
      await pushTo(ctx, [member.userId], 'Diesmal klappt’s leider nicht', 'Schau, wer sonst noch Leute sucht.', url);
      return;
    }
    const accepted = (await membersOf(ctx, round._id)).filter((m) => m.status === 'accepted');
    if (accepted.length >= round.spots) throw new ConvexError('full');
    await ctx.db.patch(memberId, { status: 'accepted' });
    await pushTo(ctx, [member.userId], `Du bist dabei bei ${firstName(user.name)}`, 'Treffpunkt und wer noch kommt: in der App.', url);
  },
});

/** A member leaves (or takes a request back); the host closes the round for everyone. */
export const leave = mutation({
  args: { roundId: v.id('rounds') },
  handler: async (ctx, { roundId }) => {
    const user = await requireUser(ctx);
    const round = await ctx.db.get(roundId);
    if (!round) return;
    if (round.hostId === user._id) {
      const members = await removeRound(ctx, roundId);
      const told = members.filter((m) => m.status === 'accepted').map((m) => m.userId);
      await pushTo(ctx, told, 'Die Runde fällt aus', `${firstName(user.name)} hat abgesagt. Schau, wer sonst noch Leute sucht.`, `/e/${round.eventId}`);
      return;
    }
    const mine = (await membersOf(ctx, roundId)).find((m) => m.userId === user._id);
    if (mine) await ctx.db.delete(mine._id);
  },
});

/** "Melden": lands in the admin log (action `round.report`). `userId` = the person it is about; unset = the host. */
export const report = mutation({
  args: { roundId: v.id('rounds'), userId: v.optional(v.id('users')) },
  handler: async (ctx, { roundId, userId }) => {
    const user = await requireUser(ctx);
    const round = await ctx.db.get(roundId);
    if (!round) throw new ConvexError('unknown round');
    await hit(ctx, `report:${user._id}`, 10, DAY);
    await audit(ctx, { user }, 'round.report', { target: roundId, detail: `about ${userId ?? round.hostId} at event ${round.eventId}` });
  },
});

/** "Pläne" tab: upcoming rounds I host or asked to join, with the event picture. `names` (host first) only once I am in, as in `forEvent`. */
export const mine = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    const userId = await authUserId(ctx);
    if (!userId) return [];
    // The same pool rule as `forEvent`: no age, no rounds; and never a round of the other pool.
    const me = await ctx.db.get(userId);
    const age = me ? ageOf(me, Date.now()) : undefined;
    if (age === undefined) return [];
    const hosted = await ctx.db
      .query('rounds')
      .withIndex('by_host', (q) => q.eq('hostId', userId))
      .take(50);
    const joined = await ctx.db
      .query('roundMembers')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .take(50);
    const rows = [
      ...hosted.map((round) => ({ round, my: 'host' as const })),
      ...(await Promise.all(joined.map(async (m) => ({ round: await ctx.db.get(m.roundId), my: m.status })))),
    ];
    const out = await Promise.all(
      rows.map(async ({ round, my }) => {
        if (!round || round.startsAt < now - 6 * HOUR || round.adult !== isAdult(age)) return null;
        const event = await ctx.db.get(round.eventId);
        if (!event) return null;
        const found = event.placeId ? await ctx.db.get(event.placeId) : null;
        const place = found?.status === 'published' ? found : null;
        const members = await membersOf(ctx, round._id);
        const accepted = members.filter((m) => m.status === 'accepted');
        const inside = my === 'pending' ? [] : [round.hostId, ...accepted.map((m) => m.userId)];
        const names = await Promise.all(inside.map(async (id) => firstName((await ctx.db.get(id))?.name)));
        return {
          _id: round._id,
          eventId: event._id,
          title: event.title,
          startsAt: event.startsAt,
          categories: event.categories,
          cancelled: event.status !== 'published',
          placeName: place?.name ?? null,
          ...(await imageFor(ctx, event, place)),
          my,
          names: names.filter(Boolean),
          people: round.groupSize + accepted.length,
          requests: my === 'host' ? members.filter((m) => m.status === 'pending').length : 0,
        };
      }),
    );
    return out.filter((r) => r !== null).sort((a, b) => a.startsAt - b.startsAt);
  },
});

/** Account deletion: the user's rounds and requests go with them. */
export async function removeUserRounds(ctx: MutationCtx, userId: Id<'users'>) {
  const hosted = await ctx.db
    .query('rounds')
    .withIndex('by_host', (q) => q.eq('hostId', userId))
    .take(200);
  for (const round of hosted) await removeRound(ctx, round._id);
  const joined = await ctx.db
    .query('roundMembers')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(200);
  await Promise.all(joined.map((m) => ctx.db.delete(m._id)));
}

/** Daily (convex/crons.ts): rounds are gone a day after their event (GDPR minimisation). */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query('rounds')
      .withIndex('by_start', (q) => q.lt('startsAt', Date.now() - DAY))
      .take(50);
    for (const round of old) await removeRound(ctx, round._id);
    if (old.length === 50) await ctx.scheduler.runAfter(0, internal.rounds.cleanup, {});
  },
});
