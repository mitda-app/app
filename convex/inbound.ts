// Mail in (docs/tech/ADMIN.md "Conversations"): Resend "Receiving" POSTs email.received to /resend/inbound (http.ts),
// we fetch the body and file it into its conversation, or into the inbox's `mail` lane when we can't. A person's mail to
// our contact address gets a receipt (at most one a day); nothing else is answered automatically.
// Never logs bodies or addresses: reasons and ids only.
import { richFor } from './lib/mailHtml';
import { ConvexError, v } from 'convex/values';

import { components, internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';
import { internalAction, internalMutation, internalQuery, mutation } from './_generated/server';
import { audit, requireAdmin } from './lib/access';
import { env } from './lib/env';
import { isEmail } from './lib/loginCode';
import { guessLang, receivedMail } from './lib/mail';
import { tryHit } from './lib/rateLimit';
import { emailKey } from './lib/signIns';
import { addressOf, AUTO_HEADERS, BODY_MAX, cap, contactBody, cutQuote, forSignUps, isAutoReply, RAW_MAX, replyToken, textOf } from './lib/reply';
import { post, threadFor } from './lib/thread';
import { mailTo } from './lib/send';
import { countMail } from './email';
import { DAY, HOUR } from './lib/time';
import { claimKey, clearClaim } from './lib/inbox';

const MAX_ATTEMPTS = 5;
const BACKOFF_MS = 5_000;
const MAILS_PER_HOUR = 30; // per thread: a looping mail client must not flood a conversation

/** From the webhook: one row per Resend mail id (retries of the same event are no-ops), then the body is fetched. */
export const accept = internalMutation({
  args: { emailId: v.string(), from: v.string(), to: v.array(v.string()), subject: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const seen = await ctx.db
      .query('inboundMail')
      .withIndex('by_email', (q) => q.eq('emailId', args.emailId))
      .first();
    if (seen) return;
    await countMail(ctx, false); // the sender's daily limit counts what comes in too
    // A provider's report about mails in our name (docs/tech/MAIL.md "DMARC"): numbers for Zahlen, no conversation. Told twice, it is kept once.
    if (args.to.some((to) => /^dmarc@/i.test(addressOf(to)))) return void (await ctx.scheduler.runAfter(0, internal.dmarcNode.read, { emailId: args.emailId }));
    const id = await ctx.db.insert('inboundMail', { ...args, status: 'new' });
    await ctx.scheduler.runAfter(0, internal.inbound.fetch, { id, attempt: 0 });
  },
});

export const get = internalQuery({ args: { id: v.id('inboundMail') }, handler: (ctx, { id }) => ctx.db.get(id) });

/** Gives up on a mail: it lands in the `mail` lane without text, with why. */
export const fail = internalMutation({
  args: { id: v.id('inboundMail'), reason: v.string() },
  handler: async (ctx, { id, reason }) => {
    const row = await ctx.db.get(id);
    if (row?.status === 'new') await ctx.db.patch(id, { status: 'unmatched', reason });
  },
});

const MAX_RETRIES = 3;

/**
 * Hourly (convex/alerts.ts): the body of a mail that came in over an hour ago is still not fetched, so the backend
 * restarted while it was at it (everything else ends in `fail`, minutes later). Again, three times; then it waits in the
 * `mail` lane like any we could not read.
 */
export async function retryStuck(ctx: MutationCtx, now: number) {
  const stuck = await ctx.db
    .query('inboundMail')
    .withIndex('by_status', (q) => q.eq('status', 'new').lt('_creationTime', now - HOUR))
    .take(50);
  for (const { _id: id, tries = 0 } of stuck) {
    if (tries >= MAX_RETRIES) await ctx.db.patch(id, { status: 'unmatched', reason: 'interrupted' });
    else {
      await ctx.db.patch(id, { tries: tries + 1 });
      await ctx.scheduler.runAfter(0, internal.inbound.fetch, { id, attempt: 0 });
    }
  }
}

type Received = { from?: string; to?: string[]; received_for?: string[]; subject?: string; text?: string | null; html?: string | null; headers?: Record<string, unknown>; authentication?: { dmarc?: string } | null };

/** GET the mail's body from Resend (retried on 429 / 5xx / network errors), then file it. */
export const fetch = internalAction({
  args: { id: v.id('inboundMail'), attempt: v.number() },
  handler: async (ctx, { id, attempt }): Promise<void> => {
    const row = await ctx.runQuery(internal.inbound.get, { id });
    if (!row || row.status !== 'new') return;
    if (!env.RESEND_API_KEY) return void (await ctx.runMutation(internal.inbound.fail, { id, reason: 'no api key' }));
    const res = await globalThis
      .fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(row.emailId)}`, {
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` },
        signal: AbortSignal.timeout(10_000),
      })
      .catch(() => null);
    if (!res || res.status === 429 || res.status >= 500) {
      if (attempt + 1 < MAX_ATTEMPTS) return void (await ctx.scheduler.runAfter(BACKOFF_MS * 2 ** attempt, internal.inbound.fetch, { id, attempt: attempt + 1 }));
      console.error('inbound.fetch gave up', id, res?.status ?? 'network');
      return void (await ctx.runMutation(internal.inbound.fail, { id, reason: `fetch ${res?.status ?? 'network'}` }));
    }
    if (!res.ok) {
      console.error('inbound.fetch failed', id, res.status);
      return void (await ctx.runMutation(internal.inbound.fail, { id, reason: `fetch ${res.status}` }));
    }
    const mail = (await res.json().catch(() => null)) as Received | null;
    if (!mail) return void (await ctx.runMutation(internal.inbound.fail, { id, reason: 'bad body' }));
    const headers: Record<string, string> = {};
    for (const [k, value] of Object.entries(mail.headers ?? {})) {
      const key = k.toLowerCase();
      if (AUTO_HEADERS.includes(key)) headers[key] = String(Array.isArray(value) ? value.join(', ') : value).slice(0, 500);
    }
    const strings = (a: unknown) => (Array.isArray(a) ? a.filter((s): s is string => typeof s === 'string').slice(0, 50) : []);
    const html = typeof mail.html === 'string' ? mail.html.slice(0, RAW_MAX * 4) : undefined; // capped before any parsing
    // A throw in `file` would leave the row 'new' for good: it lands in the `mail` lane with why instead.
    const messageId = await ctx
      .runMutation(internal.inbound.file, {
        id,
        from: typeof mail.from === 'string' ? mail.from.slice(0, 320) : row.from,
        to: [...strings(mail.to), ...strings(mail.received_for), ...row.to],
        subject: typeof mail.subject === 'string' ? mail.subject.slice(0, 500) : row.subject,
        text: (typeof mail.text === 'string' && mail.text.trim() ? mail.text : html !== undefined ? textOf(html) : '').slice(0, RAW_MAX * 2),
        html,
        headers,
        dmarc: typeof mail.authentication?.dmarc === 'string' ? mail.authentication.dmarc.toLowerCase() : undefined,
      })
      .catch(async (e: unknown) => {
        console.error('inbound.file failed', id, e);
        await ctx.runMutation(internal.inbound.fail, { id, reason: 'file failed' });
        return null;
      });
    if (messageId) await ctx.scheduler.runAfter(0, internal.inbound.attachments, { emailId: row.emailId, messageId });
  },
});

