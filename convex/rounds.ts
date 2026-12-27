// "Offene Runde": a group at an event that takes people in (docs/tech/SOCIAL.md). Account, name and age are required.
// The two age pools (under 18 / 18+) never see each other's rounds; the rule is enforced here, the UI only mirrors it.
// Round v2 (2026-11-29): who we are (tags), where we meet (spot, time, sign), quick messages on the night (no chat),
// crew-only rounds, the live surface (Live Activity / ongoing notification), reports into the admin queue.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalAction, internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { crewOf } from './crew';
import { audit, authUserId, optionalUser, requireAdmin, requireUser } from './lib/access';
import { fitsAge } from './lib/age';
import { signals } from './lib/awareness';
import { cached } from './lib/cache';
import { cityBySlug } from './lib/city';
import { imageFor } from './lib/images';
import { pushTo } from './lib/notify';
import { isOverEvent } from './lib/plan';
import { hit, tryHit } from './lib/rateLimit';
import { NOTE_MAX, ROUND_REASON_DEFAULT, ROUND_REASONS } from './lib/report';
import { roundLivePayload, type RoundLiveState } from './lib/roundLive';
import { isPushToken, pushSend } from './lib/send';
import { ageOf, checkMeet, checkRound, checkTags, firstName, homeFrom, isAdult, isSay, meetAtOf, parting, ROUND_MAX_SPOTS, sayOpen, tagsFor, tooYoung, type InRound, type Say } from './lib/social';
import { isPub } from './lib/surprise';
import { CITY_TZ, DAY, deDate, endOf, MIN } from './lib/time';
import { metersApart } from './lib/town';

const PER_EVENT = 50; // shortcut: reads up to 50 rounds per event; paginate if one event ever has more
/** Pre-drink places offered: the nearest few within this distance of the event. */
const MEET_NEAR_M = 1500;
const MEET_PLACES = 6;

/** Taking someone out of your crew hides you from each other everywhere, rounds included. */
const blocked = (a: Doc<'users'>, b: Doc<'users'>) => !!a.crewRemoved?.includes(b._id) || !!b.crewRemoved?.includes(a._id);
// Builds from before v2 have no /r route: the event page with `?round=` opens the round page in new builds, and is
// simply the event page in old ones. Switch to `/r/<id>` once MIN_API_LEVEL leaves those builds behind.
export const roundUrl = (round: Pick<Doc<'rounds'>, '_id' | 'eventId'>) => `/e/${round.eventId}?round=${round._id}`;

/** Open requests a round takes (`join` refuses more), so `membersOf` always reads them all. */
const PENDING_MAX = 50;

const membersWith = (ctx: QueryCtx, roundId: Id<'rounds'>, status: Doc<'roundMembers'>['status'], n: number) =>
  ctx.db
    .query('roundMembers')
    .withIndex('by_round_status', (q) => q.eq('roundId', roundId).eq('status', status))
    .take(n);

/** Everyone accepted (at most the spots), then the requests: pending ones never push accepted ones out of the read. */
export async function membersOf(ctx: QueryCtx, roundId: Id<'rounds'>) {
  return (await Promise.all([membersWith(ctx, roundId, 'accepted', ROUND_MAX_SPOTS), membersWith(ctx, roundId, 'pending', PENDING_MAX)])).flat();
}

/** One read per user per call: a round names the same people in several places. */
function usersOf(ctx: QueryCtx) {
  const seen = new Map<Id<'users'>, Promise<Doc<'users'> | null>>();
  return (id: Id<'users'>) => {
    let user = seen.get(id);
    if (!user) seen.set(id, (user = ctx.db.get(id)));
    return user;
  };
}
type Users = ReturnType<typeof usersOf>;

function saysOf(ctx: QueryCtx, roundId: Id<'rounds'>) {
  return ctx.db
    .query('roundSays')
    .withIndex('by_round', (q) => q.eq('roundId', roundId))
    .take(50);
}

function liveOf(ctx: QueryCtx, roundId: Id<'rounds'>) {
  return ctx.db
    .query('roundLive')
    .withIndex('by_round', (q) => q.eq('roundId', roundId))
    .take(100);
}

type Target = { id: Id<'roundLive'>; platform: 'ios' | 'android'; pushToken: string; activityToken?: string };
const targetOf = (r: Doc<'roundLive'>): Target => ({ id: r._id, platform: r.platform, pushToken: r.pushToken, activityToken: r.activityToken });

/** Ends the live surfaces of these rows (the round is gone, or the person left it). */
async function endLive(ctx: MutationCtx, roundId: Id<'rounds'>, rows: Doc<'roundLive'>[], state: Omit<RoundLiveState, 'status'>) {
  if (rows.length === 0) return;
  await Promise.all(rows.map((r) => ctx.db.delete(r._id)));
  // The surface only ends: its last state names nobody, so it needs no filtering per viewer.
  await ctx.scheduler.runAfter(0, internal.rounds.sendLive, { roundId, targets: rows.map(targetOf), state: { meetAt: state.meetAt, spot: state.spot, here: [], total: state.total, status: 'off' }, forget: false });
}

/**
 * Takes one person out of a round (they left, the host took them out, or they were banned): their row, their quick
 * message and their live surfaces go, and the others' surfaces count one less.
 */
async function takeOut(ctx: MutationCtx, round: Doc<'rounds'>, member: Doc<'roundMembers'>) {
  await ctx.db.delete(member._id);
  const said = (await saysOf(ctx, round._id)).find((s) => s.userId === member.userId);
  if (said) await ctx.db.delete(said._id);
  const theirs = (await liveOf(ctx, round._id)).filter((r) => r.userId === member.userId);
  if (theirs.length) await endLive(ctx, round._id, theirs, await stateOf(ctx, round));
  if (member.status === 'accepted') await pushLive(ctx, round);
}

async function removeRound(ctx: MutationCtx, round: Doc<'rounds'>) {
  const [members, live, says] = await Promise.all([membersOf(ctx, round._id), liveOf(ctx, round._id), saysOf(ctx, round._id)]);
  if (live.length) await endLive(ctx, round._id, live, await stateOf(ctx, round, { members, says }));
  await Promise.all([...members, ...says].map((m) => ctx.db.delete(m._id)));
  await ctx.db.delete(round._id);
  return members;
}

/**
 * The signed-in user ready for rounds: has a name and an age of 14 or more (`MEET_MIN_AGE`). Throws 'no name' /
 * 'no age' so the client can ask, and 'too young' so it can say so.
 */
async function requireReady(ctx: QueryCtx) {
  const user = await requireUser(ctx);
  if (!firstName(user.name)) throw new ConvexError('no name');
  const age = ageOf(user, Date.now());
  if (age === undefined) throw new ConvexError('no age');
  if (tooYoung(user, Date.now())) throw new ConvexError('too young');
  return { user, age };
}

/** A host who may not host (says they are under 14 since): their round exists for nobody new. */
const hostOut = (host: Doc<'users'> | null): host is null => !host || tooYoung(host, Date.now());

