import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction, internalMutation, mutation, query, type MutationCtx } from './_generated/server';
import { logMail } from './mails';
import { emailValue, isBanned } from './lib/bans';
import { isDisposable } from './lib/disposable';
import { env } from './lib/env';
import { checkCode, CODE_TTL_MS, newCode, normalEmail } from './lib/loginCode';
import { loginMail, render } from './lib/mail';
import { codeProblem, MAIL_TAG, refusal, retryable } from './lib/mailState';
import { langOf } from './lib/notify';
import { hit, tryHit } from './lib/rateLimit';
import { MAIL_DAY, MAIL_KEPT, mailDayKey } from './lib/send';
import { emailKey } from './lib/signIns';
import { DAY } from './lib/time';
import { vMailKind } from './schema';

// Called by the magic-link method with the @convex-dev/resend `sendEmail` arguments (same shape, so it is a drop-in).
export const send = internalMutation({
  args: {
    options: v.object({ apiKey: v.string(), testMode: v.boolean(), initialBackoffMs: v.number(), retryAttempts: v.number() }),
    from: v.string(),
    to: v.array(v.string()),
    subject: v.string(),
    text: v.optional(v.string()),
    html: v.optional(v.string()),
  },
  handler: async (ctx, { options, from, to, text }) => {
    // The library's copy is not ours: only the link is taken from it.
    const link = text?.match(/https?:\/\/\S+/)?.[0];
    const token = link && new URL(link).searchParams.get('code');
    if (!link || !token) throw new Error('magic link missing from email text');
    // On top of Convex Auth's 5/h per address and 20/h per IP (docs/tech/AUTH.md "Email limits"). Thrown, so the
    // client shows why (sign-in.tsx) and no challenge is left behind.
    const email = normalEmail(to[0]);
    if (isDisposable(email)) throw new ConvexError('disposable email');
    const value = await emailValue(email);
    // Full bans only: a soft-banned account may still sign in and see that it's banned; users.createUser refuses new ones.
    if ((await isBanned(ctx, value))?.full) throw new ConvexError('banned');
    await hit(ctx, `mail:${value}`, 10, DAY);
    // The typed alternative to the link: same sign-in, so it also works only on the device that asked.
    const code = newCode();
    const old = await ctx.db
      .query('loginCodes')
      .withIndex('by_email', (q) => q.eq('email', email))
      .unique();
    if (old) await ctx.db.delete(old._id);
    const id = await ctx.db.insert('loginCodes', { email, code, token, tries: 0, expiresAt: Date.now() + CODE_TTL_MS });
    await ctx.scheduler.runAfter(CODE_TTL_MS, internal.email.dropCode, { id });
    // In the language of the account this address signs in to; a new address has none yet, so German.
    const known = await ctx.db
      .query('signIns')
      .withIndex('by_email', (q) => q.eq('emailKey', emailKey(email)))
      .first();
    const { subject, mail } = loginMail(code, link, langOf(known && (await ctx.db.get(known.userId))?.lang));
    await countMail(ctx, false);
    await ctx.scheduler.runAfter(0, internal.email.deliver, {
      row: await logMail(ctx, 'login', email, 'queued'),
      from,
      to,
      subject,
      ...render(mail),
      attempt: 0,
      maxAttempts: options.retryAttempts,
      backoffMs: options.initialBackoffMs,
    });
    return 'scheduled';
  },
});

/**
 * Counts one mail of the UTC day (the sender counts what comes in too: inbound.accept); false when it must not go: a mail that only stands in for a push, once the
 * share for such mails is used (lib/send.ts). Every other mail is counted and always goes.
 */
export async function countMail(ctx: MutationCtx, standIn: boolean) {
  // A cap no day reaches for the mails that always go: they are counted, never stopped here.
  return tryHit(ctx, mailDayKey(Date.now()), standIn ? MAIL_DAY - MAIL_KEPT : 1_000_000, 2 * DAY);
}

const vMail = {
  apiKey: v.optional(v.string()), // only in jobs an older backend queued: the key is read from env, never kept in a scheduled job's args
  from: v.string(),
  to: v.array(v.string()),
  subject: v.string(),
  text: v.string(),
  html: v.optional(v.string()),
  replyTo: v.optional(v.string()), // conversations: t-<token>@REPLY_DOMAIN (docs/tech/ADMIN.md)
  headers: v.optional(v.record(v.string(), v.string())),
  termsNotice: v.optional(v.object({ who: v.union(v.id('organizers'), v.id('users')), version: v.string() })), // changed terms: noted on the venue or account once the mail is out
  row: v.optional(v.id('mails')), // where what becomes of it is noted (convex/mails.ts)
  attempt: v.number(),
  maxAttempts: v.number(),
  backoffMs: v.number(),
};