/** The member (or request address) that sent it, or null for anyone else. */
async function senderOf(ctx: MutationCtx, thread: Doc<'threads'>, from: string): Promise<{ userId?: Id<'users'> } | null> {
  const address = addressOf(from);
  if (thread.email === address) return {}; // the conversation's own contact address (lib/thread.ts `moveTo`)
  // Only an address that would sign them in: the link's, or one Apple or Google proved that accounts may be linked on
  // (`emailKey`, lib/signIns.ts). A mailbox Google checked years ago may be a stranger's by now: for an admin to file.
  const ways = await ctx.db.query('signIns').withIndex('by_email', (q) => q.eq('emailKey', emailKey(address))).take(5);
  const matches = async (userId: Id<'users'>) =>
    ways.some((w) => w.userId === userId) || (await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, { userId }))?.toLowerCase() === address;
  const organizerId = thread.organizerId;
  if (organizerId) {
    const members = await ctx.db
      .query('memberships')
      .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
      .take(200);
    for (const m of members) if (await matches(m.userId)) return { userId: m.userId };
    return null;
  }
  const request = thread.requestId && (await ctx.db.get(thread.requestId));
  if (!request) return null;
  if (request.userId) return (await matches(request.userId)) ? { userId: request.userId } : null;
  return request.email?.trim().toLowerCase() === address ? {} : null;
}