/** A round's tags as its pool may show them: a tag taken from the under-18 pool later is not shown there. */
const tagsOf = (round: Doc<'rounds'>) => (round.tags ?? []).filter((t) => (tagsFor(round.adult) as string[]).includes(t));

/**
 * The people in a round the viewer may see, and who may hear from them: nobody they removed from their crew or who
 * removed them, and nobody who says they are under 14 since (`MEET_MIN_AGE`; `rounds.dropYoung` takes those out).
 */
async function visibleIds(ctx: QueryCtx, me: Doc<'users'>, ids: Id<'users'>[], user: Users = usersOf(ctx)) {
  const users = await Promise.all(ids.map(user));
  const now = Date.now();
  return ids.filter((id, i) => id === me._id || (users[i] && !blocked(me, users[i]!) && !tooYoung(users[i]!, now)));
}

/** Whether `me` and any of these people took each other out of their crew: they never share a round. */
async function clashes(ctx: QueryCtx, me: Doc<'users'>, ids: Id<'users'>[], user: Users = usersOf(ctx)) {
  const users = await Promise.all(ids.map(user));
  return users.some((u) => u && u._id !== me._id && blocked(me, u));
}

/** Whether the host could say yes to this request: the person is 14 or older and clashes with nobody in the round. */
async function canAccept(ctx: QueryCtx, round: Doc<'rounds'>, accepted: Doc<'roundMembers'>[], askerId: Id<'users'>, user: Users = usersOf(ctx)) {
  const asker = await user(askerId);
  return !!asker && !tooYoung(asker, Date.now()) && !(await clashes(ctx, asker, [round.hostId, ...accepted.map((m) => m.userId)], user));
}

/** The host's open requests: only the ones a yes would work for, so the host never learns who removed whom. */
async function requestsOf(ctx: QueryCtx, round: Doc<'rounds'>, members: Doc<'roundMembers'>[], user: Users) {
  const accepted = members.filter((m) => m.status === 'accepted');
  const pending = members.filter((m) => m.status === 'pending');
  const ok = await Promise.all(pending.map((m) => canAccept(ctx, round, accepted, m.userId, user)));
  return pending.filter((_, i) => ok[i]);
}

const sayNo = (ctx: MutationCtx, round: Doc<'rounds'>, userId: Id<'users'>) => pushTo(ctx, [userId], 'round.no', {}, `/e/${round.eventId}`);
const sayOut = (ctx: MutationCtx, round: Doc<'rounds'>, userId: Id<'users'>) => pushTo(ctx, [userId], 'round.out', {}, `/e/${round.eventId}`);

/** Ids of the viewer's crew, for crew-only rounds. Computed once per call. */
async function crewIds(ctx: QueryCtx, me: Doc<'users'>) {
  return new Set<string>((await crewOf(ctx, me)).map((u) => u._id));
}

/** A crew-only round exists only for the host's crew (and whoever is already in it). */
const crewSees = (round: Doc<'rounds'>, meId: Id<'users'>, crew: Set<string>, member: boolean) => !round.crewOnly || round.hostId === meId || member || crew.has(round.hostId);

/** What the live surface shows right now. `known`: what the caller already read, so it isn't read twice. */
async function stateOf(
  ctx: QueryCtx,
  round: Doc<'rounds'>,
  known: { event?: Doc<'events'> | null; members?: Doc<'roundMembers'>[]; says?: Doc<'roundSays'>[]; user?: Users; viewer?: Doc<'users'> | null } = {},
): Promise<Omit<RoundLiveState, 'status'>> {
  const user = known.user ?? usersOf(ctx);
  const [event, members, unsorted, spotPlace] = await Promise.all([
    known.event !== undefined ? known.event : ctx.db.get(round.eventId),
    known.members ?? membersOf(ctx, round._id),
    known.says ?? saysOf(ctx, round._id),
    round.meet === 'place' && round.meetPlaceId ? ctx.db.get(round.meetPlaceId) : null,
  ]);
  const accepted = members.filter((m) => m.status === 'accepted');
  // `viewer`: whose surface it is. Nobody they removed from their crew (or who removed them) is named on it.
  const seen = known.viewer ? new Set(await visibleIds(ctx, known.viewer, unsorted.map((s) => s.userId), user)) : null;
  const says = unsorted.filter((s) => !seen || seen.has(s.userId)).sort((a, b) => a.at - b.at);
  const name = async (id: Id<'users'>) => firstName((await user(id))?.name);
  const here = await Promise.all(says.filter((s) => s.say === 'here').map((s) => name(s.userId)));
  const newest = says.at(-1);
  return {
    meetAt: meetAtOf(event?.startsAt ?? round.startsAt, round.meetLead),
    spot: round.meet ?? 'entrance',
    ...(spotPlace ? { spotName: spotPlace.name } : {}),
    here: here.filter(Boolean).slice(0, 6),
    total: round.groupSize + accepted.length,
    ...(newest && isSay(newest.say) ? { last: { name: await name(newest.userId), say: newest.say } } : {}),
  };
}

/** After anything the surface shows changed: an update to every device showing it, each with the names its person may see. */
async function pushLive(ctx: MutationCtx, round: Doc<'rounds'>) {
  const rows = await liveOf(ctx, round._id);
  if (rows.length === 0) return;
  const user = usersOf(ctx);
  const [event, members, says] = await Promise.all([ctx.db.get(round.eventId), membersOf(ctx, round._id), saysOf(ctx, round._id)]);
  // One send per distinct state: usually one for the whole round.
  const sends = new Map<string, { state: RoundLiveState; targets: Target[] }>();
  for (const userId of new Set(rows.map((r) => r.userId))) {
    const viewer = await user(userId);
    if (!viewer || tooYoung(viewer, Date.now())) continue;
    const state: RoundLiveState = { ...(await stateOf(ctx, round, { event, members, says, user, viewer })), status: 'on' };
    const key = JSON.stringify(state);
    const send = sends.get(key) ?? sends.set(key, { state, targets: [] }).get(key)!;
    send.targets.push(...rows.filter((r) => r.userId === userId).map(targetOf));
  }
  for (const { state, targets } of sends.values()) await ctx.scheduler.runAfter(0, internal.rounds.sendLive, { roundId: round._id, targets, state, forget: true });
}

