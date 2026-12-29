import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { eventCard } from './feed';
import { flagOn } from './flags';
import { audit, authUserId, gateManager, membershipOf, requireAdmin, requireRole, requireUser } from './lib/access';
import { fitsAge } from './lib/age';
import { deviceKey, deviceStatus } from './lib/device';
import { balance, checkGiveaway, confirmBy, drawOrder, fill, KEEP_MS, keeps, lastCall, latestDraw, MAX_COUNT, MAX_PEOPLE } from './lib/giveaway';
import { claimKey, clearClaim } from './lib/inbox';
import { newestText } from './lib/legal';
import { checkReason } from './lib/manage';
import { notifyOrganizer, pushTo, tellAdmins } from './lib/notify';
import { newShareToken } from './lib/plan';
import { hit, tryHit } from './lib/rateLimit';
import { ageOf, firstName, MEET_MIN_AGE } from './lib/social';
import { CITY_TZ, DAY, HOUR, MIN, nightOf } from './lib/time';
import { neverOnline } from './lib/terms';
import { isToken } from './lib/token';
import { trustOf } from './lib/trust';

/**
 * Verlosungen (docs/tech/GIVEAWAYS.md): a Place or organizer gives away a number of things for one event. People enter
 * alone or bring friends by link; an entry wins as a whole or not at all. One order is drawn once (`draw`) and walked
 * down until everything is given out, again whenever a winner does not say yes in time (`tick`).
 */

type Giveaway = Doc<'giveaways'>;
type Entry = Doc<'giveawayEntries'>;
type Member = Doc<'giveawayMembers'>;

const NEW = v.object({
  prize: v.string(),
  detail: v.optional(v.string()),
  plus: v.optional(v.string()),
  extra: v.optional(v.string()),
  count: v.number(),
  maxGroup: v.number(),
  ageMin: v.optional(v.number()),
  drawAt: v.number(),
});

const pathOf = (token: string) => `/giveaway/${token}`;
const membersOf = (ctx: QueryCtx, entryId: Id<'giveawayEntries'>) =>
  ctx.db
    .query('giveawayMembers')
    .withIndex('by_entry', (q) => q.eq('entryId', entryId))
    .take(MAX_COUNT);
const memberOf = (ctx: QueryCtx, giveawayId: Id<'giveaways'>, userId: Id<'users'>) =>
  ctx.db
    .query('giveawayMembers')
    .withIndex('by_giveaway_user', (q) => q.eq('giveawayId', giveawayId).eq('userId', userId))
    .unique();
const inState = (ctx: QueryCtx, giveawayId: Id<'giveaways'>, state: Entry['state']) =>
  ctx.db
    .query('giveawayEntries')
    .withIndex('by_giveaway_state', (q) => q.eq('giveawayId', giveawayId).eq('state', state))
    .take(MAX_PEOPLE);
const newest = (ctx: QueryCtx, eventId: Id<'events'>) =>
  ctx.db
    .query('giveaways')
    .withIndex('by_event', (q) => q.eq('eventId', eventId))
    .order('desc')
    .first();

const isCurrent = (g: Giveaway) => g.status !== 'off' && g.status !== 'rejected';
/** The one of an event that counts. A stopped or refused one makes room for the next, so only the newest can be it. */
async function current(ctx: QueryCtx, eventId: Id<'events'>) {
  const g = await newest(ctx, eventId);
  return g && isCurrent(g) ? g : null;
}

/** Who may take part: the highest of the giveaway's limit, the event's and the house's, and never under 14 (Nutzungsbedingungen § 2). */
async function agesOf(ctx: QueryCtx, g: Pick<Giveaway, 'ageMin'>, event: Doc<'events'>) {
  const place = event.placeId ? await ctx.db.get(event.placeId) : null;
  const ageMin = Math.max(MEET_MIN_AGE, g.ageMin ?? 0, event.ageMin ?? 0, place?.ageMin ?? 0);
  const max = Math.min(event.ageMax ?? Infinity, place?.ageMax ?? Infinity);
  return { ageMin, ageMax: max === Infinity ? null : max };
}

/** What everyone may read about it. */
export async function giveawayOut(ctx: QueryCtx, g: Giveaway, event: Doc<'events'>) {
  return {
    _id: g._id,
    status: g.status,
    prize: g.prize,
    detail: g.detail ?? null,
    plus: g.plus ?? null,
    extra: g.extra ?? null,
    count: g.count,
    maxGroup: g.maxGroup,
    ...(await agesOf(ctx, g, event)),
    drawAt: g.drawAt,
    confirmBy: g.confirmBy ?? null,
    lastCall: lastCall(event.startsAt),
    organizer: (await ctx.db.get(g.organizerId))?.name ?? null,
  };
}