/**
 * Decides where a fetched mail goes: the thread its reply address names, else the sender's own conversation (mail to
 * our contact address, from anyone); `skipped` (auto-reply to a conversation, only a quote); or `unmatched` (the mail
 * lane) when it is automated mail to our contact address, or names a venue's thread but the sender is not one of its members.
 */
export const file = internalMutation({
  args: {
    id: v.id('inboundMail'),
    from: v.string(),
    to: v.array(v.string()),
    subject: v.optional(v.string()),
    text: v.string(),
    html: v.optional(v.string()),
    headers: v.record(v.string(), v.string()),
    dmarc: v.optional(v.string()),
  },
  // The message it posted (its attachments are fetched next), or null.
  handler: async (ctx, a): Promise<Id<'messages'> | null> => {
    const row = await ctx.db.get(a.id);
    if (!row || row.status !== 'new') return null;
    const set = async (status: Doc<'inboundMail'>['status'], reason: string, extra: { threadId?: Id<'threads'>; text?: string } = {}) => {
      await ctx.db.patch(a.id, { status, reason, ...extra });
      return null;
    };
    const cut = cap(cutQuote(a.text), BODY_MAX);
    const token = replyToken(a.to, env.REPLY_DOMAIN);
    const thread = token
      ? await ctx.db
          .query('threads')
          .withIndex('by_token', (q) => q.eq('token', token))
          .first()
      : null;
    const auto = isAutoReply({ headers: a.headers, from: a.from, subject: a.subject }) ?? (!thread && forSignUps(a.to) ? 'sign-ups' : null);
    // An auto-reply to one of our conversations (out of office, bounce) is dropped. Automated mail to our contact address
    // (sign-in codes, store notices) gets its sender's conversation like anyone's, below.
    if (auto && thread) return set('skipped', `auto: ${auto}`, { threadId: thread._id });
    if (!thread) {
      // Not an answer to one of our conversations: mail to our contact address, from anyone. It gets a conversation of
      // its own, by sender address, so we can answer it. shortcut: a venue member writing from the sign-in address lands
      // here too, not in the venue's conversation (no lookup of an account by address); add one when that confuses.
      const email = addressOf(a.from);
      // Automated mail uncut: a code or link may sit below what reads as a quote.
      const body = cap(contactBody(a.subject, auto ? a.text.trim() : cut), BODY_MAX);
      const subject = a.subject?.trim() ? cap(a.subject.trim(), 300) : undefined;
      if (!/^[^@\s]+@[^@\s]+$/.test(email)) return set('unmatched', 'bad sender', { text: cut });
      if (!body) return set('skipped', 'empty');
      // A forged sender must not speak in someone's conversation, which may be a venue's by now.
      if (a.dmarc === 'fail') return set('unmatched', 'dmarc fail', { text: cut });
      const own = await threadFor(ctx, { email });
      // Filed to a venue (lib/thread.ts `moveTo`): its team reads this as its own word, so the sender must be proven.
      if (own.organizerId && a.dmarc !== 'pass') return set('unmatched', 'unproven sender', { text: cut });
      if (!(await tryHit(ctx, `mailin:${own._id}`, MAILS_PER_HOUR, HOUR))) return set('unmatched', 'rate limited', { threadId: own._id, text: cut });
      // Automated (owner, 2026-12-07): in the conversation, but quiet: no push, not open, no receipt.
      const posted = await post(ctx, own, { from: 'venue', via: 'mail', body, raw: cap(a.text, RAW_MAX), subject, sender: email, rich: richFor(a.html, auto ? a.text : cut) }, !!auto);
      if (auto) {
        await ctx.db.patch(own._id, { adminUnread: own.adminUnread });
        return set('posted', 'automated', { threadId: own._id }).then(() => posted);
      }
      await set('posted', 'contact', { threadId: own._id });
      // A person's mail gets one receipt per sender a day. Auto-Submitted keeps their autoresponder from answering the receipt.
      if (await tryHit(ctx, `mailack:${own._id}`, 1, DAY)) {
        const replyTo = env.REPLY_DOMAIN ? `t-${own.token}@${env.REPLY_DOMAIN}` : undefined;
        // In the language they wrote in (lib/mail.ts `guessLang`): the one mail to an address without an account that is not German by rule.
        const receipt = receivedMail(guessLang(body));
        await mailTo(ctx, 'receipt', email, receipt.subject, receipt.mail, 2000, { replyTo, headers: { 'Auto-Submitted': 'auto-replied' }, standIn: true });
      }
      return posted;
    }
    const sender = await senderOf(ctx, thread, a.from);
    if (!sender) return set('unmatched', 'unknown sender', { threadId: thread._id, text: cut });
    if (a.dmarc === 'fail') return set('unmatched', 'dmarc fail', { threadId: thread._id, text: cut });
    if (!cut) return set('skipped', 'only a quote', { threadId: thread._id });
    if (!(await tryHit(ctx, `mailin:${thread._id}`, MAILS_PER_HOUR, HOUR))) return set('unmatched', 'rate limited', { threadId: thread._id, text: cut });
    const posted = await post(ctx, thread, { from: 'venue', via: 'mail', body: cut, raw: cap(a.text, RAW_MAX), userId: sender.userId, subject: a.subject?.trim() ? cap(a.subject.trim(), 300) : undefined, sender: addressOf(a.from), rich: richFor(a.html, cut) });
    await set('posted', 'ok', { threadId: thread._id });
    return posted;
  },
});

