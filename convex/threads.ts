// Conversations between a venue and us (docs/tech/ADMIN.md "Conversations"): reading, writing, unread counters and the
// push + mail fan-out of every new message. Writing goes through lib/thread.ts `post`; mail replies come in via inbound.ts.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import { internalAction, internalMutation, mutation, query } from './_generated/server';
import { audit, gateManager, membershipOf, requireAdmin, requireUser } from './lib/access';
import { mailOf } from './lib/address';
import { env } from './lib/env';
import { CONTACT, conversationMail } from './lib/mail';
import { adminIds, langOf, notifyOrganizer, notifyUser, type Lang } from './lib/notify';
import { hit } from './lib/rateLimit';
import { BODY_MAX, cap, CHOICES_MAX, PHOTOS_MAX, subjectOf } from './lib/reply';
import { mailTo } from './lib/send';
import { post, threadFor, type About, moveTo } from './lib/thread';
import { HOUR } from './lib/time';
import { cached } from './lib/cache';
import { freshUpload, imageFor } from './lib/images';
import { claimKey, clearClaim } from './lib/inbox';
import { isEmail, normalEmail } from './lib/loginCode';
import { removeMailsOf, worst } from './mails';
import { blocksOf, formatted, textOf } from './lib/marks';

const PAGE = 50; // messages per read, newest; `before` pages further back
const SENDS_PER_HOUR = 30; // per venue (or request): one account must not flood the inbox
const BATCH = 100; // messages deleted in one transaction, each with its files and mails
const KINDS = ['event', 'deal', 'series', 'place', 'request'];
const CHOICE_MAX = 40; // characters
const SUBJECT_MAX = 200;

const about = v.optional(v.object({ kind: v.string(), id: v.string(), title: v.string() }));
const photos = v.optional(v.array(v.id('_storage')));

/** Body as typed: line breaks kept, outer whitespace off, at most 4000 characters; empty only beside photos. */
function bodyOf(raw: string, withPhotos = false) {
  const body = raw.replace(/\r\n?/g, '\n').trim();
  if ((!body && !withPhotos) || body.length > BODY_MAX) throw new ConvexError('bad body');
  return body;
}

/** Uploaded photos as a message's attachments: pictures we draw, at most 5 MB, uploaded within the day, at most 10. */
async function photosOf(ctx: MutationCtx, ids: Id<'_storage'>[] | undefined) {
  if (!ids?.length) return undefined;
  if (ids.length > PHOTOS_MAX || new Set(ids).size !== ids.length) throw new ConvexError('bad photos');
  return Promise.all(
    ids.map(async (storageId, i) => {
      const file = await freshUpload(ctx, storageId);
      if (!file) throw new ConvexError('bad photos');
      const type = file.contentType!;
      return { storageId, name: `Foto ${i + 1}.${type.split('/')[1]}`, type, size: file.size };
    }),
  );
}

/** Tap answers for the venue: 1–4 distinct texts of at most 40 characters. */
function choicesOf(raw: string[] | undefined) {
  if (!raw?.length) return undefined;
  const choices = [...new Set(raw.map((c) => c.trim()).filter(Boolean))];
  if (choices.length === 0 || choices.length > CHOICES_MAX || choices.some((c) => c.length > CHOICE_MAX)) throw new ConvexError('bad choices');
  return choices;
}

/**
 * A message's item as a card: an event's or place's picture and an event's start. Gone, unknown, or neither public nor
 * the thread venue's own (an id typed into a message must not show another venue's draft): the title only.
 */