/**
 * Rounds at one event, for the event page. Guests and people without an age only learn whether there are any
 * (`hasRounds`), which is the reason to sign up or answer. Everyone else gets the rounds of their own age pool;
 * a crew-only round only when its host is in their crew.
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
    const [me, event] = await Promise.all([optionalUser(ctx), id ? ctx.db.get(id) : null]);
    const age = me ? ageOf(me, Date.now()) : undefined; // the server's clock: a caller's `now` must not pick the age pool
    // 'young': says they are under 14 (`MEET_MIN_AGE`). No rounds; builds that don't know the word show no round either.
    const viewer = !me ? ('guest' as const) : age === undefined ? ('noAge' as const) : tooYoung(me, Date.now()) ? ('young' as const) : ('ready' as const);
    if (viewer !== 'ready') {
      // Guests only learn whether there is a round to join: accepted seats only, and stop at the first open one.
      let hasRounds = false;
      if (viewer !== 'young')
        for (const round of all.filter((r) => !r.crewOnly))
          if ((await membersWith(ctx, round._id, 'accepted', round.spots)).length < round.spots) {
            hasRounds = true;
            break;
          }
      return { viewer, hasRounds, rounds: [] };
    }

    const rows = await Promise.all(
      all.map(async (round) => {
        const members = await membersOf(ctx, round._id);
        const accepted = members.filter((m) => m.status === 'accepted');
        return { round, members, accepted, spotsLeft: round.spots - accepted.length };
      }),
    );
    // Crew-only rounds are no reason for a stranger to sign up.
    const hasRounds = rows.some((r) => r.spotsLeft > 0 && !r.round.crewOnly);
    if (!me || age === undefined) return { viewer, hasRounds, rounds: [] };
    // An event with an age limit the viewer doesn't meet offers them no round to ask (`join` refuses it).
    const fits = !!event && fitsAge(event, age);

    // crewOf reads every crew member: only when there is a round of their pool to badge or hide.
    const crew = rows.some((r) => r.round.adult === isAdult(age)) ? await crewIds(ctx, me) : new Set<string>();
    const user = usersOf(ctx);
    const name = async (m: Doc<'roundMembers'>) => firstName((await user(m.userId))?.name);
    const rounds = await Promise.all(
      rows
        .filter((r) => r.round.adult === isAdult(age))
        .map(async ({ round, members, accepted, spotsLeft }) => {
          const host = await user(round.hostId);
          const mine = members.find((m) => m.userId === me._id);
          const my = round.hostId === me._id ? ('host' as const) : (mine?.status ?? null);
          if (!host || (!my && (spotsLeft <= 0 || !fits || hostOut(host) || blocked(me, host)))) return null;
          if (!crewSees(round, me._id, crew, !!mine)) return null;
          const inside = my === 'host' || my === 'accepted';
          const pending = my === 'host' ? await requestsOf(ctx, round, members, user) : [];
          const visible = new Set(inside ? await visibleIds(ctx, me, accepted.map((m) => m.userId), user) : []);
          return {
            _id: round._id,
            host: firstName(host.name),
            people: round.groupSize + accepted.length,
            spotsLeft,
            my,
            // Names of the others only once you are in; the host sees who is asking.
            members: inside ? await Promise.all(accepted.filter((m) => visible.has(m.userId)).map(name)) : [],
            requests: await Promise.all(pending.map(async (m) => ({ _id: m._id, name: await name(m) }))),
            // v2: who they are, and whether it is a crew round or the host is crew.
            tags: tagsOf(round),
            crewOnly: !!round.crewOnly,
            crew: crew.has(round.hostId),
          };
        }),
    );
    // Yours first, then the ones you are in, then crew, then everyone else.
    const order = (r: { my: string | null; crew: boolean }) => (r.my === 'host' ? 0 : r.my === 'accepted' ? 1 : r.my === 'pending' ? 2 : r.crew ? 3 : 4);
    return {
      viewer,
      hasRounds,
      rounds: rounds.filter((r) => r !== null).sort((a, b) => order(a) - order(b)),
    };
  },
});

/**
 * The round page (/r/<id>). Null when it doesn't exist for the viewer (gone, other pool, crew-only and not crew,
 * blocked). Outsiders see who hosts, the tags and the seats; the meeting point, the sign, the people and their
 * quick messages only once they are in.
 */
export const get = query({
  // `now`: the client's clock by the hour, so `canSay` turns on with the night (a query only re-runs when its data or args change).
  args: { roundId: v.string(), now: v.optional(v.number()) },
  handler: async (ctx, { roundId, now: clientNow }) => {
    const id = ctx.db.normalizeId('rounds', roundId);
    const [round, me] = await Promise.all([id ? ctx.db.get(id) : null, optionalUser(ctx)]);
    const age = me ? ageOf(me, Date.now()) : undefined;
    if (!round || !me || age === undefined || tooYoung(me, Date.now()) || round.adult !== isAdult(age)) return null;
    const user = usersOf(ctx);
    const [host, event, members] = await Promise.all([user(round.hostId), ctx.db.get(round.eventId), membersOf(ctx, round._id)]);
    if (!host || !event) return null;
    const mine = members.find((m) => m.userId === me._id);
    const my = round.hostId === me._id ? ('host' as const) : (mine?.status ?? null);
    if (!my && (blocked(me, host) || hostOut(host))) return null;
    if (!crewSees(round, me._id, round.crewOnly ? await crewIds(ctx, me) : new Set(), !!mine)) return null;

    const accepted = members.filter((m) => m.status === 'accepted');
    const inside = my === 'host' || my === 'accepted';
    const foundPlace = event.placeId ? await ctx.db.get(event.placeId) : null;
    const place = foundPlace?.status === 'published' ? foundPlace : null;
    const meetAt = meetAtOf(event.startsAt, round.meetLead);
    const now = clientNow ?? Date.now();

    const says = inside ? await saysOf(ctx, round._id) : [];
    const sayOf = (uid: Id<'users'>) => says.find((s) => s.userId === uid);
    const person = async (uid: Id<'users'>, isHost: boolean) => {
      const s = sayOf(uid);
      return {
        _id: uid,
        name: firstName((await user(uid))?.name),
        host: isHost,
        // The host brings friends who have no account: "+2".
        plus: isHost ? round.groupSize - 1 : 0,
        say: s && isSay(s.say) ? s.say : null,
        sayAt: s?.at ?? null,
        me: uid === me._id,
      };
    };
    const spotPlace = inside && round.meet === 'place' && round.meetPlaceId ? await ctx.db.get(round.meetPlaceId) : null;

    return {
      _id: round._id,
      my,
      event: {
        _id: event._id,
        title: event.title,
        startsAt: event.startsAt,
        categories: event.categories,
        cancelled: event.status !== 'published',
        placeName: place?.name ?? null,
        lat: place?.lat ?? null,
        lng: place?.lng ?? null,
        // For "Hilfe": the event's awareness signals, as its own page shows them (its own plus its place's).
        awareness: signals(event.awareness, place?.awareness),
        ...(await imageFor(ctx, event, place)),
      },
      host: firstName(host.name),
      // The pool: the under-18 one offers nothing about pre-drinking, and its "Hilfe" names the Nummer gegen Kummer.
      adult: round.adult,
      tags: tagsOf(round),
      crewOnly: !!round.crewOnly,
      people: round.groupSize + accepted.length,
      spotsLeft: round.spots - accepted.length,
      // Only for people in it.
      meet: inside
        ? {
            spot: round.meet ?? 'entrance',
            place: spotPlace?.status === 'published' ? { _id: spotPlace._id, name: spotPlace.name, address: spotPlace.address, lat: spotPlace.lat, lng: spotPlace.lng } : null,
            lead: round.meetLead ?? null,
            at: meetAt,
            sign: round.sign ?? null,
          }
        : null,
      // Someone removed from the crew (either way) after both were in: they stay out of each other's sight.
      who: inside ? await Promise.all((await visibleIds(ctx, me, [round.hostId, ...accepted.map((m) => m.userId)], user)).map((uid) => person(uid, uid === round.hostId))) : [],
      requests: my === 'host' ? await Promise.all((await requestsOf(ctx, round, members, user)).map(async (m) => ({ _id: m._id, userId: m.userId, name: firstName((await user(m.userId))?.name) }))) : [],
      canSay: inside && sayOpen(meetAt, now) && event.status === 'published',
      // "Bin daheim" (2026-12-01): open longer than the other messages, and leads them once the evening winds down.
      canHome: inside && sayOpen(meetAt, now, 'home') && event.status === 'published',
      homeFirst: now >= homeFrom(event),
      live: inside ? { ...(await stateOf(ctx, round, { event, members, says, user, viewer: me })), status: 'on' as const } : null,
    };
  },
});