type Outcome = 'in' | 'won' | 'coming' | 'gone' | 'waiting' | 'lost' | 'off';
function outcomeOf(g: Giveaway, entry: Entry, own: Member | undefined): Outcome {
  if (g.status === 'off') return 'off';
  // Each winner answers for themselves: a no is final, whatever the rest of the group does.
  if (entry.state === 'out' || own?.answer === 'no') return 'gone';
  if (entry.state === 'won') return own?.answer === 'yes' ? 'coming' : 'won';
  if (entry.state === 'set') return 'coming';
  if (g.status === 'open') return 'in';
  return g.status === 'drawn' ? 'waiting' : 'lost'; // waiting: somebody may still say no
}

/** An entry for the people in it: who is in, what everyone said, and how it stands for the viewer. */
async function entryOf(ctx: QueryCtx, g: Giveaway, entry: Entry, me: Id<'users'> | null) {
  const members = await membersOf(ctx, entry._id);
  return {
    token: entry.shareToken,
    outcome: outcomeOf(g, entry, members.find((m) => m.userId === me)),
    settled: entry.state === 'set', // the wave is over: the group's prize is safe
    people: await Promise.all(members.map(async (m) => ({ name: firstName((await ctx.db.get(m.userId))?.name) || null, me: m.userId === me, answer: m.answer ?? null }))),
  };
}

/** The giveaway on an event's page: while it is open for everyone, after that for who took part. */
export const forEvent = query({
  args: { eventId: v.string() }, // from the URL, as events.get
  handler: async (ctx, args) => {
    const eventId = ctx.db.normalizeId('events', args.eventId);
    const event = eventId && (await ctx.db.get(eventId));
    const g = event && event.status === 'published' ? await current(ctx, event._id) : null;
    if (!event || !g || g.status === 'review') return null;
    const me = await authUserId(ctx);
    const own = me && (await memberOf(ctx, g._id, me));
    const entry = own && (await ctx.db.get(own.entryId));
    if (!entry && g.status !== 'open') return null;
    return { ...(await giveawayOut(ctx, g, event)), mine: entry ? await entryOf(ctx, g, entry, me) : null };
  },
});

async function byToken(ctx: QueryCtx, token: string) {
  const entry = isToken(token)
    ? await ctx.db
        .query('giveawayEntries')
        .withIndex('by_token', (q) => q.eq('shareToken', token))
        .unique()
    : null;
  const g = entry && (await ctx.db.get(entry.giveawayId));
  const event = g && (await ctx.db.get(g.eventId));
  return entry && g && event ? { entry, g, event } : null;
}

async function cardOf(ctx: QueryCtx, event: Doc<'events'>) {
  const [place, city] = await Promise.all([event.placeId ? ctx.db.get(event.placeId) : null, ctx.db.get(event.cityId)]);
  return eventCard(ctx, event, place?.status === 'published' ? place : null, city?.timezone ?? CITY_TZ);
}

/**
 * The page behind a group's link, also where a push leads. First names are for whoever has the link while it is open: a
 * friend sees who asks. What came of it is only for who is in it (`mine`). `elsewhere`: the viewer is in another group.
 */
export const page = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const found = await byToken(ctx, token);
    if (!found) return null;
    const { entry, g, event } = found;
    const me = await authUserId(ctx);
    const own = me && (await memberOf(ctx, g._id, me));
    const mine = !!own && own.entryId === entry._id;
    const view = await entryOf(ctx, g, entry, me);
    return {
      ...(await giveawayOut(ctx, g, event)),
      event: await cardOf(ctx, event),
      cancelled: event.status !== 'published',
      mine,
      entry: mine ? view : null,
      names: g.status === 'open' ? view.people.map((p) => p.name) : [],
      elsewhere: !!own && !mine && (await membersOf(ctx, own.entryId)).length > 1,
      full: view.people.length >= g.maxGroup,
    };
  },
});

