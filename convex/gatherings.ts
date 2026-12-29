import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { audit, authUserId, optionalUser, requireAdmin } from './lib/access';
import { cityBySlug } from './lib/city';
import { dealAt } from './lib/deals';
import { ADDRESS_KEEP_MS, checkCategory, checkDescription, checkNote, checkRequest, checkTimes, checkTitle, checkWhere, isNews, MAX_REPLIES, PUBLISH_LEAD_MS, publishAfter, replyTally, sees, takesReplies } from './lib/gathering';
import { checkReason } from './lib/manage';
import { claimKey, clearClaim } from './lib/inbox';
import { imageFor } from './lib/images';
import { pushTo } from './lib/notify';
import { checkName, checkToken, newShareToken, PLAN_KEEP_MS, type Viewer } from './lib/plan';
import { caller, countersOf, tryHit, tryHits } from './lib/rateLimit';
import { ageOf, firstName, isAdult } from './lib/social';
import { CITY_TZ, DAY, HOUR, MIN } from './lib/time';
import { isToken } from './lib/token';
import { forget, lookSoon, settle } from './moderation';
import { planDeal } from './plans';

/**
 * Einladungen (docs/tech/INVITATIONS.md): a person starts something themselves (a party at home, a birthday in a Place,
 * football in the park) and invites by link, like a plan. Nobody needs an account: the host is the device that made it,
 * a guest the device that answers. The private address and the names are read only by the host and by guests who said
 * yes (`sees`).
 */

const whereV = v.union(
  v.object({ kind: v.literal('place'), placeId: v.id('places') }),
  v.object({ kind: v.literal('spot'), label: v.string() }),
  v.object({ kind: v.literal('home'), address: v.string() }),
);

type Gathering = Doc<'gatherings'>;

const byToken = (ctx: QueryCtx, token: string) =>
  ctx.db
    .query('gatherings')
    .withIndex('by_token', (q) => q.eq('shareToken', token))
    .unique();

const repliesOf = (ctx: QueryCtx, gatheringId: Id<'gatherings'>) =>
  ctx.db
    .query('gatheringReplies')
    .withIndex('by_gathering_guest', (q) => q.eq('gatheringId', gatheringId))
    .take(MAX_REPLIES);

/** The host: the account or the device that made it. The share token is no proof, every guest has it. */
const hosts = (g: Gathering, { userId, guestToken }: Viewer) => (!!userId && g.hostId === userId) || (!!guestToken && g.hostGuest === guestToken);
const isMine = (reply: Doc<'gatheringReplies'>, { userId, guestToken }: Viewer) => (!!guestToken && reply.guestToken === guestToken) || (!!userId && reply.userId === userId);
/** Taken out by the host (`kick`): by the device, or by the account, so signing in on another device doesn't undo it. */
const isRemoved = (g: Gathering, { userId, guestToken }: Viewer) => (!!guestToken && !!g.removed?.includes(guestToken)) || (!!userId && !!g.removed?.includes(userId));

/** A place must be public; a spot's and a home's words are bounded. Returns what is stored. */
async function whereOf(ctx: QueryCtx, cityId: Id<'cities'>, where: typeof whereV.type): Promise<Gathering['where']> {
  if (where.kind !== 'place') return checkWhere(where) as Gathering['where'];
  const place = await ctx.db.get(where.placeId);
  if (!place || place.status !== 'published' || place.cityId !== cityId) throw new ConvexError('unknown place');
  return where;
}

/** What a push and the "is this news" check call the place: a Place's name, the spot's words, never a home's address. */
async function whereLabel(ctx: QueryCtx, where: Gathering['where']) {
  if (where.kind === 'place') return (await ctx.db.get(where.placeId))?.name ?? '';
  return where.kind === 'spot' ? where.label : '';
}
// Two homes differ by their address, which the label leaves out.
const whereKey = async (ctx: QueryCtx, where: Gathering['where']) => `${where.kind}:${where.kind === 'home' ? (where.address ?? '') : await whereLabel(ctx, where)}`;

/**
 * An invitation as its page and the "Pläne" tab show it. `mine`: the viewer is the host. `my`: the viewer's answer.
 * `people` (yes, maybe, no as first names) and a home's `address` are null for everyone but the host and guests who
 * said yes; `going` (the host and every yes) likewise. `replies`: the host's list with ids, for "Rausnehmen".
 * `deal`: the Place's group deal at that time, as a plan shows it, for the group's tier.
 */