/** "Runde aufmachen": one round per person per event. `crewOnly`: the host's crew hears of it, nobody else sees it. */
export const open = mutation({
  args: { eventId: v.id('events'), groupSize: v.number(), spots: v.number(), tags: v.optional(v.array(v.string())), crewOnly: v.optional(v.boolean()) },
  handler: async (ctx, { eventId, groupSize, spots, tags, crewOnly }) => {
    const { user, age } = await requireReady(ctx);
    checkRound(groupSize, spots);
    const clean = tags ? checkTags(tags, isAdult(age)) : undefined;
    const event = await ctx.db.get(eventId);
    if (!event || event.status !== 'published' || endOf(event) < Date.now()) throw new ConvexError('unknown event');
    if (!fitsAge(event, age)) throw new ConvexError('age');
    const mine = await ctx.db
      .query('rounds')
      .withIndex('by_host', (q) => q.eq('hostId', user._id))
      .take(50);
    if (mine.some((r) => r.eventId === eventId)) throw new ConvexError('exists');
    await hit(ctx, `round:${user._id}`, 5, DAY);
    const id = await ctx.db.insert('rounds', {
      eventId,
      hostId: user._id,
      adult: isAdult(age),
      groupSize,
      spots,
      startsAt: event.startsAt,
      cityId: event.cityId,
      ...(clean?.length ? { tags: clean } : {}),
      ...(crewOnly ? { crewOnly: true } : {}),
    });
    if (crewOnly) {
      // Only the crew of the same age pool: the round doesn't exist for the other one.
      const crew = (await crewOf(ctx, user)).filter((u) => {
        const a = ageOf(u, Date.now());
        return a !== undefined && isAdult(a) === isAdult(age);
      });
      await pushTo(ctx, crew.map((u) => u._id), 'round.crew', { name: firstName(user.name), event: event.title }, roundUrl({ _id: id, eventId }));
    }
    return id;
  },
});

/**
 * The host changes the round: tags, meeting point (spot, pre-drink place, time), sign, and "Für alle öffnen"
 * (`crewOnly: false`; a round can't go back to crew-only). A changed meeting point tells everyone in it.
 */
export const update = mutation({
  args: {
    roundId: v.id('rounds'),
    tags: v.optional(v.array(v.string())),
    meet: v.optional(v.string()),
    meetPlaceId: v.optional(v.id('places')),
    meetLead: v.optional(v.number()),
    sign: v.optional(v.union(v.string(), v.null())),
    crewOnly: v.optional(v.literal(false)),
  },
  handler: async (ctx, { roundId, tags, meet, meetPlaceId, meetLead, sign, crewOnly }) => {
    const { user } = await requireReady(ctx);
    const round = await ctx.db.get(roundId);
    if (!round || round.hostId !== user._id) throw new ConvexError('unknown round');
    checkMeet({ meet, meetLead, sign, hasPlace: !!meetPlaceId, adult: round.adult });
    if (meetPlaceId && (await ctx.db.get(meetPlaceId))?.status !== 'published') throw new ConvexError('bad meet');
    await hit(ctx, `roundEdit:${round._id}`, 30, DAY);
    const patch: Partial<Doc<'rounds'>> = {};
    if (tags) patch.tags = checkTags(tags, round.adult);
    if (meet !== undefined) {
      patch.meet = meet;
      patch.meetPlaceId = meetPlaceId;
    }
    if (meetLead !== undefined) patch.meetLead = meetLead;
    if (sign !== undefined) patch.sign = sign ?? undefined;
    if (crewOnly === false) patch.crewOnly = undefined;
    await ctx.db.patch(round._id, patch);
    const moved = (meet !== undefined && (meet !== (round.meet ?? 'entrance') || meetPlaceId !== round.meetPlaceId)) || (meetLead !== undefined && meetLead !== (round.meetLead ?? 15));
    // One "Neuer Treffpunkt" per 10 minutes: a host trying spots out tells people once.
    if (moved && (await tryHit(ctx, `roundMoved:${round._id}`, 1, 10 * MIN))) {
      const accepted = (await membersOf(ctx, round._id)).filter((m) => m.status === 'accepted').map((m) => m.userId);
      const event = await ctx.db.get(round.eventId);
      await pushTo(ctx, await visibleIds(ctx, user, accepted), 'round.meet', { name: firstName(user.name), event: event?.title }, roundUrl(round));
    }
    const fresh = await ctx.db.get(round._id);
    if (fresh) await pushLive(ctx, fresh);
  },
});

/** Pre-drink places for the meeting point: the nearest published bars (`isPub`) around the event's place. */
export const meetPlaces = query({
  args: { roundId: v.id('rounds') },
  handler: async (ctx, { roundId }) => {
    const userId = await authUserId(ctx);
    const round = await ctx.db.get(roundId);
    // No bar to drink in beforehand for a round of under-18s.
    if (!round || round.hostId !== userId || !round.adult) return [];
    const event = await ctx.db.get(round.eventId);
    const at = event?.placeId ? await ctx.db.get(event.placeId) : null;
    if (!event || !at) return [];
    // shortcut: scans up to 500 places of the event's own town (or the city itself), so a bar just over a town line is
    // missed; index by area once a town has more.
    const all = await ctx.db
      .query('places')
      .withIndex('by_city_status_town', (q) => q.eq('cityId', event.cityId).eq('status', 'published').eq('townId', at.townId))
      .take(500);
    return all
      .filter((p) => p._id !== at._id && isPub(p.categories))
      .map((p) => ({ _id: p._id, name: p.name, address: p.address, categories: p.categories, m: Math.round(metersApart(at, p)) }))
      .filter((p) => p.m <= MEET_NEAR_M)
      .sort((a, b) => a.m - b.m)
      .slice(0, MEET_PLACES);
  },
});

