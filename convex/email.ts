import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction, internalMutation } from './_generated/server';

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
    if (!link) throw new Error('magic link missing from email text');
    await ctx.scheduler.runAfter(0, internal.email.deliver, {
      apiKey: options.apiKey,
      from,
      to,
      subject: 'Dein Login-Link für mitda',
      text: `Hi!\n\nMit diesem Link bist du bei mitda angemeldet (gilt 10 Minuten, nur einmal und nur auf dem Gerät, auf dem du ihn angefordert hast):\n\n${link}\n\nDu hast nichts angefordert? Dann ignorier die Mail einfach.\n\nmitda`,
      attempt: 0,
      maxAttempts: options.retryAttempts,
      backoffMs: options.initialBackoffMs,
    });
    return 'scheduled';
  },
});

export const deliver = internalAction({
  args: {
    apiKey: v.string(),
    from: v.string(),
    to: v.array(v.string()),
    subject: v.string(),
    text: v.string(),
    attempt: v.number(),
    maxAttempts: v.number(),
    backoffMs: v.number(),
  },
  handler: async (ctx, args) => {
    const { apiKey, attempt, maxAttempts, backoffMs, ...mail } = args;
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(mail),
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
