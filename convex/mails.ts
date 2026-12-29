// What became of every mail we sent (docs/tech/MAIL.md "What became of a mail"): one row per mail, written by email.ts,
// moved on by the sender's webhook (http.ts), read by the admin page "Mails". No subject and no text: they can carry names and codes.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { action, internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { dmarcNow } from './dmarc';
import { audit, requireAdmin } from './lib/access';
import { env } from './lib/env';
import { normalEmail } from './lib/loginCode';
import { readOff, type OffKind } from './lib/mailOff';
import { canAgain, isTrouble, locksOut, moves, needsLook, ratesOf, settledByArrival, type MailKind, type MailState } from './lib/mailState';
import { tellAdmins } from './lib/notify';
import { tryHit } from './lib/rateLimit';
import { DAY, HOUR, MIN } from './lib/time';
import { vMailState } from './schema';

const LISTED = 500; // about a week at the sender's daily limit; what needs a look is always listed
const LOST_MS = 15 * MIN; // past every retry of email.deliver

/** A mail's row, before it is handed over. `dropped`: it never will be. */
export const logMail = (ctx: MutationCtx, kind: MailKind, to: string, state: 'queued' | 'dropped', messageId?: Id<'messages'>) =>
  ctx.db.insert('mails', { kind, to: normalEmail(to), state, stateAt: Date.now(), messageId, ...(needsLook(kind, state) && { open: true as const }) });

async function move(ctx: MutationCtx, row: Doc<'mails'>, state: MailState, { reason, soft }: { reason?: string; soft?: true } = {}) {
  if (!moves(row.state, state)) return;
  await ctx.db.patch(row._id, { state, stateAt: Date.now(), reason, soft, open: needsLook(row.kind, state) || undefined });
  if (state === 'sent' || state === 'delivered') await unbox(ctx, row._id);
  if (state === 'delivered') {
    const before = await ctx.db.query('mails').withIndex('by_to', (q) => q.eq('to', row.to).lt('_creationTime', row._creationTime)).order('desc').take(200);
    await Promise.all(before.filter((m) => m.open && settledByArrival(m.state)).map((m) => ctx.db.patch(m._id, { open: undefined })));
  }
  if (locksOut(row.kind, state, reason) && (await tryHit(ctx, 'alert:mail:login', 1, HOUR))) {
    const text = state === 'failed' ? { title: 'Ein Anmeldecode ging nicht raus', body: 'Unter Mails steht, woran es liegt.' } : { title: 'Jemand kommt nicht rein', body: 'Die Adresse ist beim Versender gesperrt. Unter Mails gibst du sie frei.' };
    await tellAdmins(ctx, text, `/manage/admin/mails?id=${row._id}`);
  }
}

const boxOf = (ctx: QueryCtx, id: Id<'mails'>) => ctx.db.query('mailOutbox').withIndex('by_mail', (q) => q.eq('mail', id)).first();
async function unbox(ctx: MutationCtx, id: Id<'mails'>) {
  const box = await boxOf(ctx, id);
  if (box) await ctx.db.delete(box._id);
}

/** From email.deliver: the sender took it (`mailId`: its id there), or we gave up (`reason`). */
export const note = internalMutation({
  args: { id: v.id('mails'), mailId: v.optional(v.string()), reason: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { id, mailId, reason }) => {
    const row = await ctx.db.get(id);
    if (!row) return null;
    if (mailId) await ctx.db.patch(id, { mailId });
    await move(ctx, row, reason === undefined ? 'sent' : 'failed', { reason });
    return null;
  },
});

/** From the sender's webhook. An unknown tag (a mail of another backend, a row gone since) is nothing. */
export const event = internalMutation({
  args: { tag: v.string(), state: vMailState, reason: v.optional(v.string()), soft: v.optional(v.literal(true)) },
  returns: v.null(),
  handler: async (ctx, { tag, state, ...why }) => {
    const id = ctx.db.normalizeId('mails', tag);
    const row = id && (await ctx.db.get(id));
    if (row) await move(ctx, row, state, why);
    return null;
  },
});

/** Mails still waiting long after their last try: the backend restarted while one was on its way, and nothing sends it again. */
export async function markLost(ctx: MutationCtx, now: number) {
  const rows = await ctx.db
    .query('mails')
    .withIndex('by_state', (q) => q.eq('state', 'queued').lt('_creationTime', now - LOST_MS))
    .take(200);
  for (const row of rows) await move(ctx, row, 'failed', { reason: 'interrupted' });
}

/** A message is deleted: what we noted about the mails that carried it goes too. */
export async function removeMailsOf(ctx: MutationCtx, messageId: Id<'messages'>) {
  const rows = await ctx.db.query('mails').withIndex('by_message', (q) => q.eq('messageId', messageId)).take(200); // one per member of the team
  await Promise.all(rows.map((r) => unbox(ctx, r._id).then(() => ctx.db.delete(r._id))));
}

