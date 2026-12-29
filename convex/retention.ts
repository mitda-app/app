// Daily (convex/crons.ts): what the privacy policy promises to delete, outside the tables that clean up after themselves.
import { internal } from './_generated/api';
import type { Id, TableNames } from './_generated/dataModel';
import { internalMutation } from './_generated/server';
import { CITY_TZ, DAY, localDate } from './lib/time';

type Aged = 'auditLog' | 'redemptions' | 'outcomes' | 'placeDrafts' | 'postTexts' | 'mails' | 'mailOutbox' | 'aiWritten';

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
    const left = await Promise.all([
      // Each counter once its own window is over: some run for weeks, and one that is dropped early starts again at zero.
      drop(500, ctx.db.query('rateLimits').withIndex('by_until', (q) => q.gt('until', 0).lt('until', now))),
      // From before `until`: none of those windows that still matter is longer than a day.
      drop(500, ctx.db.query('rateLimits').withIndex('by_until', (q) => q.eq('until', undefined).lt('windowStart', ago(1)))),
      drop(200, aged('auditLog', 3 * 365)),
      drop(200, aged('redemptions', 3 * 365)),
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