async function aboutCard(ctx: QueryCtx, thread: Doc<'threads'>, a: NonNullable<Doc<'messages'>['about']>) {
  const shows = (doc: { status: string; organizerId?: Id<'organizers'> }) => (doc.status !== 'draft' && doc.status !== 'hidden') || (!!thread.organizerId && doc.organizerId === thread.organizerId);
  if (a.kind === 'event') {
    const id = ctx.db.normalizeId('events', a.id);
    const event = id && (await ctx.db.get(id));
    if (!event || !shows(event)) return a;
    const place = event.placeId ? await ctx.db.get(event.placeId) : null;
    return { ...a, image: (await imageFor(ctx, event, place)).image, at: event.startsAt };
  }
  if (a.kind === 'place') {
    const id = ctx.db.normalizeId('places', a.id);
    const place = id && (await ctx.db.get(id));
    return place && shows(place) ? { ...a, image: (await imageFor(ctx, place)).image } : a;
  }
  return a;
}

/** "Felix" for "Felix Muster": a venue sees which of us wrote by first name, as on "Was kostet mitda?". */
const firstName = (name: string | undefined) => name?.trim().split(/\s+/)[0] || undefined;

/** What a notice or mail says for a message: its first line, or that it is photos. */
const summary = (m: Pick<Doc<'messages'>, 'body' | 'attachments'>) => firstLine(m.body) || (m.attachments?.length === 1 ? 'Ein Foto' : `${m.attachments?.length ?? 0} Fotos`);

function aboutOf(a: About | undefined) {
  if (!a) return undefined;
  if (!KINDS.includes(a.kind) || !a.id || a.id.length > 64 || !a.title.trim()) throw new ConvexError('bad about');
  return { kind: a.kind, id: a.id, title: cap(a.title.trim(), 200) };
}

const firstLine = (body: string) => cap(body.split('\n').find((l) => l.trim())?.trim() ?? '', 140);

/** A page of a thread's messages, oldest first. Admins also see who of us wrote and the full mail text. */
async function page(ctx: QueryCtx, thread: Doc<'threads'> | null, before: number | undefined, admin: boolean) {
  if (!thread) return { thread: null, messages: [], more: false };
  const rows = await ctx.db
    .query('messages')
    .withIndex('by_thread', (q) => (before === undefined ? q.eq('threadId', thread._id) : q.eq('threadId', thread._id).lt('_creationTime', before)))
    .order('desc')
    .take(PAGE + 1);
  const shown = rows.slice(0, PAGE).reverse();
  const get = cached(ctx);
  const [names, files, mails, cards] = await Promise.all([
    Promise.all(shown.map(async (m) => (await get(m.userId))?.name)),
    // A mail's files, as links into our storage.
    Promise.all(shown.map((m) => m.attachments && Promise.all(m.attachments.map(async (a) => ({ name: a.name, type: a.type, size: a.size, url: await ctx.storage.getUrl(a.storageId) }))))),
    // Whether our words arrived by mail (convex/mails.ts), for us only; gone with the mail's row after 30 days.
    Promise.all(shown.map(async (m) => (admin && m.from !== 'venue' ? worst(await ctx.db.query('mails').withIndex('by_message', (q) => q.eq('messageId', m._id)).take(50)) : undefined))),
    Promise.all(shown.map((m) => (m.about ? aboutCard(ctx, thread, m.about) : undefined))),
  ]);
  const messages = shown.map((m, i) => ({
    _id: m._id,
    _creationTime: m._creationTime,
    from: m.from,
    via: m.via,
    body: m.body,
    about: cards[i],
    attachments: files[i],
    subject: m.subject,
    rich: m.rich,
    choices: m.choices,
    // A venue sees which of us wrote by first name only (older builds show "mitda" whatever comes).
    author: admin || m.from === 'venue' ? names[i] : firstName(names[i]),
    ...(admin ? { raw: m.raw, sender: m.sender, mail: mails[i] } : {}),
  }));
  const { _id, lastAt, lastFrom, adminUnread, venueUnread } = thread;
  // `seen`: the other side has read everything the viewer's side wrote (its counter is back at 0).
  return { thread: { _id, lastAt, lastFrom, unread: admin ? adminUnread : venueUnread, seen: (admin ? venueUnread : adminUnread) === 0 }, messages, more: rows.length > PAGE };
}