/** An account is deleted: what we noted about mails to its addresses goes too. */
export async function removeMailsTo(ctx: MutationCtx, emails: readonly string[]) {
  for (const to of new Set(emails.map(normalEmail))) {
    // shortcut: one batch per address, far more than 30 days of mails to one person; the rest goes with its 30 days.
    const rows = await ctx.db.query('mails').withIndex('by_to', (q) => q.eq('to', to)).take(500);
    await Promise.all(rows.map((r) => unbox(ctx, r._id).then(() => ctx.db.delete(r._id))));
  }
}

const out = ({ _id, _creationTime, to, kind, state, stateAt, reason, soft, open, fixed }: Doc<'mails'>) => ({ _id, _creationTime, to, kind, state, stateAt, reason, soft: !!soft, open: !!open, fixed });

/** The admin page "Mails": the newest, and every one that needs a look. `silent`: the sender took mails and never said what became of them, so its webhook does not reach us. */
export const list = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    const [open, newest, before] = await Promise.all([
      ctx.db.query('mails').withIndex('by_open', (q) => q.eq('open', true)).order('desc').take(LISTED),
      ctx.db.query('mails').order('desc').take(LISTED),
      ctx.db.query('mails').withIndex('by_creation_time', (q) => q.lt('_creationTime', now - HOUR)).order('desc').take(20),
    ]);
    const taken = before.filter((m) => m.mailId);
    const rows = [...new Map([...open, ...newest].map((m) => [m._id, m])).values()].sort((a, b) => b._creationTime - a._creationTime);
    return { rows: rows.map(out), silent: taken.length >= 3 && taken.every((m) => m.state === 'sent') };
  },
});

/** One mail, wherever it was opened from. Null for an unknown id. */
export const one = query({
  args: { id: v.string() },
  handler: async (ctx, { id: raw }) => {
    await requireAdmin(ctx);
    const id = ctx.db.normalizeId('mails', raw);
    const row = id && (await ctx.db.get(id));
    // `again`: it can be sent once more. `free`: its address is blocked, and only that can be mended (a sign-in code has run out).
    const again = !!row && canAgain(row, !!(await boxOf(ctx, row._id)));
    return row ? { ...out(row), again, free: row.state === 'suppressed' && !row.fixed && !again } : null;
  },
});

/** An admin has looked: one mail, or without an id all that are open. It stays in the list. */
export const done = mutation({
  args: { id: v.optional(v.id('mails')) },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const user = await requireAdmin(ctx);
    const picked = id && (await ctx.db.get(id));
    const rows = id ? (picked ? [picked] : []) : await ctx.db.query('mails').withIndex('by_open', (q) => q.eq('open', true)).take(LISTED);
    await Promise.all(rows.map((r) => ctx.db.patch(r._id, { open: undefined }).then(() => unbox(ctx, r._id))));
    await audit(ctx, { user, asAdmin: true }, 'admin.mail.done', { target: id, detail: id ? undefined : String(rows.length) });
    return null;
  },
});

/** The mails of one message of ours, as one word: one that did not arrive first, else the furthest behind. */
export function worst(all: readonly Doc<'mails'>[]) {
  const rows = all.filter((r) => r.fixed !== 'again'); // its second try has a row of its own
  const row = rows.find((r) => isTrouble(r.state)) ?? rows.find((r) => r.state !== 'delivered') ?? rows[0];
  return row && { id: row._id, state: row.state };
}

// --- Mending what went wrong ---

/** What `again` and `free` need to know. Admins only: an action carries the caller's sign-in into it. */
export const toMend = internalQuery({
  args: { id: v.id('mails') },
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    const row = await ctx.db.get(id);
    if (!row) throw new ConvexError('not found');
    const boxed = !!(await boxOf(ctx, id));
    return { to: row.to, kind: row.kind, state: row.state, soft: !!row.soft, fixed: !!row.fixed, mailId: row.mailId, boxed, again: canAgain(row, boxed) };
  },
});

