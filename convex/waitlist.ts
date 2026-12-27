// The launch waitlist (docs/tech/SITE.md "Before launch"): the start page's form before the app is in the stores.
// Double opt-in: the address counts only once its link was opened. The answer never says whether an address is already on it.
// At launch an admin releases the one mail (`launch`); the hourly job sends it, a day's share at a time, and each address goes with its mail.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import { internalMutation, mutation, query } from './_generated/server';
import { audit, requireAdmin } from './lib/access';
import { emailValue, isBanned } from './lib/bans';
import { isDisposable } from './lib/disposable';
import { env } from './lib/env';
import { isEmail, normalEmail } from './lib/loginCode';
import { caller, hit } from './lib/rateLimit';
import { launchMail, waitlistMail } from './lib/mail';
import { langOf } from './lib/notify';
import { mailShareLeft, mailTo } from './lib/send';
import { DAY, HOUR } from './lib/time';
import { newToken } from './lib/token';
import { LAUNCH_SPARED, PENDING_TTL_MS } from './lib/waitlist';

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
    const lang = langOf(args.lang);
    if (row) await ctx.db.patch(row._id, { token, lang });
    else {
      const id = await ctx.db.insert('waitlist', { email, token, lang });
      await ctx.scheduler.runAfter(PENDING_TTL_MS, internal.waitlist.expire, { id });
    }
    const link = `${env.SITE_URL}/waitlist?t=${token}`;
    // In the language of the page the address was typed on; German when it doesn't say (lib/mail.ts).
    const { subject, mail } = waitlistMail(link, lang);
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

// --- The launch mail (docs/tech/SITE.md "Waitlist") ---

/** For the admin page "Mails": how many confirmed addresses still wait, and whether the mail was released. */
export const standing = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    // shortcut: counts up to 5000 rows; keep a counter if the list ever gets longer.
    const rows = await ctx.db.query('waitlist').withIndex('by_confirmed', (q) => q.gt('confirmedAt', 0)).take(5000);
    return { waiting: rows.length, released: !!(await ctx.db.query('waitlistLaunch').first()) };
  },
});

/** An admin releases the launch mail, once and for good. Who confirms later still gets it, from the next run. */
export const launch = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const user = await requireAdmin(ctx);
    if (await ctx.db.query('waitlistLaunch').first()) return null; // tapped twice
    await ctx.db.insert('waitlistLaunch', { by: user._id });
    await audit(ctx, { user, asAdmin: true }, 'admin.waitlist.launch', {});
    return null;
  },
});

/** Hourly: as many launch mails as the day still allows, who confirmed first comes first. */
export const launchDue = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    // Without a key `mailTo` sends nothing, and the address would be gone all the same.
    if (!env.RESEND_API_KEY || !(await ctx.db.query('waitlistLaunch').first())) return null;
    const left = (await mailShareLeft(ctx)) - LAUNCH_SPARED;
    if (left <= 0) return null;
    const rows = await ctx.db.query('waitlist').withIndex('by_confirmed', (q) => q.gt('confirmedAt', 0)).take(left);
    // A second apart: the sender refuses a burst.
    for (const [i, r] of rows.entries()) await ctx.scheduler.runAfter(i * 1000, internal.waitlist.sendLaunch, { id: r._id });
    return null;
  },
});

/** One address: its mail goes into the outbox and the address off the list in one step, so nobody gets it twice. */
export const sendLaunch = internalMutation({
  args: { id: v.id('waitlist') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const row = await ctx.db.get(id);
    if (!row) return null; // left in the meantime
    await ctx.db.delete(id);
    const { subject, mail } = launchMail(env.SITE_URL, langOf(row.lang));
    await mailTo(ctx, 'launch', row.email, subject, mail); // not `standIn`: launchDue kept to the share, and a dropped one would be lost
    return null;
  },
});