const byOrganizer = (ctx: QueryCtx, organizerId: Id<'organizers'>) =>
  ctx.db
    .query('threads')
    .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
    .first();
const byRequest = (ctx: QueryCtx, requestId: Id<'requests'>) =>
  ctx.db
    .query('threads')
    .withIndex('by_request', (q) => q.eq('requestId', requestId))
    .first();

/**
 * A conversation goes for good: its messages with their files, what we noted about the mails that carried them, the
 * mails that came in for it, who has it open. A batch at a time; true while something is left. Only for one that is a
 * person's alone (`requestThread`): never call it on a venue's or a mail contact's.
 */
export async function removeThread(ctx: MutationCtx, threadId: Id<'threads'>) {
  const [messages, inbound] = await Promise.all([
    ctx.db.query('messages').withIndex('by_thread', (q) => q.eq('threadId', threadId)).take(BATCH),
    ctx.db.query('inboundMail').withIndex('by_thread', (q) => q.eq('threadId', threadId)).take(BATCH),
  ]);
  for (const m of messages) {
    await Promise.all((m.attachments ?? []).map((a) => ctx.storage.delete(a.storageId)));
    await removeMailsOf(ctx, m._id);
    await ctx.db.delete(m._id);
  }
  for (const m of inbound) {
    await clearClaim(ctx, claimKey('mail', m._id));
    await ctx.db.delete(m._id);
  }
  if (messages.length === BATCH || inbound.length === BATCH) return true;
  await clearClaim(ctx, claimKey('message', threadId));
  if (await ctx.db.get(threadId)) await ctx.db.delete(threadId);
  return false;
}

/** The conversation about a request while it is only that: not a venue's by now, nor one an address (Akquise's) is kept for. */
export async function requestThread(ctx: QueryCtx, requestId: Id<'requests'>) {
  const thread = await byRequest(ctx, requestId);
  return thread && !thread.organizerId && !thread.email ? thread._id : null;
}

/** `removeThread` for a request that goes (requests.ts), batch after batch. */
export const sweepThread = internalMutation({
  args: { threadId: v.id('threads') },
  returns: v.null(),
  handler: async (ctx, { threadId }) => {
    if (await removeThread(ctx, threadId)) await ctx.scheduler.runAfter(0, internal.threads.sweepThread, { threadId });
    return null;
  },
});

// --- Venue side ---

/** The venue's conversation, oldest first (the newest 50; `before` = the oldest shown `_creationTime` for more). Marks nothing. */
export const mine = query({
  args: { organizerId: v.string(), before: v.optional(v.number()) },
  handler: async (ctx, { organizerId, before }) => {
    const { organizer } = await gateManager(ctx, organizerId);
    return page(ctx, await byOrganizer(ctx, organizer._id), before, false);
  },
});

/** Unread messages from us, for a badge. */
export const unread = query({
  args: { organizerId: v.string() },
  returns: v.number(),
  handler: async (ctx, { organizerId }) => {
    const { organizer } = await gateManager(ctx, organizerId);
    return (await byOrganizer(ctx, organizer._id))?.venueUnread ?? 0;
  },
});

/** The venue opened its conversation. An admin acting as the venue leaves its counter alone. */
export const read = mutation({
  args: { organizerId: v.string() },
  returns: v.null(),
  handler: async (ctx, { organizerId }) => {
    const access = await gateManager(ctx, organizerId);
    const thread = await byOrganizer(ctx, access.organizer._id);
    if (thread && thread.venueUnread > 0 && !access.asAdmin) await ctx.db.patch(thread._id, { venueUnread: 0 });
    return null;
  },
});