/** Pläne: what the viewer is in, soonest first. Whether one is over is the client's call. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const me = await authUserId(ctx);
    if (!me) return [];
    const own = await ctx.db
      .query('giveawayMembers')
      .withIndex('by_user', (q) => q.eq('userId', me))
      .order('desc')
      .take(20);
    const rows = await Promise.all(
      own.map(async (m) => {
        const [entry, g] = await Promise.all([ctx.db.get(m.entryId), ctx.db.get(m.giveawayId)]);
        const event = g && (await ctx.db.get(g.eventId));
        if (!entry || !g || !event || event.status !== 'published' || g.status === 'off') return null;
        return { ...(await giveawayOut(ctx, g, event)), event: await cardOf(ctx, event), entry: await entryOf(ctx, g, entry, me) };
      }),
    );
    return rows.filter((r) => r !== null).sort((a, b) => a.event.startsAt - b.event.startsAt);
  },
});

/** Everything that has to be true of somebody who enters or joins. Each refusal has its own code, so the app can help. */
async function admit(ctx: MutationCtx, g: Giveaway | null, deviceId: string) {
  const user = await requireUser(ctx);
  const event = g && (await ctx.db.get(g.eventId));
  const now = Date.now();
  if (!g || !event || g.status !== 'open' || g.drawAt <= now || event.status !== 'published' || !(await flagOn(ctx, 'giveaways'))) throw new ConvexError('giveaway closed');
  if (!firstName(user.name)) throw new ConvexError('no name'); // the door reads it
  const ages = await agesOf(ctx, g, event);
  const age = ageOf(user, now);
  if (age === undefined) throw new ConvexError('no age');
  if (!fitsAge(ages, age)) throw new ConvexError('age');
  // Who gives it away, and us, who draw it.
  if (user.isAdmin || (await membershipOf(ctx, user._id, g.organizerId))) throw new ConvexError('own team');
  const device = await deviceKey(deviceId);
  if ((await deviceStatus(ctx, device)).banned) throw new ConvexError('device banned');
  const onDevice = await ctx.db
    .query('giveawayMembers')
    .withIndex('by_giveaway_device', (q) => q.eq('giveawayId', g._id).eq('deviceKey', device))
    .take(5);
  if (onDevice.some((m) => m.userId !== user._id)) throw new ConvexError('device used');
  await hit(ctx, `giveaway:${user._id}`, 30, HOUR);
  return { user, event, device, g };
}

/** A place in the draw. Who left again counts too, which errs on the side of closing early. */
async function countIn(ctx: MutationCtx, g: Giveaway) {
  if (!(await tryHit(ctx, `giveawayIn:${g._id}`, MAX_PEOPLE, 60 * DAY))) throw new ConvexError('giveaway full');
}

/** "Mitmachen": the viewer's own entry, made or the one they have. Returns its token, which is also the link for friends. */
export const enter = mutation({
  args: { giveawayId: v.id('giveaways'), deviceId: v.string() }, // deviceId = src/utils/device.ts, as redemptions.claim
  handler: async (ctx, { giveawayId, deviceId }) => {
    const { user, device, g } = await admit(ctx, await ctx.db.get(giveawayId), deviceId);
    const own = await memberOf(ctx, g._id, user._id);
    if (own) return (await ctx.db.get(own.entryId))!.shareToken;
    await countIn(ctx, g);
    const shareToken = newShareToken();
    const entryId = await ctx.db.insert('giveawayEntries', { giveawayId: g._id, shareToken, state: 'in' });
    await ctx.db.insert('giveawayMembers', { giveawayId: g._id, entryId, userId: user._id, deviceKey: device });
    return shareToken;
  },
});

/** Takes one person out; an entry without people is gone. */
async function removeMember(ctx: MutationCtx, m: Member) {
  await ctx.db.delete(m._id);
  if ((await membersOf(ctx, m.entryId)).length === 0) await ctx.db.delete(m.entryId);
}

/** "Ich bin dabei" on a friend's link. Somebody who entered alone moves over; out of another group they go themselves. */
export const join = mutation({
  args: { token: v.string(), deviceId: v.string() },
  handler: async (ctx, { token, deviceId }) => {
    const found = await byToken(ctx, token);
    const { user, event, device, g } = await admit(ctx, found && found.g, deviceId);
    const entry = found!.entry;
    const own = await memberOf(ctx, g._id, user._id);
    if (own?.entryId === entry._id) return;
    const people = await membersOf(ctx, entry._id);
    if (people.length >= g.maxGroup) throw new ConvexError('group full');
    if (own) {
      if ((await membersOf(ctx, own.entryId)).length > 1) throw new ConvexError('other group');
      await removeMember(ctx, own);
    } else await countIn(ctx, g);
    await ctx.db.insert('giveawayMembers', { giveawayId: g._id, entryId: entry._id, userId: user._id, deviceKey: device });
    // Once per person and group: leaving and coming back is no news.
    if (await tryHit(ctx, `giveawayTold:${entry._id}:${user._id}`, 1, 30 * DAY))
      await pushTo(ctx, people.map((m) => m.userId), 'giveaway.joined', { name: firstName(user.name), title: event.title }, pathOf(token), { mail: false });
  },
});

/** "Nicht mehr mitmachen", until the draw. The others stay in. */
export const leave = mutation({
  args: { giveawayId: v.id('giveaways') },
  handler: async (ctx, { giveawayId }) => {
    const user = await requireUser(ctx, true);
    const [g, own] = await Promise.all([ctx.db.get(giveawayId), memberOf(ctx, giveawayId, user._id)]);
    if (!g || !own) return;
    if (g.status !== 'open') throw new ConvexError('giveaway closed');
    await removeMember(ctx, own);
  },
});

