// The launch waitlist (docs/tech/SITE.md "Before launch"): the start page's form before the app is in the stores.
// Double opt-in: the address counts only once its link was opened. The answer never says whether an address is already on it.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import { internalMutation, mutation } from './_generated/server';
import { emailValue, isBanned } from './lib/bans';
import { isDisposable } from './lib/disposable';
import { env } from './lib/env';
import { isEmail, normalEmail } from './lib/loginCode';
import { caller, hit } from './lib/rateLimit';
import { waitlistMail } from './lib/mail';
import { langOf } from './lib/notify';
import { mailShareLeft, mailTo } from './lib/send';
import { DAY, HOUR } from './lib/time';
import { newToken } from './lib/token';
import { PENDING_TTL_MS } from './lib/waitlist';

export const join = mutation({
  // `lang`: the language of the page the form is on ('en' gets the English mail).
  args: { email: v.string(), lang: v.optional(v.string()) },
  handler: async (ctx, args): Promise<'sent'> => {
    const email = normalEmail(args.email);
    if (!isEmail(email)) throw new ConvexError('bad email');
    if (isDisposable(email)) throw new ConvexError('disposable email');
    // The answer says "check your inbox": no mail left today is said, not swallowed.
    if (!(await mailShareLeft(ctx))) throw new ConvexError('rate limited');
    const who = await caller(ctx);
    // Per IP: a crowd on one Wi-Fi signs up together. The mails per address below keep it from spamming anyone.
    await hit(ctx, `waitlist:${who.key}`, who.user ? 5 : 50, HOUR);
    // The address is anyone's: at most 2 confirmation mails a day to it, whoever asks.
    const value = await emailValue(email);
    await hit(ctx, `waitlist-mail:${value}`, 2, DAY);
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
    const link = `${env.SITE_URL}/waitlist?t=${token}`;
    // In the language of the page the address was typed on; German when it doesn't say (lib/mail.ts).
    const { subject, mail } = waitlistMail(link, langOf(args.lang));
    await mailTo(ctx, 'waitlist', email, subject, mail, 2000, { standIn: true }); // anyone can trigger it: never out of the sign-in codes' share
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