/** One call to the sender: its answer, null when it does not know the thing. */
async function ask(path: string, method = 'GET') {
  const res = await fetch(`https://api.resend.com/${path}`, { method, headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (res?.status === 404) return null;
  if (res?.status === 401 || res?.status === 403) throw new ConvexError('mail key');
  if (!res?.ok) throw new ConvexError('mail service');
  return (await res.json()) as Record<string, unknown>;
}

/** Has the sender write to this address again. Not one that reported us as spam, unless that person is waiting for a sign-in code. */
async function unblock(to: string, kind: MailKind) {
  const path = `suppressions/${encodeURIComponent(to)}`;
  const held = await ask(path);
  if (!held) return; // not blocked, or not any more
  if (held.origin === 'complaint' && kind !== 'login') throw new ConvexError('spam report');
  await ask(path, 'DELETE');
}

/** An admin lets the sender write to a blocked address again. */
export const free = action({
  args: { id: v.id('mails') },
  returns: v.null(),
  handler: async (ctx, { id }): Promise<null> => {
    const m = await ctx.runQuery(internal.mails.toMend, { id });
    if (m.state !== 'suppressed' || m.fixed) throw new ConvexError('not found');
    await unblock(m.to, m.kind);
    await ctx.runMutation(internal.mails.mended, { id });
    return null;
  },
});

/** An admin sends a mail that did not arrive once more, to the same address; a blocked one is unblocked first (a bounce blocks it too). */
export const again = action({
  args: { id: v.id('mails') },
  returns: v.null(),
  handler: async (ctx, { id }): Promise<null> => {
    const m = await ctx.runQuery(internal.mails.toMend, { id });
    if (!m.again) throw new ConvexError('not found');
    if (m.state === 'suppressed' || m.state === 'bounced') await unblock(m.to, m.kind);
    let copy;
    if (!m.boxed) {
      const sent = await ask(`emails/${encodeURIComponent(m.mailId!)}`);
      const str = (x: unknown) => (typeof x === 'string' && x ? x : undefined);
      const [from, subject, text] = [str(sent?.from), str(sent?.subject), str(sent?.text)];
      if (!from || !subject || !text) throw new ConvexError('mail gone');
      copy = { from, to: [m.to], subject, text, html: str(sent?.html), replyTo: str([sent?.reply_to].flat()[0]) };
    }
    await ctx.runMutation(internal.mails.mended, { id, again: true, copy });
    return null;
  },
});

export const mended = internalMutation({
  args: { id: v.id('mails'), again: v.optional(v.boolean()), copy: v.optional(v.object({ from: v.string(), to: v.array(v.string()), subject: v.string(), text: v.string(), html: v.optional(v.string()), replyTo: v.optional(v.string()) })) },
  returns: v.null(),
  handler: async (ctx, { id, again, copy }) => {
    const user = await requireAdmin(ctx);
    const row = await ctx.db.get(id);
    if (!row || row.fixed) return null; // tapped twice
    if (again) {
      const mail = copy ?? (await boxOf(ctx, id))?.args;
      if (!mail) throw new ConvexError('mail gone');
      await ctx.scheduler.runAfter(0, internal.email.out, { ...mail, kind: row.kind, messageId: row.messageId, attempt: 0, maxAttempts: 3, backoffMs: 2000 });
    }
    await ctx.db.patch(id, { open: undefined, fixed: again ? 'again' : 'free' });
    await unbox(ctx, id);
    await audit(ctx, { user, asAdmin: true }, again ? 'admin.mail.again' : 'admin.mail.free', { target: id });
    return null;
  },
});

/** Zahlen → Mails: how many arrive, per kind, over the 30 days we keep; and what the providers report about our name. */
export const rates = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    // shortcut: 4000 rows, more than 30 days of the free plan; count per day in a table once we send more.
    const rows = await ctx.db.query('mails').withIndex('by_creation_time', (q) => q.gt('_creationTime', now - 30 * DAY)).order('desc').take(4000);
    return { kinds: ratesOf(rows), dmarc: await dmarcNow(ctx, now) };
  },
});

// --- Unsubscribing (lib/mailOff.ts) ---

/** What a link of ours switches, and whether it is off already; null for any other. */
export const offState = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const known = await readOff(token);
    const id = known && ctx.db.normalizeId('users', known.userId);
    const user = id && (await ctx.db.get(id));
    return user && known ? { kind: known.kind, off: !!user.mailOff?.includes(known.kind) } : null;
  },
});

/** From the link's page or the mail program's own button: the link is the proof, nobody signs in. False for a link that is not ours. */
export const setOff = mutation({
  args: { token: v.string(), off: v.boolean() },
  returns: v.boolean(),
  handler: async (ctx, { token, off }) => {
    const known = await readOff(token);
    const id = known && ctx.db.normalizeId('users', known.userId);
    if (!known || !id || !(await ctx.db.get(id))) return false;
    await switchMail(ctx, id, known.kind, off);
    return true;
  },
});

export async function switchMail(ctx: MutationCtx, userId: Id<'users'>, kind: OffKind, off: boolean) {
  const rest = ((await ctx.db.get(userId))?.mailOff ?? []).filter((k) => k !== kind);
  const mailOff = off ? [...rest, kind] : rest;
  await ctx.db.patch(userId, { mailOff: mailOff.length ? mailOff : undefined });
}
