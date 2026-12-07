// Conversations between a venue and us (docs/tech/ADMIN.md "Conversations"): the two calls every writer shares.
// Reading, answering and mail live in convex/threads.ts and convex/inbound.ts.
import { makeFunctionReference } from 'convex/server';

import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';

/** The item a message is about; `kind` as in notices: 'event' | 'deal' | 'series' | 'place' | 'request'. */
export type About = { kind: string; id: string; title: string };
export type NewMessage = Pick<Doc<'messages'>, 'from' | 'body'> & Partial<Pick<Doc<'messages'>, 'userId' | 'via' | 'raw' | 'about' | 'attachments' | 'subject' | 'sender' | 'choices' | 'rich' | 'plain'>>;

// By name: keeps this file out of the api type cycle (as lib/notify.ts does).
const deliver = makeFunctionReference<'action', { messageId: Id<'messages'> }>('threads:deliver');

/** 128 random bits as base64url: the local part of a thread's reply address. */
export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The venue's conversation (or, before it is a venue, the request's; or a mail contact's, by lowercase address), created on first use. */
export async function threadFor(ctx: MutationCtx, of: { organizerId: Id<'organizers'> } | { requestId: Id<'requests'> } | { email: string }) {
  const found =
    'email' in of
      ? await ctx.db.query('threads').withIndex('by_email', (q) => q.eq('email', of.email)).first()
      : 'organizerId' in of
      ? await ctx.db.query('threads').withIndex('by_organizer', (q) => q.eq('organizerId', of.organizerId)).first()
      : await ctx.db.query('threads').withIndex('by_request', (q) => q.eq('requestId', of.requestId)).first();
  if (found) return found;
  const id = await ctx.db.insert('threads', { ...of, token: newToken(), lastAt: Date.now(), lastFrom: 'system', adminUnread: 0, venueUnread: 0 });
  return (await ctx.db.get(id))!;
}

/**
 * Adds a message and keeps the thread's counters: a venue's message is unread for us, ours and system lines are unread
 * for the venue. Push and mail go out after the mutation commits (`threads.deliver`); pass `quiet` for a line nobody
 * needs to be told about.
 */
export async function post(ctx: MutationCtx, thread: Doc<'threads'>, m: NewMessage, quiet = false) {
  const messageId = await ctx.db.insert('messages', { threadId: thread._id, via: 'app', ...m });
  await ctx.db.patch(thread._id, {
    lastAt: Date.now(),
    lastFrom: m.from,
    ...(m.from === 'venue' ? { adminUnread: thread.adminUnread + 1 } : { venueUnread: thread.venueUnread + 1 }),
  });
  if (!quiet) await ctx.scheduler.runAfter(0, deliver, { messageId });
  return messageId;
}

/**
 * Moves a conversation onto a venue (a request that became one; a mail contact an admin filed). The venue's own
 * conversation, if it has one, takes the messages and the other is deleted; else this one becomes the venue's.
 * A contact's address stays with the venue's conversation: mail from it keeps arriving there, and our answers reach it.
 * shortcut: one extra address per conversation; a second contact moved onto the same venue is not remembered.
 */
export async function moveTo(ctx: MutationCtx, from: Doc<'threads'>, organizerId: Id<'organizers'>) {
  const into = await ctx.db.query('threads').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId)).first();
  if (into?._id === from._id) return from._id;
  if (!into) {
    await ctx.db.patch(from._id, { organizerId });
    return from._id;
  }
  // shortcut: 500 messages moved at most; these conversations are short
  const messages = await ctx.db.query('messages').withIndex('by_thread', (q) => q.eq('threadId', from._id)).take(500);
  await Promise.all(messages.map((m) => ctx.db.patch(m._id, { threadId: into._id })));
  await ctx.db.patch(into._id, {
    adminUnread: into.adminUnread + from.adminUnread,
    venueUnread: into.venueUnread + from.venueUnread,
    lastAt: Math.max(into.lastAt, from.lastAt),
    ...(from.email && !into.email && { email: from.email }),
  });
  await ctx.db.delete(from._id);
  return into._id;
}
