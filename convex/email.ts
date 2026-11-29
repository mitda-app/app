import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction, internalMutation, mutation } from './_generated/server';
import { emailValue, isBanned } from './lib/bans';
import { isDisposable } from './lib/disposable';
import { checkCode, CODE_TTL_MS, newCode, normalEmail } from './lib/loginCode';
import { render } from './lib/mail';
import { hit } from './lib/rateLimit';
import { DAY } from './lib/time';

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
    // The library's copy is English; mitda speaks German (du-form). Only the link is taken from it.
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
    await ctx.scheduler.runAfter(0, internal.email.deliver, {
      apiKey: options.apiKey,
      from,
      to,
      subject: `${code} ist dein Code für mitda`,
      // The code leads (subject and preview show it, so most never open the mail). The device rule is said once, with the way around it.
      ...render({
        preheader: 'Gilt 10 Minuten. Tippen oder Code eingeben, beides geht.',
        title: 'Fast mitda.',
        lines: ['Ein Tipp, und du bist drin.'],
        cta: { label: 'Anmelden ›', url: link },
        codeLabel: 'Oder gib diesen Code dort ein, wo du dich gerade anmeldest:',
        code,
        after: [
          'Gilt 10 Minuten und nur einmal. Der Button klappt nur auf dem Gerät, auf dem du die Mail angefordert hast. Liest du sie woanders, nimm einfach den Code.',
        ],
        footer: 'Du wolltest dich nicht anmelden? Dann ignorier die Mail. Ohne den Code kommt niemand in dein Konto.',
      }),
      attempt: 0,
      maxAttempts: options.retryAttempts,
      backoffMs: options.initialBackoffMs,
    });
    return 'scheduled';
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

export const deliver = internalAction({
  args: {
    apiKey: v.string(),
    from: v.string(),
    to: v.array(v.string()),
    subject: v.string(),
    text: v.string(),
    html: v.optional(v.string()),
    replyTo: v.optional(v.string()), // conversations: t-<token>@REPLY_DOMAIN (docs/tech/ADMIN.md)
    headers: v.optional(v.record(v.string(), v.string())),
    attempt: v.number(),
    maxAttempts: v.number(),
    backoffMs: v.number(),
  },
  handler: async (ctx, args) => {
    const { apiKey, attempt, maxAttempts, backoffMs, replyTo, ...mail } = args;
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...mail, ...(replyTo ? { reply_to: replyTo } : {}) }),
      signal: AbortSignal.timeout(10_000),
    }).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }));
    if (res.ok) return;
    const detail = await res.text();
    // 4xx other than 429 won't heal by retrying (bad key, unverified domain).
    if (attempt + 1 >= maxAttempts || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
      throw new Error(`Resend failed (${res.status}): ${detail}`);
    }
    await ctx.scheduler.runAfter(backoffMs * 2 ** attempt, internal.email.deliver, { ...args, attempt: attempt + 1 });
  },
});
