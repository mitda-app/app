// The launch waitlist (docs/tech/SITE.md "Before launch"): the start page's form before the app is in the stores.
// Double opt-in: the address counts only once its link was opened. The answer never says whether an address is already on it.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import { internalMutation, mutation } from './_generated/server';
import { emailValue, isBanned } from './lib/bans';
import { isDisposable } from './lib/disposable';
import { env } from './lib/env';
import { render } from './lib/mail';
import { normalEmail } from './lib/loginCode';
import { caller, hit } from './lib/rateLimit';
import { isEmail, newToken, PENDING_TTL_MS } from './lib/waitlist';

export const join = mutation({
  args: { email: v.string() },
  handler: async (ctx, args): Promise<'sent'> => {
    const email = normalEmail(args.email);
    if (!isEmail(email)) throw new ConvexError('bad email');
    if (isDisposable(email)) throw new ConvexError('disposable email');
    const who = await caller(ctx);
    // Per IP: a crowd on one Wi-Fi signs up together. The mails per address below keep it from spamming anyone.
    await hit(ctx, `waitlist:${who.key}`, who.user ? 5 : 50, 3_600_000);
    // The address is anyone's: at most 2 confirmation mails a day to it, whoever asks.
    const value = await emailValue(email);
    await hit(ctx, `waitlist-mail:${value}`, 2, 86_400_000);
    if (await isBanned(ctx, value)) return 'sent';

    const row = await ctx.db
      .query('waitlist')
      .withIndex('by_email', (q) => q.eq('email', email))
      .unique();
    if (row?.confirmedAt) return 'sent';
    const token = newToken();
    if (row) await ctx.db.patch(row._id, { token });
    else {
      const id = await ctx.db.insert('waitlist', { email, token });
      await ctx.scheduler.runAfter(PENDING_TTL_MS, internal.waitlist.expire, { id });
    }
    if (!env.RESEND_API_KEY) return 'sent';
    const link = `${env.SITE_URL}/warteliste?t=${token}`;
    await ctx.scheduler.runAfter(0, internal.email.deliver, {
      apiKey: env.RESEND_API_KEY,
      from: env.AUTH_EMAIL_FROM,
      to: [email],
      subject: 'Ein Klick noch, dann sagen wir dir Bescheid',
      // Double opt-in: the one promise (one mail, then gone) is the whole pitch, so it is said before the button.
      ...render({
        preheader: 'Bestätig kurz, dann schreiben wir dir genau eine Mail: wenn die App da ist.',
        title: 'Ein Klick noch.',
        lines: [
          'Sobald mitda im App Store und bei Google Play ist, schreiben wir dir genau eine Mail. Danach ist deine Adresse weg. Kein Newsletter, versprochen.',
        ],
        cta: { label: 'Ja, sag mir Bescheid ›', url: link },
        after: [
          { text: 'Du kennst einen Laden, der rein sollte? Je mehr Places dabei sind, desto mehr ist los, wenn’s losgeht.', link: { label: 'Schick ihm diese Seite', url: `${env.SITE_URL}/for-places` } },
          { text: 'Doch nicht?', link: { label: 'Adresse sofort löschen', url: `${link}&stop=1` } },
        ],
        footer: 'Du hast dich nicht eingetragen? Dann ignorier die Mail. Ohne Klick ist die Adresse in 48 Stunden gelöscht.',
      }),
      attempt: 0,
      maxAttempts: 3,
      backoffMs: 2000,
    });
    return 'sent';
  },
});

/** The link from the mail. `leave`: take the address off instead. */
export const confirm = mutation({
  args: { token: v.string(), leave: v.optional(v.boolean()) },
  handler: async (ctx, { token, leave }): Promise<'ok' | 'left' | 'gone'> => {
    const row = await ctx.db.query('waitlist').withIndex('by_token', (q) => q.eq('token', token)).unique();
    if (!row) return leave ? 'left' : 'gone';
    if (leave) {
      await ctx.db.delete(row._id);
      return 'left';
    }
    if (!row.confirmedAt) await ctx.db.patch(row._id, { confirmedAt: Date.now() });
    return 'ok';
  },
});

export const expire = internalMutation({
  args: { id: v.id('waitlist') },
  handler: async (ctx, { id }) => {
    const row = await ctx.db.get(id);
    if (row && !row.confirmedAt) await ctx.db.delete(id);
  },
});