/** A winner says whether they come, each for themselves. A yes can be taken back until the door, a no cannot. */
export const answer = mutation({
  args: { giveawayId: v.id('giveaways'), yes: v.boolean() },
  handler: async (ctx, { giveawayId, yes }) => {
    const user = await requireUser(ctx, true);
    const [g, own] = await Promise.all([ctx.db.get(giveawayId), memberOf(ctx, giveawayId, user._id)]);
    const entry = own && (await ctx.db.get(own.entryId));
    if (!g || !own || !entry || (g.status !== 'drawn' && g.status !== 'ended')) throw new ConvexError('giveaway closed');
    if (own.answer === (yes ? 'yes' : 'no')) return;
    if (own.answer === 'no' || own.arrivedAt || !(entry.state === 'won' || (entry.state === 'set' && !yes))) throw new ConvexError('giveaway closed');
    // Between the deadline and the next `tick` it is over for everyone alike.
    if (yes && g.confirmBy !== undefined && g.confirmBy <= Date.now()) throw new ConvexError('too late');
    await ctx.db.patch(own._id, { answer: yes ? 'yes' : 'no' });
    // Between two waves: what just became free moves on at once.
    if (!yes && g.status === 'drawn' && g.confirmBy === undefined) await ctx.db.patch(g._id, { nextAt: Date.now() });
  },
});

// --- The draw ---

/** Everyone in it and every entry with its size, in one read. */
async function entriesOf(ctx: QueryCtx, giveawayId: Id<'giveaways'>) {
  const sizes = new Map<Id<'giveawayEntries'>, number>();
  const people = await ctx.db
    .query('giveawayMembers')
    .withIndex('by_giveaway_user', (q) => q.eq('giveawayId', giveawayId))
    .take(MAX_PEOPLE);
  for (const m of people) sizes.set(m.entryId, (sizes.get(m.entryId) ?? 0) + 1);
  return { entries: [...sizes].map(([id, size]) => ({ id, size })), people };
}

/** Gives out what is free, down the order, and says when to look again. Returns the new winners. */
async function giveOut(ctx: MutationCtx, g: Giveaway, event: Doc<'events'>, free: number, now: number) {
  const until = confirmBy(now, event.startsAt);
  let won: { id: Id<'giveawayEntries'>; size: number }[] = [];
  if (until !== null && free > 0) {
    const [drawn, { entries, people }, ...had] = await Promise.all([
      ctx.db
        .query('giveawayDraws')
        .withIndex('by_giveaway', (q) => q.eq('giveawayId', g._id))
        .first(),
      entriesOf(ctx, g._id),
      inState(ctx, g._id, 'won'),
      inState(ctx, g._id, 'set'),
      inState(ctx, g._id, 'out'),
    ]);
    const size = new Map(entries.map((e) => [e.id, e.size]));
    const done = new Set(had.flat().map((e) => e._id));
    won = fill((drawn?.order ?? []).filter((id) => !done.has(id)).map((id) => ({ id, size: size.get(id) ?? 0 })), free);
    const tz = (await ctx.db.get(event.cityId))?.timezone ?? CITY_TZ;
    for (const w of won) {
      const entry = (await ctx.db.get(w.id))!;
      await ctx.db.patch(w.id, { state: 'won' });
      await pushTo(ctx, people.filter((m) => m.entryId === w.id).map((m) => m.userId), 'giveaway.won', { title: event.title, prize: g.prize, n: w.size, at: until, now, tz }, pathOf(entry.shareToken));
    }
  }
  const next = won.length && until !== null ? until : undefined;
  await ctx.db.patch(g._id, { status: 'drawn', confirmBy: next, nextAt: next ?? lastCall(event.startsAt) });
  return new Set(won.map((w) => w.id));
}

/** The draw itself: the lots of each size balanced, one order for good, the first winners, and everyone hears. */
async function draw(ctx: MutationCtx, g: Giveaway, event: Doc<'events'>, now: number) {
  const { entries } = await entriesOf(ctx, g._id);
  const sizes = entries.map((e) => e.size);
  const weights = balance(g.count, sizes);
  await ctx.db.insert('giveawayDraws', {
    giveawayId: g._id,
    order: drawOrder(entries, weights).map((e) => e.id),
    weights: [...weights].map(([size, weight]) => ({ size, weight, entries: sizes.filter((s) => s === size).length })),
  });
  if (event.giveaway) await ctx.db.patch(event._id, { giveaway: undefined });
  const won = await giveOut(ctx, g, event, g.count, now);
  const lost = entries.filter((e) => !won.has(e.id)).map((e) => e.id);
  if (lost.length) await ctx.scheduler.runAfter(0, internal.giveaways.tellLost, { giveawayId: g._id, entryIds: lost });
}