/** "Mitkommen": asks the host. Same age pool only; a crew-only round only for the host's crew. */
export const join = mutation({
  args: { roundId: v.id('rounds') },
  handler: async (ctx, { roundId }) => {
    const { user, age } = await requireReady(ctx);
    const round = await ctx.db.get(roundId);
    const [host, event] = await Promise.all([round && ctx.db.get(round.hostId), round && ctx.db.get(round.eventId)]);
    if (!round || !event || hostOut(host) || round.hostId === user._id) throw new ConvexError('unknown round');
    // Same answer as "unknown" for the other pool and for blocked people: a round outside your pool doesn't exist for you.
    if (round.adult !== isAdult(age) || blocked(user, host)) throw new ConvexError('unknown round');
    const members = await membersOf(ctx, roundId);
    if (members.some((m) => m.userId === user._id)) return;
    // The event's own age limit, as in `open`: a round is no way around "ab 16".
    if (!fitsAge(event, age)) throw new ConvexError('age');
    if (!crewSees(round, user._id, round.crewOnly ? await crewIds(ctx, user) : new Set(), false)) throw new ConvexError('unknown round');
    if (members.filter((m) => m.status === 'accepted').length >= round.spots) throw new ConvexError('full');
    // `membersOf` reads 50 requests: more would hide from `leave`, `removeRound` and this very check.
    if (members.filter((m) => m.status === 'pending').length >= PENDING_MAX) throw new ConvexError('full');
    // Nobody joins a round with someone they removed from their crew (or who removed them): it doesn't exist for them.
    const accepted = members.filter((m) => m.status === 'accepted').map((m) => m.userId);
    if (await clashes(ctx, user, accepted)) throw new ConvexError('unknown round');
    await hit(ctx, `join:${user._id}`, 10, DAY);
    await ctx.db.insert('roundMembers', { roundId, userId: user._id, status: 'pending' });
    await pushTo(ctx, [host._id], 'round.ask', { name: firstName(user.name), event: event.title }, roundUrl(round));
  },
});

/** The host says yes or no to a request. */
export const answer = mutation({
  args: { memberId: v.id('roundMembers'), accept: v.boolean() },
  handler: async (ctx, { memberId, accept }) => {
    const { user } = await requireReady(ctx);
    const member = await ctx.db.get(memberId);
    const round = member && (await ctx.db.get(member.roundId));
    if (!member || !round || round.hostId !== user._id || member.status !== 'pending') throw new ConvexError('unknown request');
    if (!accept) {
      await ctx.db.delete(memberId);
      await sayNo(ctx, round, member.userId);
      return;
    }
    const members = await membersOf(ctx, round._id);
    const accepted = members.filter((m) => m.status === 'accepted');
    if (accepted.length >= round.spots) throw new ConvexError('full');
    // Two people who took each other out of their crew never end up in one round. The host's lists don't show such a
    // request (`requestsOf`); a yes that still arrives gets the answer every build has a line for, and no reason.
    if (!(await canAccept(ctx, round, accepted, member.userId))) throw new ConvexError('unknown request');
    await ctx.db.patch(memberId, { status: 'accepted' });
    await pushTo(ctx, [member.userId], 'round.yes', { name: firstName(user.name) }, roundUrl(round));
    // Whoever asked as well and can't be in a round with this person gets the usual no now, not a request that waits forever.
    for (const m of members.filter((m) => m.status === 'pending' && m._id !== memberId)) {
      if (await canAccept(ctx, round, [...accepted, member], m.userId)) continue;
      await ctx.db.delete(m._id);
      await sayNo(ctx, round, m.userId);
    }
    await pushLive(ctx, round);
  },
});

/** A member leaves (or takes a request back); the host closes the round for everyone. */
export const leave = mutation({
  args: { roundId: v.id('rounds') },
  handler: async (ctx, { roundId }) => {
    const user = await requireUser(ctx, true);
    const round = await ctx.db.get(roundId);
    if (!round) return;
    if (round.hostId === user._id) {
      const members = await removeRound(ctx, round);
      const told = members.filter((m) => m.status === 'accepted').map((m) => m.userId);
      await pushTo(ctx, told, 'round.cancelled', { name: firstName(user.name) }, `/e/${round.eventId}`);
      return;
    }
    const mine = (await membersOf(ctx, roundId)).find((m) => m.userId === user._id);
    if (mine) await takeOut(ctx, round, mine);
  },
});

/**
 * The host takes someone out who was already in ("Rausnehmen"): the seat is free again, and the person gets one
 * neutral line without a reason. They are not blocked: that is "Entfernen" in the crew, or "Melden".
 */
export const kick = mutation({
  args: { roundId: v.id('rounds'), userId: v.id('users') },
  handler: async (ctx, { roundId, userId }) => {
    const { user } = await requireReady(ctx);
    const round = await ctx.db.get(roundId);
    if (!round || round.hostId !== user._id) throw new ConvexError('unknown round');
    const member = (await membersOf(ctx, roundId)).find((m) => m.userId === userId && m.status === 'accepted');
    if (!member) return null;
    await takeOut(ctx, round, member);
    await sayOut(ctx, round, userId);
    return null;
  },
});

/**
 * `me` took `otherId` out of their crew (`crew.remove`): the two share no round from now on (`parting`). In my own
 * round they go, with the neutral line of `kick`; their open request with me gets the usual no; a round of theirs, or
 * of a third person they are in, I leave. Nobody is told why.
 */
export async function partRounds(ctx: MutationCtx, me: Doc<'users'>, otherId: Id<'users'>) {
  const hostedBy = (id: Id<'users'>) =>
    ctx.db
      .query('rounds')
      .withIndex('by_host', (q) => q.eq('hostId', id))
      .take(50);
  const rowsOf = (id: Id<'users'>) =>
    ctx.db
      .query('roundMembers')
      .withIndex('by_user', (q) => q.eq('userId', id))
      .take(50);
  const [mineHosted, theirHosted, myRows, theirRows] = await Promise.all([hostedBy(me._id), hostedBy(otherId), rowsOf(me._id), rowsOf(otherId)]);
  const roundIds = new Set<Id<'rounds'>>([...mineHosted, ...theirHosted].map((r) => r._id).concat([...myRows, ...theirRows].map((m) => m.roundId)));
  for (const roundId of roundIds) {
    const round = await ctx.db.get(roundId);
    if (!round) continue;
    const mine = myRows.find((m) => m.roundId === roundId);
    const theirs = theirRows.find((m) => m.roundId === roundId);
    const at = (id: Id<'users'>, row?: Doc<'roundMembers'>): InRound => (round.hostId === id ? 'host' : (row?.status ?? null));
    const what = parting(at(me._id, mine), at(otherId, theirs));
    if (what === 'leave' && mine) await takeOut(ctx, round, mine);
    if (what === 'kick' && theirs) {
      await takeOut(ctx, round, theirs);
      await sayOut(ctx, round, otherId);
    }
    if (what === 'decline' && theirs) {
      await ctx.db.delete(theirs._id);
      await sayNo(ctx, round, otherId);
    }
  }
}

/**
 * A quick message on the night ("Bin da", "10 Min später", "Wo seid ihr?", "Bin daheim"): replaces the person's last
 * one, tells the others in the round by push, and updates the live surfaces. Presets only (SAYS): this is no chat.
 * New builds send "Bin daheim" through `home.say`, which tells the crew too; this takes it as well.
 */