// --- Admin: filing what we could not place (the inbox's `mail` lane) ---

async function unmatched(ctx: MutationCtx, id: Id<'inboundMail'>) {
  const row = await ctx.db.get(id);
  if (!row || row.status !== 'unmatched') throw new ConvexError('not found');
  return row;
}

/** `emailId` of a row a form of our site wrote (convex/enquiries.ts): nothing of it is at Resend. */
export const FORM_MAIL = 'form:';

/**
 * Puts an unmatched mail into a conversation, as a venue message by mail (author unknown). `toSender`: into the
 * sender's own, by address, to answer it there. Returns the conversation.
 */
export const attach = mutation({
  args: { id: v.id('inboundMail'), threadId: v.optional(v.id('threads')), organizerId: v.optional(v.id('organizers')), toSender: v.optional(v.boolean()) },
  returns: v.id('threads'),
  handler: async (ctx, { id, threadId, organizerId, toSender }) => {
    const user = await requireAdmin(ctx);
    const row = await unmatched(ctx, id);
    if (!row.text) throw new ConvexError('empty');
    if ([threadId, organizerId, toSender].filter(Boolean).length !== 1) throw new ConvexError('bad target');
    const email = addressOf(row.from);
    if (toSender && !isEmail(email)) throw new ConvexError('bad email');
    const thread = toSender
      ? await threadFor(ctx, { email })
      : threadId
        ? await ctx.db.get(threadId)
        : (await ctx.db.get(organizerId!)) && (await threadFor(ctx, { organizerId: organizerId! }));
    if (!thread) throw new ConvexError('not found');
    // To its sender: the admin is about to answer it, so nobody needs a push.
    const messageId = await post(ctx, thread, { from: 'venue', via: 'mail', body: row.text, ...(toSender && { subject: row.subject, sender: email }) }, !!toSender);
    if (!row.emailId.startsWith(FORM_MAIL)) await ctx.scheduler.runAfter(0, internal.inbound.attachments, { emailId: row.emailId, messageId });
    await ctx.db.patch(id, { status: 'posted', threadId: thread._id });
    await clearClaim(ctx, claimKey('mail', id));
    await audit(ctx, { user, asAdmin: true }, 'admin.inbound.attach', { organizerId: thread.organizerId, target: id });
    return thread._id;
  },
});