/** The venue writes to us (also the first message: "Frag uns"). An admin acting as the venue writes as us. */
export const send = mutation({
  // `photos`: uploads (api.manage.generateImageUploadUrl); the body may then be empty.
  args: { organizerId: v.string(), body: v.string(), about, photos },
  handler: async (ctx, args): Promise<Id<'messages'>> => {
    const access = await gateManager(ctx, args.organizerId);
    const body = bodyOf(args.body, !!args.photos?.length);
    const attachments = await photosOf(ctx, args.photos);
    const thread = await threadFor(ctx, { organizerId: access.organizer._id });
    if (access.asAdmin) return adminPost(ctx, access.user, thread, { body, about: aboutOf(args.about), attachments });
    await hit(ctx, `msg:${access.organizer._id}`, SENDS_PER_HOUR, HOUR);
    return post(ctx, thread, { from: 'venue', body, userId: access.user._id, about: aboutOf(args.about), attachments });
  },
});

/** The caller's own request, before it is a venue. */
async function ownRequest(ctx: QueryCtx, requestId: string) {
  const user = await requireUser(ctx);
  const id = ctx.db.normalizeId('requests', requestId);
  const request = id ? await ctx.db.get(id) : null;
  if (!request || request.userId !== user._id) throw new ConvexError('forbidden');
  return { user, request };
}

/** Once approved, the conversation is the venue's: only its owners and managers go on, whoever sent the request. */
async function stillTheirs(ctx: QueryCtx, user: Doc<'users'>, request: Doc<'requests'>, thread: Doc<'threads'> | null) {
  if (request.status !== 'approved') return true;
  const membership = thread?.organizerId && (await membershipOf(ctx, user._id, thread.organizerId));
  return !!membership && membership.role !== 'staff';
}

/** A requester's conversation about its request, as `mine`. */
export const forRequest = query({
  args: { requestId: v.string(), before: v.optional(v.number()) },
  handler: async (ctx, { requestId, before }) => {
    const { user, request } = await ownRequest(ctx, requestId);
    const thread = await byRequest(ctx, request._id);
    return page(ctx, (await stillTheirs(ctx, user, request, thread)) ? thread : null, before, false);
  },
});

/** A requester writes to us about its request. */
export const sendForRequest = mutation({
  args: { requestId: v.string(), body: v.string() },
  handler: async (ctx, args): Promise<Id<'messages'>> => {
    const { user, request } = await ownRequest(ctx, args.requestId);
    const body = bodyOf(args.body);
    if (!(await stillTheirs(ctx, user, request, await byRequest(ctx, request._id)))) throw new ConvexError('forbidden');
    await hit(ctx, `msg:${user._id}`, SENDS_PER_HOUR, HOUR); // per person: a new request must not start it over
    return post(ctx, await threadFor(ctx, { requestId: request._id }), { from: 'venue', body, userId: user._id });
  },
});

// --- Admin side ---

type Ours = { body: string; about?: About; attachments?: Doc<'messages'>['attachments']; choices?: string[]; plain?: boolean; subject?: string };

async function adminPost(ctx: MutationCtx, user: Doc<'users'>, thread: Doc<'threads'>, typed: Ours) {
  // What we type may carry marks (lib/marks.ts). The message keeps the formatting as blocks and its body without the
  // marks, so a build that draws only the body, a notice and the mail's text part read clean words.
  const blocks = blocksOf(typed.body);
  const m = formatted(blocks) ? { ...typed, body: textOf(blocks), rich: blocks } : typed;
  const id = await post(ctx, thread, { from: 'admin', userId: user._id, ...m });
  await ctx.db.patch(thread._id, { adminUnread: 0 }); // answering reads it
  await audit(ctx, { user, asAdmin: true }, 'admin.message.send', { organizerId: thread.organizerId, target: thread._id, detail: summary(m) });
  return id;
}

const target = { threadId: v.optional(v.string()), organizerId: v.optional(v.string()), requestId: v.optional(v.string()) };
type Target = { threadId?: string; organizerId?: string; requestId?: string };

/** What a thread belongs to: a venue, a request that is not a venue yet, or someone who mailed our contact address. */
type Of = { organizerId: Id<'organizers'> } | { requestId: Id<'requests'> } | { email: string };
const ofThread = (t: Doc<'threads'>): Of => (t.organizerId ? { organizerId: t.organizerId } : t.requestId ? { requestId: t.requestId } : { email: t.email! });