export const say = mutation({
  args: { roundId: v.id('rounds'), say: v.string() },
  handler: async (ctx, { roundId, say }) => {
    const { user } = await requireReady(ctx);
    if (!isSay(say)) throw new ConvexError('bad say');
    const round = await ctx.db.get(roundId);
    const event = round && (await ctx.db.get(round.eventId));
    if (!round || !event) throw new ConvexError('unknown round');
    if (!(await insideOf(ctx, round)).includes(user._id)) throw new ConvexError('unknown round');
    if (!sayOpen(meetAtOf(event.startsAt, round.meetLead), Date.now(), say) || event.status !== 'published') throw new ConvexError('not tonight');
    await tell(ctx, user, round, event, say);
  },
});

/** The host and everyone accepted. */
const insideOf = async (ctx: QueryCtx, round: Doc<'rounds'>) => [round.hostId, ...(await membersOf(ctx, round._id)).filter((m) => m.status === 'accepted').map((m) => m.userId)];

/**
 * Stores `say` as the person's newest message in the round and updates the live surfaces; `push` (default) also tells
 * the others. Returns whether it was new: the same message again tells nobody anything.
 */
export async function tell(ctx: MutationCtx, user: Doc<'users'>, round: Doc<'rounds'>, event: Doc<'events'>, say: Say, push = true) {
  await hit(ctx, `say:${round._id}:${user._id}`, 20, DAY);
  const old = (await saysOf(ctx, round._id)).find((s) => s.userId === user._id);
  if (old?.say === say) return false;
  if (old) await ctx.db.patch(old._id, { say, at: Date.now() });
  else await ctx.db.insert('roundSays', { roundId: round._id, userId: user._id, say, at: Date.now() });
  // Not to someone they removed from their crew (or who removed them): the name would arrive on their lock screen.
  if (push) await pushTo(ctx, await visibleIds(ctx, user, (await insideOf(ctx, round)).filter((id) => id !== user._id)), 'round.say', { name: firstName(user.name), say, event: event.title }, roundUrl(round));
  await pushLive(ctx, round);
  return true;
}

/**
 * "Bin daheim" (convex/home.ts): the rounds `me` is in (host or accepted) where it is open now, each with the others in
 * it that `me` may see. Cancelled events are out: nobody met.
 */
export async function homeRounds(ctx: QueryCtx, me: Doc<'users'>, now: number) {
  if (tooYoung(me, Date.now())) return [];
  const [hosted, joined] = await Promise.all([
    ctx.db
      .query('rounds')
      .withIndex('by_host', (q) => q.eq('hostId', me._id))
      .take(50),
    ctx.db
      .query('roundMembers')
      .withIndex('by_user', (q) => q.eq('userId', me._id))
      .take(50),
  ]);
  const rounds = [...hosted, ...(await Promise.all(joined.filter((m) => m.status === 'accepted').map((m) => ctx.db.get(m.roundId))))];
  const out = await Promise.all(
    rounds.map(async (round) => {
      const event = round && (await ctx.db.get(round.eventId));
      if (!round || !event || event.status !== 'published' || !sayOpen(meetAtOf(event.startsAt, round.meetLead), now, 'home')) return null;
      const others = await visibleIds(ctx, me, (await insideOf(ctx, round)).filter((id) => id !== me._id));
      const said = (await saysOf(ctx, round._id)).some((s) => s.userId === me._id && s.say === 'home');
      return { round, event, others, said };
    }),
  );
  return out.filter((r) => r !== null);
}

/**
 * "Melden": a report about one person in the round (`userId`; unset = the host, as builds before v2 send it). It lands
 * in the admin queue (convex/reports.ts, kind 'round') with what the round was, so it outlives the round, and in the
 * admin log. `reason` (ROUND_REASONS) and `note` came with v2; without them it is 'other'.
 */
export const report = mutation({
  args: { roundId: v.id('rounds'), userId: v.optional(v.id('users')), reason: v.optional(v.string()), note: v.optional(v.string()) },
  handler: async (ctx, { roundId, userId, reason, note }) => {
    const user = await requireUser(ctx, true);
    const round = await ctx.db.get(roundId);
    if (!round) throw new ConvexError('unknown round');
    const why = reason ?? ROUND_REASON_DEFAULT;
    if (!(ROUND_REASONS as readonly string[]).includes(why)) throw new ConvexError('bad reason');
    const text = note?.trim() || undefined;
    if (text && text.length > NOTE_MAX) throw new ConvexError('bad reason');
    const aboutId = userId ?? round.hostId;
    const members = await membersOf(ctx, round._id);
    // Only someone of the round itself (host, member or asking), and never yourself.
    if (aboutId === user._id || (aboutId !== round.hostId && !members.some((m) => m.userId === aboutId))) throw new ConvexError('unknown round');
    await hit(ctx, `report:${user._id}`, 10, DAY);
    const [event, host, about] = await Promise.all([ctx.db.get(round.eventId), ctx.db.get(round.hostId), ctx.db.get(aboutId)]);
    const tz = event ? ((await ctx.db.get(event.cityId))?.timezone ?? CITY_TZ) : CITY_TZ;
    const day = event ? deDate(event.startsAt, tz) : '';
    const context = [event?.title ?? 'Event gelöscht', day, `Runde von ${firstName(host?.name) || '?'}`, round.adult ? '18+' : 'unter 18'].filter(Boolean).join(' · ');
    await ctx.db.insert('reports', {
      kind: 'round',
      targetId: round._id,
      aboutId,
      context,
      reason: why,
      note: text,
      userId: user._id,
      status: 'open',
    });
    await audit(ctx, { user }, 'round.report', { target: roundId, detail: `about ${firstName(about?.name) || aboutId} (${aboutId}) at event ${round.eventId}: ${why}` });
  },
});

/** Admin queue: closes a reported round for everyone in it. */
export const adminClose = mutation({
  args: { roundId: v.id('rounds') },
  handler: async (ctx, { roundId }) => {
    const user = await requireAdmin(ctx);
    const round = await ctx.db.get(roundId);
    if (!round) return;
    const members = await removeRound(ctx, round);
    const told = [round.hostId, ...members.map((m) => m.userId)];
    await pushTo(ctx, told, 'round.closed', {}, `/e/${round.eventId}`);
    await audit(ctx, { user }, 'admin.round.close', { target: roundId, detail: `event ${round.eventId}` });
  },
});

/**
 * The device shows the round's live surface: register it so status changes reach it while the app is closed.
 * `activityToken`: iOS, once ActivityKit hands it out (call again with it). One row per device and round.
 */