export const dismiss = mutation({
  args: { id: v.id('inboundMail') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const user = await requireAdmin(ctx);
    await unmatched(ctx, id);
    await ctx.db.patch(id, { status: 'dismissed' });
    await clearClaim(ctx, claimKey('mail', id));
    await audit(ctx, { user, asAdmin: true }, 'admin.inbound.dismiss', { target: id });
    return null;
  },
});

// --- Attachments: copied into our storage once the mail is in a conversation ---

type Attachment = { filename?: string; content_type?: string; size?: number; download_url?: string };
const MAX_FILES = 10;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
// Served from our storage under the type we store: only what a browser shows harmlessly keeps its type, the rest downloads.
const SHOWN_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];

/** Lists a received mail's attachments at Resend, copies up to 10 of at most 10 MB each, and hangs them on the message. */
export const attachments = internalAction({
  args: { emailId: v.string(), messageId: v.id('messages') },
  handler: async (ctx, { emailId, messageId }): Promise<void> => {
    if (!env.RESEND_API_KEY) return;
    try {
      const res = await globalThis.fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}/attachments`, {
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return void console.error('inbound.attachments list failed', emailId, res.status);
      const json = (await res.json()) as { data?: Attachment[] } | Attachment[];
      const list = (Array.isArray(json) ? json : (json.data ?? [])).filter((a) => typeof a.download_url === 'string' && (a.size ?? 0) <= MAX_FILE_BYTES).slice(0, MAX_FILES);
      const files: { storageId: Id<'_storage'>; name: string; type: string; size: number }[] = [];
      for (const a of list) {
        const file = await globalThis.fetch(a.download_url!, { signal: AbortSignal.timeout(30_000) }).catch(() => null);
        if (!file?.ok) continue;
        const bytes = await file.arrayBuffer();
        if (bytes.byteLength > MAX_FILE_BYTES) continue;
        const stated = String(a.content_type ?? '').split(';')[0].trim().toLowerCase();
        const type = SHOWN_TYPES.includes(stated) ? stated : 'application/octet-stream';
        files.push({ storageId: await ctx.storage.store(new Blob([bytes], { type })), name: String(a.filename ?? 'Anhang').slice(0, 200), type, size: bytes.byteLength });
      }
      if (files.length) await ctx.runMutation(internal.inbound.keep, { messageId, files });
    } catch (e) {
      console.error('inbound.attachments failed', emailId, (e as Error).message);
    }
  },
});

export const keep = internalMutation({
  args: { messageId: v.id('messages'), files: v.array(v.object({ storageId: v.id('_storage'), name: v.string(), type: v.string(), size: v.number() })) },
  handler: async (ctx, { messageId, files }) => {
    // The message is gone (its conversation was deleted meanwhile): the copies go too.
    if (await ctx.db.get(messageId)) await ctx.db.patch(messageId, { attachments: files });
    else await Promise.all(files.map((f) => ctx.storage.delete(f.storageId)));
  },
});