/** Every mail but the sign-in code passes here (lib/send.ts `mailTo`): counted, then handed to `deliver`. */
export const out = internalMutation({
  args: { ...vMail, standIn: v.optional(v.boolean()), kind: vMailKind, messageId: v.optional(v.id('messages')) },
  returns: v.null(),
  handler: async (ctx, { standIn, kind, messageId, ...mail }) => {
    const goes = await countMail(ctx, !!standIn);
    const row = await logMail(ctx, kind, mail.to[0], goes ? 'queued' : 'dropped', messageId);
    const { attempt: _, ...args } = mail;
    await ctx.db.insert('mailOutbox', { mail: row, args }); // until the sender takes it (convex/mails.ts)
    if (goes) await ctx.scheduler.runAfter(0, internal.email.deliver, { ...mail, row });
    else console.warn("mail not sent: the day's share for stand-in mails is used"); // no subject: it can carry a name
    return null;
  },
});

export const dropCode = internalMutation({
  args: { id: v.id('loginCodes') },
  handler: async (ctx, { id }) => {
    if (await ctx.db.get(id)) await ctx.db.delete(id);
  },
});

/**
 * The typed code from the email → that email's link code, which the client then redeems with its device secret
 * (`signInWithEmailMagicLink`), exactly as if the link was opened. MAX_TRIES wrong guesses end the code.
 */
export const redeemCode = mutation({
  args: { email: v.string(), code: v.string() },
  handler: async (ctx, args): Promise<{ token: string } | { error: 'wrong' | 'tooMany' | 'expired' }> => {
    const row = await ctx.db
      .query('loginCodes')
      .withIndex('by_email', (q) => q.eq('email', normalEmail(args.email)))
      .unique();
    const result = checkCode(row, args.code, Date.now());
    if (!row || result === 'expired') return { error: 'expired' };
    // Returned, not thrown: a thrown error would roll back the counted try.
    if (result === 'wrong') {
      await ctx.db.patch(row._id, { tries: row.tries + 1 });
      return { error: 'wrong' };
    }
    await ctx.db.delete(row._id);
    return result === 'ok' ? { token: row.token } : { error: 'tooMany' };
  },
});

/**
 * For the page that waits for a sign-in code: whether its mail did not arrive, and why. Only while the code is alive, so
 * it says nothing about an address nobody is signing in with right now.
 */
export const codeLost = query({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const email = normalEmail(args.email);
    const code = await ctx.db.query('loginCodes').withIndex('by_email', (q) => q.eq('email', email)).unique();
    if (!code) return null;
    // Of this code's mail only: an earlier try says nothing about the one on its way.
    const mails = await ctx.db.query('mails').withIndex('by_to', (q) => q.eq('to', email).gte('_creationTime', code._creationTime)).take(20);
    const mail = mails.find((m) => m.kind === 'login');
    return mail ? codeProblem(mail.state, mail.soft) : null;
  },
});

export const deliver = internalAction({
  args: vMail,
  handler: async (ctx, args): Promise<void> => {
    const { apiKey: queued, attempt, maxAttempts, backoffMs, replyTo, termsNotice, row, ...mail } = args;
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      // The key: a try that timed out on our side may have gone through, and the next one must not send it twice.
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY || queued}`, 'Content-Type': 'application/json', ...(row && { 'Idempotency-Key': row }) },
      body: JSON.stringify({ ...mail, ...(replyTo ? { reply_to: replyTo } : {}), ...(row && { tags: [{ name: MAIL_TAG, value: row }] }) }),
      signal: AbortSignal.timeout(10_000),
    }).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message, json: async () => null }));
    if (res.ok) {
      const mailId = String(((await res.json().catch(() => null)) as { id?: string } | null)?.id ?? '');
      if (row) await ctx.runMutation(internal.mails.note, { id: row, mailId });
      // Its id tells a bounce later who was not reached.
      if (termsNotice) await ctx.runMutation(internal.legal.mailed, { ...termsNotice, mailId });
      return;
    }
    const detail = await res.text();
    // A bad key, an unverified domain or a used-up day won't heal by retrying.
    if (attempt + 1 >= maxAttempts || !retryable(res.status, detail)) {
      if (row) await ctx.runMutation(internal.mails.note, { id: row, reason: refusal(res.status, detail) });
      throw new Error(`Resend failed (${res.status}): ${detail}`);
    }
    await ctx.scheduler.runAfter(backoffMs * 2 ** attempt, internal.email.deliver, { ...mail, replyTo, termsNotice, row, maxAttempts, backoffMs, attempt: attempt + 1 });
  },
});