const TELL = 200;
/** Scheduled by `draw`, then by itself: who was not drawn hears it too, each with the link of their own entry. */
export const tellLost = internalMutation({
  args: { giveawayId: v.id('giveaways'), entryIds: v.array(v.id('giveawayEntries')) },
  returns: v.null(),
  handler: async (ctx, { giveawayId, entryIds }) => {
    const g = await ctx.db.get(giveawayId);
    const event = g && (await ctx.db.get(g.eventId));
    if (!g || !event) return null;
    for (const id of entryIds.slice(0, TELL)) {
      const entry = await ctx.db.get(id);
      if (entry?.state === 'in') await pushTo(ctx, (await membersOf(ctx, id)).map((m) => m.userId), 'giveaway.lost', { title: event.title, extra: g.extra }, pathOf(entry.shareToken), { mail: false });
    }
    if (entryIds.length > TELL) await ctx.scheduler.runAfter(0, internal.giveaways.tellLost, { giveawayId, entryIds: entryIds.slice(TELL) });
    return null;
  },
});

/** A wave is over, or somebody took their yes back: who did not say yes is out, and what is free moves on. */
async function settle(ctx: MutationCtx, g: Giveaway, event: Doc<'events'>, now: number) {
  let taken = 0;
  for (const entry of [...(await inState(ctx, g._id, 'won')), ...(await inState(ctx, g._id, 'set'))]) {
    const members = await membersOf(ctx, entry._id);
    const yes = members.filter((m) => m.answer === 'yes').length;
    // A group that confirmed and shrinks later keeps what is left of it.
    const stays = entry.state === 'set' || keeps(members.length, yes);
    if (stays) taken += yes;
    if (entry.state === 'set') continue;
    await ctx.db.patch(entry._id, { state: stays ? 'set' : 'out' });
    await Promise.all(members.filter((m) => m.answer === undefined).map((m) => ctx.db.patch(m._id, { answer: 'no' })));
  }
  if (now >= lastCall(event.startsAt)) await ctx.db.patch(g._id, { status: 'ended', confirmBy: undefined, nextAt: undefined });
  else await giveOut(ctx, g, event, g.count - taken, now);
}

async function switchOff(ctx: MutationCtx, g: Giveaway) {
  await ctx.db.patch(g._id, { status: 'off', confirmBy: undefined, nextAt: undefined });
  const event = await ctx.db.get(g.eventId);
  if (event?.giveaway) await ctx.db.patch(event._id, { giveaway: undefined });
}

const LATE = 10 * MIN;
/** Every minute (convex/crons.ts): a run of its own (`step`) for each giveaway that is due, so one that fails holds up no other. */
export const tick = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const now = Date.now();
    const due = await ctx.db
      .query('giveaways')
      .withIndex('by_next', (q) => q.gt('nextAt', 0).lte('nextAt', now))
      .take(100);
    for (const g of due) {
      await ctx.scheduler.runAfter(0, internal.giveaways.step, { giveawayId: g._id });
      // Its step failed again and again: this job itself still runs well, so its watch (convex/jobs.ts) says nothing.
      if (now - g.nextAt! > LATE && (await tryHit(ctx, `alert:giveaway:${g._id}`, 1, DAY))) await tellAdmins(ctx, { title: 'Eine Verlosung hängt', body: g.prize }, `/manage/admin/event/${g.eventId}`);
    }
    return null;
  },
});

/** Draws one giveaway that is due, or ends its wave whose time is up. Looks at `nextAt` again: a second run finds nothing to do. */
export const step = internalMutation({
  args: { giveawayId: v.id('giveaways') },
  returns: v.null(),
  handler: async (ctx, { giveawayId }) => {
    const now = Date.now();
    const g = await ctx.db.get(giveawayId);
    if (!g?.nextAt || g.nextAt > now) return null;
    const event = await ctx.db.get(g.eventId);
    if (!event || event.status === 'cancelled') await switchOff(ctx, g);
    // Hidden or back in review: it waits for the event to come back, and ends with it.
    else if (event.status !== 'published') await (now >= lastCall(event.startsAt) ? switchOff(ctx, g) : ctx.db.patch(g._id, { nextAt: now + HOUR }));
    else if (g.status === 'open') await draw(ctx, g, event, now);
    else await settle(ctx, g, event, now);
    return null;
  },
});

/**
 * Called by `eventChanged` (convex/changes.ts) and after a merge: a cancelled event ends its giveaway, one that moves
 * forward pulls the draw with it. Telling people about the change is changes.ts's job (`takingPart`).
 */