async function view(ctx: QueryCtx, g: Gathering, viewer: Viewer) {
  const [replies, city, host] = await Promise.all([repliesOf(ctx, g._id), ctx.db.get(g.cityId), g.hostId ? ctx.db.get(g.hostId) : null]);
  const mine = hosts(g, viewer);
  const own = replies.find((r) => isMine(r, viewer));
  const removed = isRemoved(g, viewer);
  const may = sees({ mine, answer: own?.answer ?? null, removed });
  const tally = replyTally(replies);
  const place = g.where.kind === 'place' ? await ctx.db.get(g.where.placeId) : null;
  const live = place?.status === 'published' ? place : null;
  const hostAge = host ? ageOf(host, Date.now()) : undefined;
  const deal = live && city ? await dealAt(ctx, live._id, g.startsAt, city.timezone) : null;
  return {
    token: g.shareToken,
    status: g.status,
    mine,
    hostName: g.hostName ?? null,
    // "In mitda zeigen": the host reads where the request stands, everyone else only that it is public.
    publish: mine ? (g.publish ?? null) : g.publish === 'public' ? ('public' as const) : null,
    // The host's own request, to change it, and our reason for a no. The contact never leaves for anyone else.
    request: mine ? (g.publishRequest ?? null) : null,
    publishReply: mine ? (g.publishReply ?? null) : null,
    // What the listing promised: who it is for, how many, and a home's part of town.
    adultsOnly: g.publishRequest?.adultsOnly ?? false,
    seats: g.publishRequest?.maxGuests ?? null,
    district: g.publishRequest?.district ?? null,
    title: g.title,
    note: g.note ?? null,
    category: g.category,
    startsAt: g.startsAt,
    endsAt: g.endsAt ?? null,
    tz: city?.timezone ?? CITY_TZ,
    where:
      g.where.kind === 'place'
        ? { kind: 'place' as const, placeId: g.where.placeId, name: live?.name ?? null, address: live?.address ?? null, lat: live?.lat ?? null, lng: live?.lng ?? null, ...(live ? await imageFor(ctx, live) : { image: null, noImage: false, credit: null, crop: null }) }
        : g.where.kind === 'spot'
          ? { kind: 'spot' as const, label: g.where.label }
          : { kind: 'home' as const, address: may.address ? (g.where.address ?? null) : null },
    my: own?.answer ?? null,
    myName: own?.displayName ?? null,
    removed,
    going: may.names ? tally.going : null,
    people: may.names ? { yes: tally.yes, maybe: tally.maybe, no: tally.no } : null,
    replies: mine ? replies.map((r) => ({ id: r._id, name: r.displayName, answer: r.answer })) : null,
    deal: deal && planDeal(deal, hostAge !== undefined && !isAdult(hostAge) ? hostAge : undefined),
  };
}

/**
 * "Leute einladen": makes the invitation and returns its share token (`/g/<token>`). `guestToken` is the device that
 * makes it, which stays its host without an account. `name`: what the page calls the host; else the account's first name.
 */
export const create = mutation({
  args: {
    citySlug: v.string(),
    title: v.string(),
    category: v.string(),
    note: v.optional(v.string()),
    startsAt: v.number(),
    endsAt: v.optional(v.number()),
    where: whereV,
    guestToken: v.optional(v.string()),
    name: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // No account needed, so a script could mint invitations: per account, else per device with a big cap per IP hash.
    if (!(await tryHits(ctx, await countersOf(await caller(ctx), 'gather', args.guestToken, 10, 10, 300), HOUR))) throw new ConvexError('rate limited');
    const city = await cityBySlug(ctx, args.citySlug);
    if (!city) throw new ConvexError('unknown city');
    const host = await optionalUser(ctx);
    if (!host && args.guestToken === undefined) throw new ConvexError('bad guest token');
    const shareToken = newShareToken();
    await ctx.db.insert('gatherings', {
      cityId: city._id,
      shareToken,
      title: checkTitle(args.title),
      category: checkCategory(args.category),
      note: checkNote(args.note),
      ...checkTimes(args.startsAt, args.endsAt, Date.now()),
      where: await whereOf(ctx, city._id, args.where),
      status: 'open',
      hostId: host?._id,
      hostGuest: args.guestToken === undefined ? undefined : checkToken(args.guestToken),
      hostName: args.name !== undefined ? checkName(args.name) : firstName(host?.name) || undefined,
    });
    return shareToken;
  },
});