export const live = mutation({
  args: { roundId: v.id('rounds'), platform: v.union(v.literal('ios'), v.literal('android')), pushToken: v.string(), activityToken: v.optional(v.string()) },
  handler: async (ctx, { roundId, platform, pushToken, activityToken }) => {
    const { user } = await requireReady(ctx);
    if (!isPushToken(pushToken)) throw new ConvexError('bad token');
    if (activityToken !== undefined && !/^[0-9a-fA-F]{16,512}$/.test(activityToken)) throw new ConvexError('bad token');
    const round = await ctx.db.get(roundId);
    if (!round) throw new ConvexError('unknown round');
    const accepted = (await membersOf(ctx, roundId)).some((m) => m.userId === user._id && m.status === 'accepted');
    if (round.hostId !== user._id && !accepted) throw new ConvexError('unknown round');
    const rows = await liveOf(ctx, roundId);
    const row = rows.find((r) => r.pushToken === pushToken);
    if (!row && rows.filter((r) => r.userId === user._id).length >= 3) throw new ConvexError('rate limited'); // a person has a few devices, not many
    if (row) await ctx.db.patch(row._id, { userId: user._id, platform, ...(activityToken ? { activityToken } : {}) });
    else {
      if (rows.length >= 100) throw new ConvexError('rate limited');
      await ctx.db.insert('roundLive', { roundId, userId: user._id, platform, pushToken, activityToken });
    }
    return null;
  },
});

/** The device ended the surface (swiped away, or the app ended it). */
export const liveEnd = mutation({
  args: { roundId: v.id('rounds'), pushToken: v.string() },
  handler: async (ctx, { roundId, pushToken }) => {
    const userId = await authUserId(ctx);
    const row = (await liveOf(ctx, roundId)).find((r) => r.pushToken === pushToken);
    if (row && row.userId === userId) await ctx.db.delete(row._id);
    return null;
  },
});

const stateV = v.object({
  meetAt: v.number(),
  spot: v.string(),
  spotName: v.optional(v.string()),
  here: v.array(v.string()),
  total: v.number(),
  last: v.optional(v.object({ name: v.string(), say: v.string() })),
  status: v.union(v.literal('on'), v.literal('off')),
});
const targetV = v.object({ id: v.id('roundLive'), platform: v.union(v.literal('ios'), v.literal('android')), pushToken: v.string(), activityToken: v.optional(v.string()) });

/** Sends one state to the live surfaces: APNs for iOS activities, a data message for Android. Never throws. */
export const sendLive = internalAction({
  args: { roundId: v.id('rounds'), targets: v.array(targetV), state: stateV, forget: v.boolean() },
  handler: async (ctx, { roundId, targets, state, forget }) => {
    const now = Date.now();
    const ios = targets.filter((t) => t.platform === 'ios' && t.activityToken);
    const android = targets.filter((t) => t.platform === 'android');
    const [answers, dead] = await Promise.all([
      Promise.all(ios.map((t) => ctx.runAction(internal.apns.liveActivity, { activityToken: t.activityToken!, payload: roundLivePayload(state as RoundLiveState, now) }))),
      pushSend(ctx, android.map((t) => ({ to: t.pushToken, data: { type: 'round', roundId, state }, priority: 'high' }))),
    ]);
    const gone = [...ios.filter((_, i) => answers[i] === 'gone'), ...android.filter((t) => dead.includes(t.pushToken))].map((t) => t.id);
    if (forget && gone.length) await ctx.runMutation(internal.rounds.forgetLive, { ids: gone });
  },
});

export const forgetLive = internalMutation({
  args: { ids: v.array(v.id('roundLive')) },
  handler: async (ctx, { ids }) => {
    const rows = await Promise.all(ids.map((id) => ctx.db.get(id)));
    await Promise.all(rows.map((r) => r && ctx.db.delete(r._id)));
  },
});

/** "Pläne" tab: upcoming rounds I host or asked to join, with the event picture. `names` (host first) only once I am in, as in `forEvent`. */
export const mine = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    const me = await optionalUser(ctx);
    if (!me) return [];
    // The same pool rule as `forEvent`: no age, no rounds; and never a round of the other pool.
    const age = ageOf(me, Date.now());
    if (age === undefined || tooYoung(me, Date.now())) return [];
    const [hosted, joined] = await Promise.all([
      ctx.db
        .query('rounds')
        .withIndex('by_host', (q) => q.eq('hostId', me._id))
        .take(50),
      ctx.db
        .query('roundMembers')
        .withIndex('by_user', (q) => q.eq('userId', me._id))
        .take(50),
    ]);
    const user = usersOf(ctx);
    const rows = [
      ...hosted.map((round) => ({ round, my: 'host' as const })),
      ...(await Promise.all(joined.map(async (m) => ({ round: await ctx.db.get(m.roundId), my: m.status })))),
    ];
    const out = await Promise.all(
      rows.map(async ({ round, my }) => {
        if (!round || round.adult !== isAdult(age)) return null;
        const [event, members] = await Promise.all([ctx.db.get(round.eventId), membersOf(ctx, round._id)]);
        // The event's own times, not the round's copy: a festival's second day or a postponed event still counts.
        if (!event || isOverEvent(event, now)) return null;
        const found = event.placeId ? await ctx.db.get(event.placeId) : null;
        const place = found?.status === 'published' ? found : null;
        const accepted = members.filter((m) => m.status === 'accepted');
        const inside = my === 'pending' ? [] : await visibleIds(ctx, me, [round.hostId, ...accepted.map((m) => m.userId)], user);
        const names = await Promise.all(inside.map(async (id) => firstName((await user(id))?.name)));
        return {
          _id: round._id,
          eventId: event._id,
          title: event.title,
          startsAt: event.startsAt,
          categories: event.categories,
          cancelled: event.status !== 'published',
          placeName: place?.name ?? null,
          address: place?.address ?? null,
          ...(await imageFor(ctx, event, place)),
          my,
          names: names.filter(Boolean),
          people: round.groupSize + accepted.length,
          requests: my === 'host' ? (await requestsOf(ctx, round, members, user)).length : 0,
          // v2: when and where it meets, for the hero line and the live surface.
          meetAt: meetAtOf(event.startsAt, round.meetLead),
          spot: round.meet ?? 'entrance',
          lat: place?.lat ?? null,
          lng: place?.lng ?? null,
        };
      }),
    );
    return out.filter((r) => r !== null).sort((a, b) => a.startsAt - b.startsAt);
  },
});

const AROUND_AHEAD = 7 * DAY;
const AROUND_MAX = 5;

/**
 * "Offene Runden" in the Pläne tab: rounds in the city's next week that still have a seat and that the viewer could
 * ask to join (their age pool, not theirs already, host not removed, crew-only only for the crew). Guests and people
 * without an age only learn whether there are any (`has`), as on the event page. The tab hides the group when
 * there is nothing.
 */