export async function giveawayFollows(ctx: MutationCtx, event: Doc<'events'>) {
  const g = await current(ctx, event._id);
  if (!g || g.status === 'ended') return;
  if (event.status === 'cancelled') return switchOff(ctx, g);
  if (g.status === 'open' || g.status === 'review') {
    const latest = latestDraw(event.startsAt);
    if (g.drawAt <= latest) return;
    const drawAt = Math.max(Date.now(), latest);
    await ctx.db.patch(g._id, { drawAt, ...(g.status === 'open' && { nextAt: drawAt }) });
    if (event.giveaway) await ctx.db.patch(event._id, { giveaway: { ...event.giveaway, drawAt } });
    return;
  }
  // Drawn: no deadline may run into the last hours, and a later start leaves more time to move up.
  const end = lastCall(event.startsAt);
  const until = g.confirmBy === undefined ? undefined : Math.min(g.confirmBy, end);
  await ctx.db.patch(g._id, { confirmBy: until, nextAt: until ?? end });
}

/** Who is in for this event and has not lost, for the push about a change (convex/changes.ts). */
export async function takingPart(ctx: QueryCtx, eventId: Id<'events'>) {
  const g = await newest(ctx, eventId);
  if (!g || g.status === 'review' || g.status === 'rejected') return [];
  const [drawn, { people }] = await Promise.all([
    ctx.db
      .query('giveawayDraws')
      .withIndex('by_giveaway', (q) => q.eq('giveawayId', g._id))
      .first(),
    entriesOf(ctx, g._id),
  ]);
  if (!drawn) return people.map((m) => m.userId);
  const winners = new Set([...(await inState(ctx, g._id, 'won')), ...(await inState(ctx, g._id, 'set'))].map((e) => e._id));
  return people.filter((m) => winners.has(m.entryId) && m.answer !== 'no').map((m) => m.userId);
}

/** Moves the giveaway of a merged event to the one that stays; that one's own giveaway wins. */
export async function moveGiveaways(ctx: MutationCtx, from: Doc<'events'>, to: Doc<'events'>) {
  const g = await current(ctx, from._id);
  if (!g) return;
  if (await current(ctx, to._id)) return switchOff(ctx, g);
  await ctx.db.patch(g._id, { eventId: to._id });
  if (from.giveaway) await ctx.db.patch(to._id, { giveaway: from.giveaway });
  await giveawayFollows(ctx, (await ctx.db.get(to._id))!);
}

/** The account goes or was banned: out of every giveaway; a winner's place becomes free. True when some are left. */
export async function leaveGiveaways(ctx: MutationCtx, userId: Id<'users'>, max: number) {
  const rows = await ctx.db
    .query('giveawayMembers')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(max);
  for (const m of rows) {
    const g = await ctx.db.get(m.giveawayId);
    await removeMember(ctx, m);
    if (g?.status === 'drawn' && g.confirmBy === undefined && m.answer === 'yes') await ctx.db.patch(g._id, { nextAt: Date.now() });
  }
  return rows.length === max;
}

// --- The venue's side ---

async function venueEvent(ctx: QueryCtx, organizerId: Id<'organizers'>, eventId: string) {
  const id = ctx.db.normalizeId('events', eventId);
  const event = id && (await ctx.db.get(id));
  if (!event || event.organizerId !== organizerId) throw new ConvexError('not found');
  return event;
}

/**
 * Who may offer one (owner, 2026-12-25): only venues we trust, since we owe people the prize if the venue does not hand
 * it over. A `partner` (set by hand) is live at once, a `trusted` one after our yes, a `new` one not at all. Nobody
 * before the rules people enter under are online (Rechtstexte).
 */
const mayOffer = async (ctx: QueryCtx, who: Awaited<ReturnType<typeof requireRole>>) =>
  (who.asAdmin || trustOf(who.organizer) !== 'new') && !neverOnline('giveaways', (await newestText(ctx, 'giveaways')).version);

/**
 * The giveaway of one of the venue's events. `may`: it can offer one at all. `refused`: our no to the last one, with the reason. How many take part is
 * not told: a low number before the draw only discourages.
 */
export const forVenue = query({
  args: { organizerId: v.string(), eventId: v.string() },
  handler: async (ctx, { organizerId, eventId }) => {
    const who = await gateManager(ctx, organizerId, 'staff');
    const event = await venueEvent(ctx, who.organizer._id, eventId);
    const g = await newest(ctx, event._id);
    const live = g && isCurrent(g) ? g : null;
    return {
      may: await mayOffer(ctx, who),
      event: { _id: event._id, title: event.title, startsAt: event.startsAt, status: event.status, ageMin: (await agesOf(ctx, {}, event)).ageMin },
      giveaway: live && (await giveawayOut(ctx, live, event)),
      refused: g?.status === 'rejected' ? { note: g.note ?? null, was: await giveawayOut(ctx, g, event) } : null,
    };
  },
});