/** The invitation page. Token and guest token come from the URL / device: bad values give null, not a throw. */
export const get = query({
  args: { token: v.string(), guestToken: v.optional(v.string()) },
  handler: async (ctx, { token, guestToken }) => {
    const g = isToken(token) ? await byToken(ctx, token) : null;
    return g && view(ctx, g, { userId: await authUserId(ctx), guestToken });
  },
});

/**
 * "Pläne" tab: the invitations the signed-in user hosts or answered, plus the ones this device knows (made or opened;
 * tokens kept locally, so the tab works without an account). Soonest first; whether one is over is the client's call.
 */
export const mine = query({
  args: { tokens: v.array(v.string()), guestToken: v.optional(v.string()) },
  handler: async (ctx, { tokens, guestToken }) => {
    const userId = await authUserId(ctx);
    const [own, answered, local] = await Promise.all([
      userId
        ? ctx.db
            .query('gatherings')
            .withIndex('by_host', (q) => q.eq('hostId', userId))
            .order('desc')
            .take(20)
        : [],
      userId
        ? ctx.db
            .query('gatheringReplies')
            .withIndex('by_user', (q) => q.eq('userId', userId))
            .order('desc')
            .take(40)
        : [],
      Promise.all(tokens.filter(isToken).slice(0, 20).map((tok) => byToken(ctx, tok))),
    ]);
    const joined = await Promise.all(answered.map((r) => ctx.db.get(r.gatheringId)));
    const all = [...new Map([...own, ...joined, ...local].filter((g) => g !== null).map((g) => [g._id, g])).values()].sort((a, b) => b.startsAt - a.startsAt).slice(0, 20).reverse(); // the latest 20, so upcoming ones never drop for past ones
    return Promise.all(all.map((g) => view(ctx, g, { userId, guestToken })));
  },
});

/** The signed-in account told us an age under 18. */
async function saysMinor(ctx: QueryCtx) {
  const user = await optionalUser(ctx);
  const age = user ? ageOf(user, Date.now()) : undefined;
  return age !== undefined && !isAdult(age);
}

/**
 * A guest's answer; sending it again changes it. The host gets one push per guest and day (changes are silent). The
 * host's own device cannot answer: they are in. A guest the host took out is refused like a closed invitation.
 */
export const reply = mutation({
  args: { token: v.string(), guestToken: v.string(), displayName: v.string(), answer: v.union(v.literal('yes'), v.literal('maybe'), v.literal('no')) },
  handler: async (ctx, args) => {
    // Per device and invitation; the IP cap is for a whole flat answering from one Wi-Fi.
    if (!(await tryHits(ctx, await countersOf({ key: (await caller(ctx)).key, user: false }, `gatherReply:${args.token.slice(0, 64)}`, args.guestToken, 0, 20, 200), 10 * MIN))) throw new ConvexError('rate limited');
    const guestToken = checkToken(args.guestToken);
    const displayName = checkName(args.displayName);
    const userId = await authUserId(ctx);
    const g = isToken(args.token) ? await byToken(ctx, args.token) : null;
    if (!g || !takesReplies(g, Date.now()) || isRemoved(g, { userId, guestToken })) throw new ConvexError('invitation closed');
    if (hosts(g, { userId, guestToken })) throw new ConvexError('host');
    // Guests say nothing about their age, but what an account told us counts: a home's address is behind this yes.
    if (args.answer !== 'no' && g.publishRequest?.adultsOnly && (await saysMinor(ctx))) throw new ConvexError('adults only');
    const before = await repliesOf(ctx, g._id);
    const own = before.find((r) => isMine(r, { userId, guestToken }));
    // The seats the host set with the request: a yes more than that is refused, whoever it comes from.
    const seats = g.publishRequest?.maxGuests;
    if (args.answer === 'yes' && own?.answer !== 'yes' && seats !== undefined && before.filter((r) => r.answer === 'yes').length >= seats) throw new ConvexError('invitation full');
    if (own) {
      await ctx.db.patch(own._id, { answer: args.answer, displayName, userId: own.userId ?? userId ?? undefined });
      return;
    }
    if (before.length >= MAX_REPLIES) throw new ConvexError('invitation full');
    await ctx.db.insert('gatheringReplies', { gatheringId: g._id, guestToken, displayName, answer: args.answer, userId: userId ?? undefined });
    // Per invitation too: a guest token costs nothing.
    if (!g.hostId || !(await tryHit(ctx, `gatherTold:${g._id}:${guestToken}`, 1, DAY)) || !(await tryHit(ctx, `gatherTold:${g._id}`, MAX_REPLIES, DAY))) return;
    await pushTo(ctx, [g.hostId], 'gathering.reply', { name: displayName, answer: args.answer, title: g.title }, `/g/${g.shareToken}`);
  },
});