/** Exactly one of threadId / organizerId / requestId → the thread (null: none yet) and what it belongs to. */
async function resolve(ctx: QueryCtx, t: Target): Promise<{ thread: Doc<'threads'> | null; of: Of }> {
  if ([t.threadId, t.organizerId, t.requestId].filter(Boolean).length !== 1) throw new ConvexError('bad target');
  if (t.threadId) {
    const id = ctx.db.normalizeId('threads', t.threadId);
    const thread = id ? await ctx.db.get(id) : null;
    if (!thread) throw new ConvexError('not found');
    return { thread, of: ofThread(thread) };
  }
  if (t.organizerId) {
    const id = ctx.db.normalizeId('organizers', t.organizerId);
    if (!id || !(await ctx.db.get(id))) throw new ConvexError('not found');
    return { thread: await byOrganizer(ctx, id), of: { organizerId: id } };
  }
  const id = ctx.db.normalizeId('requests', t.requestId!);
  if (!id || !(await ctx.db.get(id))) throw new ConvexError('not found');
  return { thread: await byRequest(ctx, id), of: { requestId: id } };
}

/** In lower case, as `threads.email` is, so one mailbox gets one mail. */
const addressFor = async (ctx: QueryCtx, userId: Id<'users'>) => (await mailOf(ctx, userId))?.toLowerCase() ?? null;

/** Who a message to this venue (or requester) reaches by mail: owners and managers at the address their sign-in proved (lib/address.ts), or the request's address. */
async function recipients(ctx: QueryCtx, of: Of) {
  if ('organizerId' in of) {
    const members = await ctx.db
      .query('memberships')
      .withIndex('by_organizer', (q) => q.eq('organizerId', of.organizerId))
      .take(200);
    return Promise.all(
      members
        .filter((m) => m.role !== 'staff')
        .map(async (m) => ({ userId: m.userId as Id<'users'> | undefined, role: m.role as string, name: (await ctx.db.get(m.userId))?.name, email: await addressFor(ctx, m.userId) })),
    );
  }
  if ('email' in of) return [{ userId: undefined, role: 'contact', name: undefined, email: of.email }];
  const request = await ctx.db.get(of.requestId);
  if (!request) return [];
  const email = request.userId ? await addressFor(ctx, request.userId) : (request.email ?? null);
  return [{ userId: request.userId, role: 'requester', name: request.contactName, email }];
}

const nameOf = async (ctx: QueryCtx, of: Of) =>
  'email' in of ? of.email : 'organizerId' in of ? (await ctx.db.get(of.organizerId))?.name : (await ctx.db.get(of.requestId))?.venueName;

/** The Place whose case in Akquise holds this address (convex/outreach.ts `mail`, `keep`), for the link from its mails. */
async function outreachOf(ctx: QueryCtx, email: string | undefined) {
  const row = email ? await ctx.db.query('outreach').withIndex('by_email', (q) => q.eq('email', email)).first() : null;
  const place = row && (await ctx.db.get(row.placeId));
  return place ? { placeId: place._id, name: place.name } : undefined;
}

/**
 * A conversation for the admin area: by venue, request or thread id (exactly one). `reach` says how our messages
 * arrive: 'mail' if anyone it goes to has an address ("erreicht per Mail"), else 'app' ("nur in der App").
 */