/** "Verlosung starten" (`mayOffer`). Anyone but a partner waits for us first (`review`). */
export const create = mutation({
  args: { organizerId: v.string(), eventId: v.string(), giveaway: NEW },
  handler: async (ctx, { organizerId, eventId, giveaway }) => {
    const who = await gateManager(ctx, organizerId);
    const event = await venueEvent(ctx, who.organizer._id, eventId);
    if (!(await flagOn(ctx, 'giveaways')) || event.status !== 'published' || !(await mayOffer(ctx, who))) throw new ConvexError('bad status');
    if (await current(ctx, event._id)) throw new ConvexError('exists');
    await hit(ctx, `giveawayNew:${who.organizer._id}`, 10, DAY);
    const g = checkGiveaway(giveaway, event.startsAt, Date.now());
    const waits = !who.asAdmin && trustOf(who.organizer) !== 'partner';
    const id = await ctx.db.insert('giveaways', { ...g, eventId: event._id, organizerId: who.organizer._id, status: waits ? 'review' : 'open', ...(!waits && { nextAt: g.drawAt }) });
    if (!waits) await ctx.db.patch(event._id, { giveaway: { prize: g.prize, count: g.count, drawAt: g.drawAt } });
    await audit(ctx, who, 'giveaway.create', { organizerId: who.organizer._id, target: id, detail: `${g.count} ${g.prize}: ${event.title}` });
    return waits ? ('review' as const) : ('open' as const);
  },
});

async function venueGiveaway(ctx: MutationCtx, giveawayId: Id<'giveaways'>, need: 'manager' | 'staff') {
  const g = await ctx.db.get(giveawayId);
  if (!g) throw new ConvexError('not found');
  return { g, who: await requireRole(ctx, g.organizerId, need) };
}

/** More to win, until the draw. Never less: people entered for what was there. */
export const raise = mutation({
  args: { giveawayId: v.id('giveaways'), count: v.number() },
  handler: async (ctx, { giveawayId, count }) => {
    const { g, who } = await venueGiveaway(ctx, giveawayId, 'manager');
    if (g.status !== 'open' || !Number.isInteger(count) || count < g.count || count > MAX_COUNT) throw new ConvexError('bad count');
    await ctx.db.patch(g._id, { count });
    const event = await ctx.db.get(g.eventId);
    if (event?.giveaway) await ctx.db.patch(event._id, { giveaway: { ...event.giveaway, count } });
    await audit(ctx, who, 'giveaway.raise', { organizerId: g.organizerId, target: g._id, detail: String(count) });
  },
});

/** "Verlosung beenden": the venue while nobody has entered; after that only we can, and whoever is in hears it. */
export const stop = mutation({
  args: { giveawayId: v.id('giveaways') },
  handler: async (ctx, { giveawayId }) => {
    const { g, who } = await venueGiveaway(ctx, giveawayId, 'manager');
    if (g.status === 'off' || g.status === 'ended' || g.status === 'rejected') return;
    const { people } = await entriesOf(ctx, g._id);
    if (people.length && !who.user.isAdmin) throw new ConvexError('has entries');
    const event = await ctx.db.get(g.eventId);
    await switchOff(ctx, g);
    await clearClaim(ctx, claimKey('review', g._id));
    if (event) await pushTo(ctx, people.map((m) => m.userId), 'giveaway.off', { title: event.title }, `/e/${event._id}`, { mail: false });
    await audit(ctx, who, 'giveaway.stop', { organizerId: g.organizerId, target: g._id });
  },
});

/** The door's list: only winners who said yes, by entry, with the name on their account. Null before the draw. */
async function doorOf(ctx: QueryCtx, event: Doc<'events'>) {
  const g = await current(ctx, event._id);
  if (!g || (g.status !== 'drawn' && g.status !== 'ended')) return null;
  const groups = await Promise.all(
    (await inState(ctx, g._id, 'set')).map(async (entry) => ({
      _id: entry._id,
      people: await Promise.all(
        (await membersOf(ctx, entry._id)).filter((m) => m.answer === 'yes').map(async (m) => ({ _id: m._id, name: (await ctx.db.get(m.userId))?.name?.trim() || null, arrivedAt: m.arrivedAt ?? null })),
      ),
    })),
  );
  return {
    title: event.title,
    prize: g.prize,
    plus: g.plus ?? null,
    extra: g.extra ?? null,
    done: g.status === 'ended', // before that somebody can still move up
    ageMin: (await agesOf(ctx, g, event)).ageMin,
    groups: groups.filter((x) => x.people.length > 0),
  };
}

export const door = query({
  args: { organizerId: v.string(), eventId: v.string() },
  handler: async (ctx, { organizerId, eventId }) => {
    const { organizer } = await gateManager(ctx, organizerId, 'staff');
    return doorOf(ctx, await venueEvent(ctx, organizer._id, eventId));
  },
});