/** A guest takes their answer back (and the app forgets the link). Unknown or the host's own: nothing happens. */
export const leave = mutation({
  args: { token: v.string(), guestToken: v.optional(v.string()) },
  handler: async (ctx, { token, guestToken }) => {
    const viewer = { userId: await authUserId(ctx), guestToken };
    const g = isToken(token) ? await byToken(ctx, token) : null;
    if (!g) return;
    const own = (await repliesOf(ctx, g._id)).filter((r) => isMine(r, viewer));
    await Promise.all(own.map((r) => ctx.db.delete(r._id)));
  },
});

/** The accounts that said yes or maybe: who hears of a change or a cancellation. */
async function coming(ctx: QueryCtx, g: Gathering) {
  return [...new Set((await repliesOf(ctx, g._id)).flatMap((r) => (r.answer !== 'no' && r.userId && r.userId !== g.hostId ? [r.userId] : [])))];
}

async function hosted(ctx: MutationCtx, token: string, guestToken: string | undefined) {
  const g = isToken(token) ? await byToken(ctx, token) : null;
  if (!g || !hosts(g, { userId: await authUserId(ctx), guestToken })) throw new ConvexError('unknown invitation');
  return g;
}

/**
 * The host changes what was asked at the start; only the fields sent change. A start moved by 30 minutes or more, or
 * another place, is told to everyone signed in who said yes or maybe (`isNews`), once per change.
 */
export const update = mutation({
  args: {
    token: v.string(),
    guestToken: v.optional(v.string()),
    title: v.optional(v.string()),
    category: v.optional(v.string()),
    note: v.optional(v.string()),
    startsAt: v.optional(v.number()),
    endsAt: v.optional(v.union(v.number(), v.null())),
    where: v.optional(whereV),
    name: v.optional(v.string()),
    // false: "Nicht mehr zeigen", the request and what came with it are gone. Asking is `requestPublish`.
    askPublic: v.optional(v.literal(false)),
  },
  handler: async (ctx, { token, guestToken, ...args }) => {
    const g = await hosted(ctx, token, guestToken);
    if (g.status !== 'open') throw new ConvexError('invitation closed');
    if (!(await tryHit(ctx, `gatherEdit:${g._id}`, 30, HOUR))) throw new ConvexError('rate limited');
    const startsAt = args.startsAt ?? g.startsAt;
    const endsAt = args.endsAt === null ? undefined : (args.endsAt ?? (args.startsAt === undefined ? g.endsAt : undefined));
    const times = args.startsAt !== undefined || args.endsAt !== undefined ? checkTimes(startsAt, endsAt, Date.now()) : { startsAt, endsAt };
    const where = args.where ? await whereOf(ctx, g.cityId, args.where) : g.where;
    const [whereBefore, whereNow] = await Promise.all([whereKey(ctx, g.where), whereKey(ctx, where)]);
    // What we said yes to was these words at this place: other ones wait for us again.
    const rewritten = (args.title !== undefined && args.title.trim() !== g.title) || (args.note !== undefined && args.note.trim() !== (g.note ?? '')) || whereBefore !== whereNow;
    const publish = publishAfter(g.publish, args.askPublic, rewritten);
    await ctx.db.patch(g._id, {
      ...times,
      where,
      ...(publish !== g.publish && { publish, publishAskedAt: publish === 'asked' ? Date.now() : undefined }),
      ...(publish === undefined && { publishRequest: undefined, publishReply: undefined }),
      ...(args.title !== undefined && { title: checkTitle(args.title) }),
      ...(args.category !== undefined && { category: checkCategory(args.category) }),
      ...(args.note !== undefined && { note: checkNote(args.note) }),
      ...(args.name !== undefined && { hostName: checkName(args.name) }),
    });
    if (publish === undefined) await forget(ctx, g._id);
    else if (publish === 'asked') await lookSoon(ctx, g._id);
    if (!isNews({ startsAt: g.startsAt, where: whereBefore }, { startsAt: times.startsAt, where: whereNow })) return;
    const city = await ctx.db.get(g.cityId);
    await pushTo(ctx, await coming(ctx, g), 'gathering.changed', { title: args.title ?? g.title, at: times.startsAt, now: Date.now(), tz: city?.timezone ?? CITY_TZ, place: (await whereLabel(ctx, where)) || undefined }, `/g/${token}`);
  },
});

