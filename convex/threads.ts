// Conversations between a venue and us (docs/tech/ADMIN.md "Conversations"): reading, writing, unread counters and the
// push + mail fan-out of every new message. Writing goes through lib/thread.ts `post`; mail replies come in via inbound.ts.
import { ConvexError, v } from 'convex/values';

import { components, internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import { internalAction, internalMutation, mutation, query } from './_generated/server';
import { audit, gateManager, requireAdmin, requireUser } from './lib/access';
import { env } from './lib/env';
import { notifyOrganizer, notifyUser } from './lib/notify';
import { hit } from './lib/rateLimit';
import { BODY_MAX, cap, subjectOf } from './lib/reply';
import { mailTo } from './lib/send';
import { post, threadFor, type About, moveTo } from './lib/thread';
import { HOUR } from './lib/time';
import { claimKey, clearClaim } from './lib/inbox';

const PAGE = 50; // messages per read, newest; `before` pages further back
const SENDS_PER_HOUR = 30; // per venue (or request): one account must not flood the inbox
const KINDS = ['event', 'deal', 'series', 'place', 'request'];

const about = v.optional(v.object({ kind: v.string(), id: v.string(), title: v.string() }));

/** Body as typed: line breaks kept, outer whitespace off, 1–4000 characters. */
function bodyOf(raw: string) {
  const body = raw.replace(/\r\n?/g, '\n').trim();
  if (!body || body.length > BODY_MAX) throw new ConvexError('bad body');
  return body;
}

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
  const names = new Map<Id<'users'>, string | undefined>();
  for (const m of rows) if (m.userId && !names.has(m.userId)) names.set(m.userId, (await ctx.db.get(m.userId))?.name);
  // A mail's files, as links into our storage.
  const files = new Map<Id<'messages'>, { name: string; type: string; size: number; url: string | null }[]>();
  for (const m of rows)
    if (m.attachments) files.set(m._id, await Promise.all(m.attachments.map(async (a) => ({ name: a.name, type: a.type, size: a.size, url: await ctx.storage.getUrl(a.storageId) }))));
  const messages = rows
    .slice(0, PAGE)
    .reverse()
    .map((m) => ({
      _id: m._id,
      _creationTime: m._creationTime,
      from: m.from,
      via: m.via,
      body: m.body,
      about: m.about,
      attachments: files.get(m._id),
      // A venue sees "mitda" for us, never which admin wrote.
      author: m.userId && (admin || m.from === 'venue') ? names.get(m.userId) : undefined,
      ...(admin ? { raw: m.raw } : {}),
    }));
  const { _id, lastAt, lastFrom, adminUnread, venueUnread } = thread;
  return { thread: { _id, lastAt, lastFrom, unread: admin ? adminUnread : venueUnread }, messages, more: rows.length > PAGE };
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
  args: { organizerId: v.string(), body: v.string(), about },
  handler: async (ctx, args): Promise<Id<'messages'>> => {
    const access = await gateManager(ctx, args.organizerId);
    const body = bodyOf(args.body);
    const thread = await threadFor(ctx, { organizerId: access.organizer._id });
    if (access.asAdmin) return adminPost(ctx, access.user, thread, body, aboutOf(args.about));
    await hit(ctx, `msg:${access.organizer._id}`, SENDS_PER_HOUR, HOUR);
    return post(ctx, thread, { from: 'venue', body, userId: access.user._id, about: aboutOf(args.about) });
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

/** A requester's conversation about its request, as `mine`. */
export const forRequest = query({
  args: { requestId: v.string(), before: v.optional(v.number()) },
  handler: async (ctx, { requestId, before }) => {
    const { request } = await ownRequest(ctx, requestId);
    return page(ctx, await byRequest(ctx, request._id), before, false);
  },
});

/** A requester writes to us about its request. */
export const sendForRequest = mutation({
  args: { requestId: v.string(), body: v.string() },
  handler: async (ctx, args): Promise<Id<'messages'>> => {
    const { user, request } = await ownRequest(ctx, args.requestId);
    const body = bodyOf(args.body);
    await hit(ctx, `msg:${request._id}`, SENDS_PER_HOUR, HOUR);
    return post(ctx, await threadFor(ctx, { requestId: request._id }), { from: 'venue', body, userId: user._id });
  },
});

// --- Admin side ---

async function adminPost(ctx: MutationCtx, user: Doc<'users'>, thread: Doc<'threads'>, body: string, a: About | undefined) {
  const id = await post(ctx, thread, { from: 'admin', body, userId: user._id, about: a });
  await ctx.db.patch(thread._id, { adminUnread: 0 }); // answering reads it
  await audit(ctx, { user, asAdmin: true }, 'admin.message.send', { organizerId: thread.organizerId, target: thread._id, detail: firstLine(body) });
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

const primaryEmail = (ctx: QueryCtx, userId: Id<'users'>) => ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, { userId });

/** Who a message to this venue (or requester) reaches by mail: owners and managers with a sign-in address, or the request's address. */
async function recipients(ctx: QueryCtx, of: Of) {
  if ('organizerId' in of) {
    const members = await ctx.db
      .query('memberships')
      .withIndex('by_organizer', (q) => q.eq('organizerId', of.organizerId))
      .take(200);
    return Promise.all(
      members
        .filter((m) => m.role !== 'staff')
        .map(async (m) => ({ userId: m.userId as Id<'users'> | undefined, role: m.role as string, name: (await ctx.db.get(m.userId))?.name, email: await primaryEmail(ctx, m.userId) })),
    );
  }
  if ('email' in of) return [{ userId: undefined, role: 'contact', name: undefined, email: of.email }];
  const request = await ctx.db.get(of.requestId);
  if (!request) return [];
  const email = request.userId ? await primaryEmail(ctx, request.userId) : (request.email ?? null);
  return [{ userId: request.userId, role: 'requester', name: request.contactName, email }];
}

const nameOf = async (ctx: QueryCtx, of: Of) =>
  'email' in of ? of.email : 'organizerId' in of ? (await ctx.db.get(of.organizerId))?.name : (await ctx.db.get(of.requestId))?.venueName;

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
    if (!found) return { ...(await page(ctx, null, undefined, true)), organizerId: undefined, requestId: undefined, email: undefined, name: '', members: [], reach: 'app' as const, replyByMail: !!env.REPLY_DOMAIN };
    const { thread, of } = found;
    const people = await recipients(ctx, of);
    return {
      ...(await page(ctx, thread, args.before, true)),
      organizerId: 'organizerId' in of ? of.organizerId : undefined,
      requestId: 'requestId' in of ? of.requestId : undefined,
      email: 'email' in of ? of.email : undefined, // a mail contact: our answer goes out by mail only
      name: (await nameOf(ctx, of)) ?? '',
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
  args: { ...target, body: v.string(), about },
  handler: async (ctx, args): Promise<Id<'messages'>> => {
    const user = await requireAdmin(ctx);
    const body = bodyOf(args.body);
    const { thread, of } = await resolve(ctx, args);
    const target = thread ?? (await threadFor(ctx, of));
    await clearClaim(ctx, claimKey('message', target._id)); // answered: the inbox card is free again
    return adminPost(ctx, user, target, body, aboutOf(args.about));
  },
});

export const adminRead = mutation({
  // `done`: "Ohne Antwort erledigt" in the inbox. A conversation without a venue page (a mail contact, a requester) is
  // only read that way or by answering: merely opening it must not take it out of the inbox, whatever a client sends.
  args: { threadId: v.id('threads'), done: v.optional(v.boolean()) },
  returns: v.null(),
  handler: async (ctx, { threadId, done }) => {
    await requireAdmin(ctx);
    const thread = await ctx.db.get(threadId);
    if (thread && thread.adminUnread > 0 && (done || thread.organizerId)) await ctx.db.patch(threadId, { adminUnread: 0 });
    return null;
  },
});

/** Conversations, newest first; `unreadOnly`: those where the venue wrote and no admin has read it. */
export const adminList = query({
  args: { unreadOnly: v.optional(v.boolean()) },
  handler: async (ctx, { unreadOnly }) => {
    await requireAdmin(ctx);
    // shortcut: the 200 newest-created (or 200 unread) threads, sorted by last message in memory; add an index on lastAt past that
    const rows = await (unreadOnly ? ctx.db.query('threads').withIndex('by_admin_unread', (q) => q.gt('adminUnread', 0)) : ctx.db.query('threads').order('desc')).take(200);
    rows.sort((a, b) => b.lastAt - a.lastAt);
    return Promise.all(
      rows.map(async (t) => {
        const last = await ctx.db
          .query('messages')
          .withIndex('by_thread', (q) => q.eq('threadId', t._id))
          .order('desc')
          .first();
        const of = ofThread(t);
        return {
          _id: t._id,
          organizerId: t.organizerId,
          requestId: t.requestId,
          name: (await nameOf(ctx, of)) ?? '',
          lastAt: t.lastAt,
          lastFrom: t.lastFrom,
          adminUnread: t.adminUnread,
          last: last ? firstLine(last.body) : '',
        };
      }),
    );
  },
});

// --- Delivery (scheduled by lib/thread.ts `post`) ---

/** Push and mail for one new message, after its mutation committed. */
export const deliver = internalAction({
  args: { messageId: v.id('messages') },
  handler: async (ctx, { messageId }): Promise<void> => {
    try {
      await ctx.runMutation(internal.threads.fanOut, { messageId });
    } catch (e) {
      console.error('threads.deliver failed', messageId, (e as Error).message);
    }
  },
});

/**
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
      const admins = await ctx.db
        .query('users')
        .withIndex('by_admin', (q) => q.eq('isAdmin', true))
        .take(100);
      const notice = { kind: 'admin.message' as const, title: name, detail: firstLine(m.body), target: thread.organizerId ?? thread.requestId, ...(thread.organizerId ? {} : { targetKind: 'request' as const }) };
      await Promise.all(admins.filter((a) => !a.bannedAt).map((a) => notifyUser(ctx, a._id, notice)));
      return;
    }
    const notice = { kind: 'message.new' as const, title: name, detail: firstLine(m.body) };
    if ('organizerId' in of) await notifyOrganizer(ctx, of.organizerId, notice);
    else if ('requestId' in of) {
      const request = await ctx.db.get(of.requestId);
      if (request?.userId) await notifyUser(ctx, request.userId, notice);
    }
    const replyTo = env.REPLY_DOMAIN ? `t-${thread.token}@${env.REPLY_DOMAIN}` : undefined;
    const path = 'organizerId' in of ? `/manage/${of.organizerId}/messages` : '/manage';
    // A mail contact has no dashboard: the answer is a plain mail. Without a reply domain an answer goes to our sender
    // address, which comes in the same way and finds this conversation by the sender.
    const contact = {
      preheader: firstLine(m.body),
      title: 'Antwort von mitda.',
      lines: [m.body],
      after: ['Antworte einfach auf diese Mail.'],
      footer: 'Du bekommst diese Mail, weil du uns geschrieben hast.',
    };
    const mail = 'email' in of ? contact : {
      preheader: firstLine(m.body),
      title: 'Neue Nachricht von mitda.',
      lines: [m.body, ...(m.about ? [`Es geht um: ${m.about.title}`] : [])],
      cta: { label: 'In Mein Place öffnen ›', url: `${env.SITE_URL}${path}` },
      after: [replyTo ? 'Antworte einfach auf diese Mail oder in Mein Place.' : 'Antworte in Mein Place.'],
      footer: 'organizerId' in of ? 'Du bekommst diese Mail, weil du ein Place bei mitda verwaltest.' : 'Du bekommst diese Mail, weil du bei mitda ein Place angefragt hast.',
    };
    // `thread.email`: a contact that was moved onto this venue keeps getting our answers.
    const emails = new Set([...(await recipients(ctx, of)).map((p) => p.email), thread.email].filter((e): e is string => !!e));
    await Promise.all([...emails].map((to) => mailTo(ctx, to, subjectOf(m.body), mail, 2000, { replyTo })));
  },
});