export const around = query({
  args: { citySlug: v.string(), now: v.number() }, // the client's clock, by the hour
  handler: async (ctx, { citySlug, now }) => {
    const [city, me] = await Promise.all([cityBySlug(ctx, citySlug), optionalUser(ctx)]);
    const age = me ? ageOf(me, Date.now()) : undefined; // the server's clock picks the pool, as in `forEvent`
    const viewer = !me ? ('guest' as const) : age === undefined ? ('noAge' as const) : tooYoung(me, Date.now()) ? ('young' as const) : ('ready' as const);
    if (!city || viewer === 'young') return { viewer, has: false, rounds: [] };
    // shortcut: the city's next 100 rounds; paginate if a city's week ever has more.
    const all = await ctx.db
      .query('rounds')
      .withIndex('by_city_start', (q) => q.eq('cityId', city._id).gt('startsAt', now).lt('startsAt', now + AROUND_AHEAD))
      .take(100);
    const get = cached(ctx);
    const open = (
      await Promise.all(
        all.map(async (round) => {
          const event = await get(round.eventId);
          if (!event || event.status !== 'published' || event.cityId !== city._id || event.startsAt <= now) return null;
          const members = await membersOf(ctx, round._id);
          const accepted = members.filter((m) => m.status === 'accepted');
          return accepted.length < round.spots ? { round, event, members, accepted } : null;
        }),
      )
    ).filter((r) => r !== null);
    if (!me || age === undefined) return { viewer, has: open.some((r) => !r.round.crewOnly), rounds: [] };

    const pool = open.filter((r) => r.round.adult === isAdult(age) && fitsAge(r.event, age) && r.round.hostId !== me._id && !r.members.some((m) => m.userId === me._id));
    const crew = pool.length ? await crewIds(ctx, me) : new Set<string>();
    const user = usersOf(ctx);
    const rounds = (
      await Promise.all(
        pool.map(async ({ round, event, accepted }) => {
          const host = await user(round.hostId);
          if (hostOut(host) || blocked(me, host) || !crewSees(round, me._id, crew, false)) return null;
          // Nobody is offered a round with someone they removed (or who removed them): `join` would refuse it.
          const ids = accepted.map((m) => m.userId);
          if (await clashes(ctx, me, ids, user)) return null;
          const place = event.placeId ? await get(event.placeId) : null;
          return {
            _id: round._id,
            title: event.title,
            startsAt: event.startsAt,
            // Pläne's week colours its date tile by the event's category.
            categories: event.categories,
            placeName: place?.status === 'published' ? place.name : null,
            host: firstName(host.name),
            people: round.groupSize + accepted.length,
            spotsLeft: round.spots - accepted.length,
            crew: crew.has(round.hostId),
          };
        }),
      )
    ).filter((r) => r !== null);
    // The crew's rounds first, then by time.
    rounds.sort((a, b) => Number(b.crew) - Number(a.crew) || a.startsAt - b.startsAt);
    return { viewer, has: rounds.length > 0, rounds: rounds.slice(0, AROUND_MAX) };
  },
});

/**
 * Account deletion and bans (convex/lib/bans.ts): the user's rounds, requests, quick messages and live surfaces go with
 * them. `tell` (a ban): everyone in a round they hosted hears that it is off, in the words of `adminClose`, which name
 * no reason and no person.
 */
export async function removeUserRounds(ctx: MutationCtx, userId: Id<'users'>, tell = false) {
  const hosted = await ctx.db
    .query('rounds')
    .withIndex('by_host', (q) => q.eq('hostId', userId))
    .take(200);
  for (const round of hosted) {
    const members = await removeRound(ctx, round);
    if (tell) await pushTo(ctx, members.map((m) => m.userId), 'round.closed', {}, `/e/${round.eventId}`);
  }
  const joined = await ctx.db
    .query('roundMembers')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(200);
  for (const m of joined) {
    const round = await ctx.db.get(m.roundId);
    if (round) await takeOut(ctx, round, m);
    else await ctx.db.delete(m._id);
  }
  for (const table of ['roundSays', 'roundLive'] as const) {
    const rows = await ctx.db
      .query(table)
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .take(500);
    await Promise.all(rows.map((r) => ctx.db.delete(r._id)));
  }
}

/**
 * One-off, for rounds from before the minimum age (2026-12-07, docs/tech/AGE.md rule 11): closes every round whose host
 * says they are under 14 (the others hear "Die Runde fällt aus", as after a ban) and takes such members and requests
 * out of the other rounds. Safe to run again; it walks the table in pages. Run: `npx convex run rounds:dropYoung`.
 */
export const dropYoung = internalMutation({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, { cursor }) => {
    const { page, isDone, continueCursor } = await ctx.db.query('rounds').paginate({ cursor: cursor ?? null, numItems: 25 });
    const now = Date.now();
    for (const round of page) {
      if (hostOut(await ctx.db.get(round.hostId))) {
        const members = await removeRound(ctx, round);
        await pushTo(ctx, members.map((m) => m.userId), 'round.closed', {}, `/e/${round.eventId}`);
        continue;
      }
      for (const m of await membersOf(ctx, round._id)) {
        const person = await ctx.db.get(m.userId);
        if (!person || tooYoung(person, now)) await takeOut(ctx, round, m);
      }
    }
    if (!isDone) await ctx.scheduler.runAfter(0, internal.rounds.dropYoung, { cursor: continueCursor });
  },
});

/**
 * One-off after 1.83 (rounds gained `cityId` for `around`): sets it on the rounds from before. Safe to run again.
 * Run: `npx convex run rounds:backfillCity`.
 */
export const backfillCity = internalMutation({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, { cursor }) => {
    const { page, isDone, continueCursor } = await ctx.db.query('rounds').paginate({ cursor: cursor ?? null, numItems: 100 });
    for (const round of page) {
      const event = round.cityId ? null : await ctx.db.get(round.eventId);
      if (event) await ctx.db.patch(round._id, { cityId: event.cityId });
    }
    if (!isDone) await ctx.scheduler.runAfter(0, internal.rounds.backfillCity, { cursor: continueCursor });
  },
});

/**
 * Keeps `rounds.startsAt` (the copy behind `by_start`) equal to the event's start. Call it wherever an event's start
 * changes; `cleanup` repairs the copy too, so a missed call only delays it.
 */
export async function syncRoundStarts(ctx: MutationCtx, event: Pick<Doc<'events'>, '_id' | 'startsAt'>) {
  const rounds = await ctx.db
    .query('rounds')
    .withIndex('by_event', (q) => q.eq('eventId', event._id))
    .take(PER_EVENT);
  for (const r of rounds) if (r.startsAt !== event.startsAt) await ctx.db.patch(r._id, { startsAt: event.startsAt });
}

/**
 * Daily (convex/crons.ts): rounds are gone a day after their event ends (GDPR minimisation). `startsAt` only narrows
 * the walk: the event's own end decides, so a festival's later days and a postponed event keep their rounds.
 */
export const cleanup = internalMutation({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, { cursor }) => {
    const before = Date.now() - DAY;
    const { page, isDone, continueCursor } = await ctx.db
      .query('rounds')
      .withIndex('by_start', (q) => q.lt('startsAt', before))
      .paginate({ cursor: cursor ?? null, numItems: 50 });
    for (const round of page) {
      const event = await ctx.db.get(round.eventId);
      if (!event || endOf(event) < before) await removeRound(ctx, round);
      else if (event.startsAt !== round.startsAt) await ctx.db.patch(round._id, { startsAt: event.startsAt });
    }
    if (!isDone) await ctx.scheduler.runAfter(0, internal.rounds.cleanup, { cursor: continueCursor });
  },
});