/** `byHost`: the push names the host as the one who called it off; else it says only that it is off. */
async function callOff(ctx: MutationCtx, g: Gathering, byHost: boolean) {
  // The address has no use any more.
  await forget(ctx, g._id);
  await ctx.db.patch(g._id, { status: 'cancelled', ...(g.where.kind === 'home' && { where: { kind: 'home' as const } }) });
  const city = await ctx.db.get(g.cityId);
  await pushTo(ctx, await coming(ctx, g), 'gathering.cancelled', { title: g.title, name: byHost ? g.hostName : undefined, at: g.startsAt, now: Date.now(), tz: city?.timezone ?? CITY_TZ }, `/g/${g.shareToken}`);
}

/** "Absagen": the page stays and says so, nobody can answer any more, and everyone signed in who said yes or maybe hears it. */
export const cancel = mutation({
  args: { token: v.string(), guestToken: v.optional(v.string()) },
  handler: async (ctx, { token, guestToken }) => {
    const g = await hosted(ctx, token, guestToken);
    if (g.status === 'cancelled') return;
    await callOff(ctx, g, true);
  },
});

/** Admin inbox, on a report: calls the invitation off as its host would. The guests hear only that it was called off. */
export const adminCancel = mutation({
  args: { id: v.id('gatherings') },
  handler: async (ctx, { id }) => {
    const user = await requireAdmin(ctx);
    const g = await ctx.db.get(id);
    if (!g || g.status === 'cancelled') return;
    await callOff(ctx, g, false);
    await audit(ctx, { user }, 'admin.gathering.cancel', { target: id, detail: g.title });
  },
});

/**
 * "Rausnehmen": the host takes a guest's answer out. That device reads no address and no names again and cannot answer
 * again; nobody is told. It is the host's one tool against a link that went further than it should.
 */
export const kick = mutation({
  args: { token: v.string(), guestToken: v.optional(v.string()), replyId: v.id('gatheringReplies') },
  handler: async (ctx, { token, guestToken, replyId }) => {
    const g = await hosted(ctx, token, guestToken);
    const row = await ctx.db.get(replyId);
    if (!row || row.gatheringId !== g._id) return;
    await ctx.db.delete(row._id);
    await ctx.db.patch(g._id, { removed: [...new Set([...(g.removed ?? []), row.guestToken, ...(row.userId ? [row.userId] : [])])].slice(-MAX_REPLIES) });
  },
});

/**
 * Entdecken: the invitations we said yes to (`publish: 'public'`) that start in the window, soonest first. What the
 * link's page tells someone who has not answered, and no more: never a home's address, no names but the host's.
 */
export const open = query({
  args: { citySlug: v.string(), from: v.number(), to: v.number() },
  handler: async (ctx, { citySlug, from, to }) => {
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return [];
    const found = await ctx.db
      .query('gatherings')
      .withIndex('by_city_publish', (q) => q.eq('cityId', city._id).eq('publish', 'public').gte('startsAt', from).lt('startsAt', to))
      .take(60);
    return Promise.all(
      found
        .filter((g) => g.status === 'open')
        .slice(0, 20)
        .map(async (g) => ({
          token: g.shareToken,
          title: g.title,
          category: g.category,
          startsAt: g.startsAt,
          hostName: g.hostName ?? null,
          kind: g.where.kind,
          // A home is its part of town here, never more.
          place: (await whereLabel(ctx, g.where)) || g.publishRequest?.district || null,
          adultsOnly: g.publishRequest?.adultsOnly ?? false,
        })),
    );
  },
});

/**
 * "In Entdecken zeigen" (docs/tech/INVITATIONS.md): the host of an invitation that exists hands us what a public listing
 * needs (its name, what it is about, when it ends, how many and who may come, a home's part of town) and how we reach
 * them. It waits for our yes (`reviewPublish`); sent again it replaces the request and waits again. Not for something
 * that starts within `PUBLISH_LEAD_MS`: we could not answer in time.
 */