/** The door lists of the venue's events of the night `now` is in, wherever they are: "Heute", for staff too. */
export const tonight = query({
  args: { organizerId: v.string(), now: v.number() },
  handler: async (ctx, { organizerId, now }) => {
    const { organizer } = await gateManager(ctx, organizerId, 'staff');
    const tz = (await ctx.db.get(organizer.cityId))?.timezone ?? CITY_TZ;
    const near = await ctx.db
      .query('events')
      .withIndex('by_organizer_start', (q) => q.eq('organizerId', organizer._id).gte('startsAt', now - DAY).lt('startsAt', now + DAY))
      .take(50);
    const doors = await Promise.all(
      near.filter((e) => e.status === 'published' && nightOf(e.startsAt, tz) === nightOf(now, tz)).map(async (e) => ({ eventId: e._id, door: await doorOf(ctx, e) })),
    );
    return doors.flatMap(({ eventId, door }) => (door ? [{ eventId, door }] : []));
  },
});

/** "Einlassen", and back when it was the wrong name. */
export const letIn = mutation({
  args: { memberId: v.id('giveawayMembers'), arrived: v.boolean() },
  handler: async (ctx, { memberId, arrived }) => {
    const m = await ctx.db.get(memberId);
    if (!m) throw new ConvexError('not found');
    await venueGiveaway(ctx, m.giveawayId, 'staff');
    const entry = await ctx.db.get(m.entryId);
    if (m.answer !== 'yes' || entry?.state !== 'set') throw new ConvexError('not found');
    await ctx.db.patch(m._id, { arrivedAt: arrived ? (m.arrivedAt ?? Date.now()) : undefined });
  },
});

// --- Us ---

/** What waits for our yes, for the admin inbox (convex/inbox.ts, kind 'giveaway'). */
export async function waitingGiveaways(ctx: QueryCtx, n: number) {
  const rows = await ctx.db
    .query('giveaways')
    .withIndex('by_status', (q) => q.eq('status', 'review'))
    .take(n);
  return (await Promise.all(rows.map(async (g) => ({ g, event: await ctx.db.get(g.eventId) })))).flatMap(({ g, event }) => (event && !event.binnedAt ? [{ g, event }] : [])); // its event in the bin: not now
}

/** Our decision on a venue's giveaway. The venue hears either way, with the event as the thing it is about. */
export const review = mutation({
  args: { id: v.id('giveaways'), accept: v.boolean(), reason: v.optional(v.string()) },
  handler: async (ctx, { id, accept, reason }) => {
    const user = await requireAdmin(ctx);
    const g = await ctx.db.get(id);
    const event = g && (await ctx.db.get(g.eventId));
    if (!g || !event || g.status !== 'review') throw new ConvexError('not found');
    const note = accept ? undefined : checkReason(reason) || undefined;
    if (accept) {
      if (event.status !== 'published') throw new ConvexError('bad status');
      // It waited for us: a draw that is too close by now moves back to a full day from here.
      const drawAt = Math.max(g.drawAt, Date.now() + DAY);
      if (drawAt > latestDraw(event.startsAt)) throw new ConvexError('bad draw time');
      await ctx.db.patch(id, { status: 'open', drawAt, nextAt: drawAt });
      await ctx.db.patch(event._id, { giveaway: { prize: g.prize, count: g.count, drawAt } });
    } else await ctx.db.patch(id, { status: 'rejected', note });
    await clearClaim(ctx, claimKey('review', id));
    await audit(ctx, { user }, `admin.giveaway.${accept ? 'approve' : 'reject'}`, { organizerId: g.organizerId, target: id, detail: event.title });
    await notifyOrganizer(ctx, g.organizerId, { kind: accept ? 'item.approved' : 'item.rejected', target: event._id, targetKind: 'event', title: `Verlosung: ${event.title}`, detail: note });
  },
});

/** Daily (convex/crons.ts): who took part goes 30 days after the event, and the giveaway with them. */
export const cleanup = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const before = Date.now() - KEEP_MS;
    const old = await ctx.db
      .query('giveaways')
      .withIndex('by_creation_time', (q) => q.lt('_creationTime', before))
      .take(200);
    for (const g of old) {
      const event = await ctx.db.get(g.eventId);
      if (event && event.startsAt > before) continue;
      const [members, entries, draws] = await Promise.all([
        ctx.db.query('giveawayMembers').withIndex('by_giveaway_user', (q) => q.eq('giveawayId', g._id)).take(1000),
        ctx.db.query('giveawayEntries').withIndex('by_giveaway_state', (q) => q.eq('giveawayId', g._id)).take(1000),
        ctx.db.query('giveawayDraws').withIndex('by_giveaway', (q) => q.eq('giveawayId', g._id)).take(5),
      ]);
      await Promise.all([...members, ...entries, ...draws].map((row) => ctx.db.delete(row._id)));
      if (members.length < 1000 && entries.length < 1000) await ctx.db.delete(g._id);
      await ctx.scheduler.runAfter(0, internal.giveaways.cleanup, {}); // one per run: a big one fills the transaction
      return null;
    }
    return null;
  },
});