export const adminGet = query({
  args: { ...target, before: v.optional(v.number()) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    // A card can still be open on a conversation that was just moved onto a venue (and merged away): empty, not an error.
    const found = await resolve(ctx, args).catch((e) => (args.threadId ? null : Promise.reject(e)));
    if (!found) return { ...(await page(ctx, null, undefined, true)), organizerId: undefined, requestId: undefined, email: undefined, outreach: undefined, name: '', venue: null, members: [], reach: 'app' as const, replyByMail: !!env.REPLY_DOMAIN };
    const { thread, of } = found;
    const people = await recipients(ctx, of);
    return {
      ...(await page(ctx, thread, args.before, true)),
      organizerId: 'organizerId' in of ? of.organizerId : undefined,
      requestId: 'requestId' in of ? of.requestId : undefined,
      email: 'email' in of ? of.email : undefined, // a mail contact: our answer goes out by mail only
      outreach: await outreachOf(ctx, thread?.email), // the Place in Akquise this address belongs to
      name: (await nameOf(ctx, of)) ?? '',
      venue: 'organizerId' in of ? await venueImage(ctx, of.organizerId) : null,
      members: people.map((p) => ({ userId: p.userId, name: p.name, role: p.role, mail: !!p.email })),
      reach: people.some((p) => p.email) ? ('mail' as const) : ('app' as const),
      replyByMail: !!env.REPLY_DOMAIN,
    };
  },
});

/**
 * Files a conversation under a venue: a mail contact that turns out to be one, or a requester's. The venue's own
 * conversation takes the messages (lib/thread.ts `moveTo`). Returns the conversation the messages are in now.
 */
export const adminMove = mutation({
  args: { threadId: v.id('threads'), organizerId: v.id('organizers') },
  handler: async (ctx, { threadId, organizerId }): Promise<Id<'threads'>> => {
    const user = await requireAdmin(ctx);
    const from = await ctx.db.get(threadId);
    if (!from || !(await ctx.db.get(organizerId))) throw new ConvexError('not found');
    if (from.organizerId) throw new ConvexError('bad target'); // a venue's own conversation stays where it is
    await clearClaim(ctx, claimKey('message', from._id));
    const into = await moveTo(ctx, from, organizerId);
    await audit(ctx, { user, asAdmin: true }, 'admin.thread.move', { organizerId, target: into });
    return into;
  },
});

/** We write to a venue or requester; the conversation is created if there is none. */
export const adminSend = mutation({
  // `choices`: tap answers the venue gets under this message; `photos`: uploads, the body may then be empty.
  // `plain`: the mail goes out as a plain letter with the writer's signature, not the branded poster.
  args: { ...target, body: v.string(), about, photos, choices: v.optional(v.array(v.string())), plain: v.optional(v.boolean()) },
  handler: async (ctx, args): Promise<Id<'messages'>> => {
    const user = await requireAdmin(ctx);
    const body = bodyOf(args.body, !!args.photos?.length);
    const attachments = await photosOf(ctx, args.photos);
    const { thread, of } = await resolve(ctx, args);
    const target = thread ?? (await threadFor(ctx, of));
    await clearClaim(ctx, claimKey('message', target._id)); // answered: the inbox card is free again
    return adminPost(ctx, user, target, { body, about: aboutOf(args.about), attachments, choices: choicesOf(args.choices), ...(args.plain && { plain: true }) });
  },
});

/**
 * "Neue Mail": we write first to any address (a business that is not on mitda yet). The address gets a mail
 * contact's conversation, or the one it already has, and its replies come back there. `subject`: the mail's own.
 */
export const adminStart = mutation({
  args: { email: v.string(), subject: v.string(), body: v.string(), plain: v.optional(v.boolean()) },
  handler: async (ctx, args): Promise<Id<'threads'>> => (await startMail(ctx, await requireAdmin(ctx), args)).threadId,
});