export const requestPublish = mutation({
  args: {
    token: v.string(),
    guestToken: v.optional(v.string()),
    title: v.string(),
    description: v.string(),
    endsAt: v.number(),
    district: v.optional(v.string()),
    maxGuests: v.number(),
    adultsOnly: v.boolean(),
    homeConsent: v.optional(v.boolean()),
    hostAdult: v.boolean(),
    contact: v.object({ name: v.string(), email: v.string(), phone: v.optional(v.string()) }),
  },
  handler: async (ctx, { token, guestToken, title, description, endsAt, ...request }) => {
    const g = await hosted(ctx, token, guestToken);
    const now = Date.now();
    if (g.status !== 'open') throw new ConvexError('invitation closed');
    if (g.startsAt - now < PUBLISH_LEAD_MS) throw new ConvexError('too late');
    if (await saysMinor(ctx)) throw new ConvexError('adults only');
    if (!(await tryHit(ctx, `gatherAsk:${g._id}`, 5, DAY))) throw new ConvexError('rate limited');
    await ctx.db.patch(g._id, {
      title: checkTitle(title),
      note: checkDescription(description),
      ...checkTimes(g.startsAt, endsAt, now),
      publish: 'asked',
      publishAskedAt: now,
      publishRequest: checkRequest(request, g.where.kind === 'home', now),
      publishReply: undefined,
    });
    await lookSoon(ctx, g._id); // the model's word for our card (convex/moderation.ts); we decide with or without it
  },
});

/**
 * The admin inbox's decision on "In mitda zeigen" (convex/inbox.ts, kind 'gathering'): yes lists it in Entdecken, no
 * leaves it an invitation by link. The host hears either way.
 */
export const reviewPublish = mutation({
  // `reason`: our words to the host when we say no; their page shows them.
  args: { id: v.id('gatherings'), accept: v.boolean(), reason: v.optional(v.string()) },
  handler: async (ctx, { id, accept, reason }) => {
    const user = await requireAdmin(ctx);
    const g = await ctx.db.get(id);
    if (!g || g.publish !== 'asked') throw new ConvexError('not found');
    await ctx.db.patch(id, { publish: accept ? 'public' : 'declined', publishAskedAt: undefined, publishReply: accept ? undefined : checkReason(reason ?? '') || undefined });
    await settle(ctx, id, accept, user._id);
    await clearClaim(ctx, claimKey('review', id));
    await audit(ctx, { user }, `admin.gathering.${accept ? 'publish' : 'decline'}`, { target: id, detail: g.title });
    if (g.hostId) await pushTo(ctx, [g.hostId], accept ? 'gathering.published' : 'gathering.declined', { title: g.title }, `/g/${g.shareToken}`);
  },
});

/**
 * Daily (convex/crons.ts): a private address goes two days after the start (`ADDRESS_KEEP_MS`), the invitation with its
 * replies 90 days after (`PLAN_KEEP_MS`, as a plan).
 */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    // The window is the days since the last run, with a day to spare: an address is checked more than once, never missed.
    const recent = await ctx.db
      .query('gatherings')
      .withIndex('by_starts', (q) => q.gt('startsAt', now - ADDRESS_KEEP_MS - 3 * DAY).lt('startsAt', now - ADDRESS_KEEP_MS))
      .take(200);
    await Promise.all(recent.filter((g) => g.where.kind === 'home' && g.where.address !== undefined).map((g) => ctx.db.patch(g._id, { where: { kind: 'home' as const } })));
    // The contact a request came with has no use after the evening either.
    await Promise.all(recent.filter((g) => g.publishRequest?.contact).map((g) => ctx.db.patch(g._id, { publishRequest: { ...g.publishRequest!, contact: undefined } })));
    const old = await ctx.db
      .query('gatherings')
      .withIndex('by_starts', (q) => q.lt('startsAt', now - PLAN_KEEP_MS))
      .take(50);
    await Promise.all(
      old.map(async (g) => {
        const replies = await repliesOf(ctx, g._id);
        await Promise.all([...replies.map((r) => ctx.db.delete(r._id)), forget(ctx, g._id), ctx.db.delete(g._id)]);
      }),
    );
    if (old.length === 50) await ctx.scheduler.runAfter(0, internal.gatherings.cleanup, {});
  },
});
