// Daily (convex/crons.ts): what the privacy policy promises to delete, outside the tables that clean up after themselves.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Id, TableNames } from './_generated/dataModel';
import { internalMutation } from './_generated/server';
import { countRound } from './campaigns';
import { CITY_TZ, DAY, localDate } from './lib/time';

type Aged = 'auditLog' | 'outcomes' | 'placeDrafts' | 'postTexts' | 'mails' | 'mailOutbox' | 'aiWritten' | 'notifications';

export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const ago = (days: number) => now - days * DAY;
    /** Deletes one batch; true when more is left. */
    const drop = async (cap: number, rows: { take(n: number): Promise<{ _id: Id<TableNames> }[]> }) => {
      const old = await rows.take(cap);
      await Promise.all(old.map((r) => ctx.db.delete(r._id)));
      return old.length === cap;
    };
    const aged = (table: Aged, days: number) => ctx.db.query(table).withIndex('by_creation_time', (q) => q.lt('_creationTime', ago(days)));
    // One after the other: rounds of one campaign's deal share its counter.
    const rounds = await ctx.db.query('redemptions').withIndex('by_creation_time', (q) => q.lt('_creationTime', ago(3 * 365))).take(200);
    for (const r of rounds) {
      await countRound(ctx, r, null);
      await ctx.db.delete(r._id);
    }
    const left = await Promise.all([
      rounds.length === 200,
      // Each counter once its own window is over: some run for weeks, and one that is dropped early starts again at zero.
      drop(500, ctx.db.query('rateLimits').withIndex('by_until', (q) => q.gt('until', 0).lt('until', now))),
      // From before `until`: none of those windows that still matter is longer than a day.
      drop(500, ctx.db.query('rateLimits').withIndex('by_until', (q) => q.eq('until', undefined).lt('windowStart', ago(1)))),
      drop(200, aged('auditLog', 3 * 365)),
      // The feed's anonymous outcome rows (convex/learn.ts): the fit reads the newest, nothing needs the rest.
      drop(500, aged('outcomes', 90)),
      // A page drafted and never taken over, and an event's texts to post (docs/tech/MANAGE.md "What we suggest").
      drop(500, aged('placeDrafts', 90)),
      drop(500, aged('postTexts', 90)),
      // Searches without a result after 13 weeks.
      drop(500, ctx.db.query('searchMisses').withIndex('by_week', (q) => q.lt('week', localDate(ago(91), CITY_TZ)))),
      // What became of our mails (docs/tech/MAIL.md), and the whole mails: fewer at once.
      drop(500, aged('mails', 30)),
      drop(100, aged('mailOutbox', 30)),
      // Notices in the activity list, read or not.
      drop(500, aged('notifications', 90)),
      // Mails that came in: the text stands in the conversation, the row only keeps one told twice from being filed twice.
      // One nobody could place waits longer (the inbox's `mail` lane). Not 'new': that one is still being fetched (inbound.ts).
      ...(['posted', 'skipped', 'dismissed', 'unmatched'] as const).map((status) =>
        drop(200, ctx.db.query('inboundMail').withIndex('by_status', (q) => q.eq('status', status).lt('_creationTime', ago(status === 'unmatched' ? 180 : 30)))),
      ),
      // Team invites, used or not, a month after they ran out: until then the link's page still says so.
      drop(200, ctx.db.query('invites').withIndex('by_expires', (q) => q.lt('expiresAt', ago(30)))),
      // What providers reported about our name.
      drop(500, ctx.db.query('dmarcReports').withIndex('by_to', (q) => q.lt('to', ago(90)))),
      // The model's memory after a year (docs/tech/AI.md), its day counts after 400 days, what it wrote into a form nobody saved after a day.
      drop(500, ctx.db.query('aiCorrections').withIndex('by_at', (q) => q.lt('at', ago(365)))),
      drop(500, ctx.db.query('aiDays').withIndex('by_day', (q) => q.lt('day', localDate(ago(400), CITY_TZ)))),
      drop(500, aged('aiWritten', 1)),
    ]);
    // More left than one batch: continue right away instead of waiting a day.
    if (left.some(Boolean)) await ctx.scheduler.runAfter(0, internal.retention.cleanup, {});
  },
});

/** What only holds for minutes or an hour (a sign-in's nonce, link and code, a key to the dashboard), once that is over and nobody used it up. */
export const expire = internalMutation({
  args: { id: v.union(v.id('googleNonces'), v.id('linkIntents'), v.id('loginCodes'), v.id('databaseKeys')) },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    if (await ctx.db.get(id)) await ctx.db.delete(id);
    return null;
  },
});