/** `adminStart`'s work, also for Akquise's mail to a Place (convex/outreach.ts `mail`). Returns the address as kept. */
export async function startMail(ctx: MutationCtx, user: Doc<'users'>, args: { email: string; subject: string; body: string; plain?: boolean }) {
  const email = normalEmail(args.email);
  // Our own addresses would answer themselves.
  if (!isEmail(email) || (env.REPLY_DOMAIN && email.endsWith(`@${env.REPLY_DOMAIN}`)) || [env.AUTH_EMAIL_FROM, env.OUTREACH_FROM].some((own) => own.toLowerCase().includes(email))) throw new ConvexError('bad email');
  const subject = args.subject.replace(/\s+/g, ' ').trim();
  if (!subject || subject.length > SUBJECT_MAX) throw new ConvexError('bad subject');
  const body = bodyOf(args.body);
  await hit(ctx, `start:${user._id}`, SENDS_PER_HOUR, HOUR);
  const thread = await threadFor(ctx, { email });
  await clearClaim(ctx, claimKey('message', thread._id));
  await adminPost(ctx, user, thread, { body, subject, ...(args.plain && { plain: true }) });
  return { threadId: thread._id, email };
}

export const adminRead = mutation({
  // `done`: "Ohne Antwort erledigt" in the inbox. A conversation without a venue page (a mail contact, a requester) is
  // only read that way or by answering: merely opening it must not take it out of the inbox, whatever a client sends.
  // `unread`: "Ungelesen" on the desk's list: it comes back as open, as if the venue had just written.
  args: { threadId: v.id('threads'), done: v.optional(v.boolean()), unread: v.optional(v.boolean()) },
  returns: v.null(),
  handler: async (ctx, { threadId, done, unread }) => {
    await requireAdmin(ctx);
    const thread = await ctx.db.get(threadId);
    if (thread && unread && thread.adminUnread === 0) await ctx.db.patch(threadId, { adminUnread: 1 });
    else if (thread && !unread && thread.adminUnread > 0 && (done || thread.organizerId)) await ctx.db.patch(threadId, { adminUnread: 0 });
    return null;
  },
});

/** A venue's picture for the desk: its first place's. */
async function venueImage(ctx: QueryCtx, organizerId: Id<'organizers'> | undefined) {
  if (!organizerId) return null;
  const place = await ctx.db
    .query('places')
    .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
    .filter((q) => q.eq(q.field('binnedAt'), undefined))
    .first();
  return place ? { placeId: place._id, image: (await imageFor(ctx, place)).image } : null;
}

/**
 * The desk's conversations, newest first. `filter`: 'open' = the venue wrote and none of us answered or marked it done
 * (the default; `unreadOnly` is its older name), 'mail' = people who mailed our contact address, 'all'.
 */
export const adminList = query({
  args: { unreadOnly: v.optional(v.boolean()), filter: v.optional(v.union(v.literal('open'), v.literal('all'), v.literal('mail'))) },
  handler: async (ctx, { unreadOnly, filter = unreadOnly === false ? 'all' : 'open' }) => {
    await requireAdmin(ctx);
    // shortcut: the 200 threads with the newest message (or 200 unread); 'mail' filters those, so older mail threads wait
    const rows = (
      await (filter === 'open' ? ctx.db.query('threads').withIndex('by_admin_unread', (q) => q.gt('adminUnread', 0)) : ctx.db.query('threads').withIndex('by_last').order('desc')).take(200)
    ).filter(
      (t) => filter !== 'mail' || (!t.organizerId && !t.requestId),
    );
    rows.sort((a, b) => b.lastAt - a.lastAt);
    return Promise.all(
      rows.map(async (t) => {
        const last = await ctx.db
          .query('messages')
          .withIndex('by_thread', (q) => q.eq('threadId', t._id))
          .order('desc')
          .first();
        const of = ofThread(t);
        const author = last?.userId ? (await ctx.db.get(last.userId))?.name : undefined;
        return {
          _id: t._id,
          organizerId: t.organizerId,
          requestId: t.requestId,
          email: t.organizerId || t.requestId ? undefined : t.email,
          name: (await nameOf(ctx, of)) ?? '',
          image: (await venueImage(ctx, t.organizerId))?.image ?? null,
          lastAt: t.lastAt,
          lastFrom: t.lastFrom,
          adminUnread: t.adminUnread,
          last: last ? { text: last.subject ?? summary(last), author: firstName(author), via: last.via, photos: last.attachments?.filter((a) => a.type.startsWith('image/')).length ?? 0, files: last.attachments?.length ?? 0 } : null,
        };
      }),
    );
  },
});

// --- Delivery (scheduled by lib/thread.ts `post`) ---

/** Until `post` scheduled `fanOut` itself: only for a message sent at the moment of that deploy. Delete it with the next one. */
export const deliver = internalAction({
  args: { messageId: v.id('messages') },
  handler: async (ctx, { messageId }): Promise<void> => void (await ctx.runMutation(internal.threads.fanOut, { messageId })),
});

/**
 * Push and mail for one new message, after its mutation committed.
 * A venue's message: an `admin.message` notice (push) to every admin, no mail. Ours or a system line: a `message.new`
 * notice (push, no notice mail: notify.ts) to the venue's owners and managers, and this mail, with the reply address,
 * to each of them that has an address (or to the request's address).
 */
export const fanOut = internalMutation({
  args: { messageId: v.id('messages') },
  handler: async (ctx, { messageId }) => {
    const m = await ctx.db.get(messageId);
    const thread = m && (await ctx.db.get(m.threadId));
    if (!m || !thread) return;
    const of = ofThread(thread);
    const name = await nameOf(ctx, of);
    if (m.from === 'venue') {
      const notice = { kind: 'admin.message' as const, title: name, detail: summary(m), target: thread.organizerId ?? thread.requestId, ...(thread.organizerId ? {} : { targetKind: 'request' as const }) };
      await Promise.all((await adminIds(ctx)).map((id) => notifyUser(ctx, id, notice)));
      return;
    }
    const notice = { kind: 'message.new' as const, title: name, detail: summary(m) };
    if ('organizerId' in of) await notifyOrganizer(ctx, of.organizerId, notice);
    else if ('requestId' in of) {
      const request = await ctx.db.get(of.requestId);
      if (request?.userId) await notifyUser(ctx, request.userId, notice);
    }
    // A Place we are winning hears from a sender of its own (docs/tech/MAIL.md "Akquise's own sender"), so a spam report
    // there does not cost the sign-in codes. Answers never go to that one: nothing receives mail for it.
    const cold = 'email' in of && (await outreachOf(ctx, thread.email)) ? env.OUTREACH_FROM || undefined : undefined;
    const replyTo = env.REPLY_DOMAIN ? `t-${thread.token}@${env.REPLY_DOMAIN}` : cold && CONTACT;
    const path = 'organizerId' in of ? `/manage/${of.organizerId}/messages` : '/manage';
    // A mail contact has no dashboard: the answer is a plain mail. Without a reply domain an answer goes to our sender
    // address, which comes in the same way and finds this conversation by the sender.
    const writer = m.plain && m.userId ? firstName((await ctx.db.get(m.userId))?.name) : undefined;
    // The frame in each recipient's language (the message itself is as we wrote it); an address without an account reads German.
    const mailIn = (lang: Lang) =>
      conversationMail(
        { body: m.body ?? '', summary: summary(m), photos: m.attachments?.length ?? 0, about: m.about?.title, url: `${env.SITE_URL}${path}`, replyByMail: !!replyTo, contact: 'email' in of, venue: 'organizerId' in of, plain: !!m.plain, writer: writer || undefined, rich: m.rich, first: !!m.subject },
        lang,
      );
    const people = await recipients(ctx, of);
    const langs = new Map<string, Lang>();
    for (const p of people) if (p.email) langs.set(p.email, langOf(p.userId && (await ctx.db.get(p.userId))?.lang));
    // `thread.email`: a contact that was moved onto this venue keeps getting our answers.
    const emails = new Set([...people.map((p) => p.email), thread.email].filter((e): e is string => !!e));
    await Promise.all([...emails].map((to) => mailTo(ctx, 'message', to, m.subject ?? subjectOf(m.body || summary(m)), mailIn(langs.get(to) ?? 'de'), 2000, { replyTo, messageId, from: cold })));
  },
});
