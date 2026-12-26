// Daily (convex/crons.ts): what the privacy policy promises to delete, outside the tables that clean up after themselves.
import { internal } from './_generated/api';
import { internalMutation } from './_generated/server';
import { CITY_TZ, DAY, localDate } from './lib/time';

export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    // By window, not creation: a key that is still hit keeps its old row, which must not block the batch.
    const limits = await ctx.db
      .query('rateLimits')
      .withIndex('by_window', (q) => q.lt('windowStart', Date.now() - DAY))
      .take(500);
    // Audit entries and redemptions go after 3 years.
    const old = Date.now() - 3 * 365 * DAY;
    const [logs, redeemed] = await Promise.all([
      ctx.db.query('auditLog').withIndex('by_creation_time', (q) => q.lt('_creationTime', old)).take(200),
      ctx.db.query('redemptions').withIndex('by_creation_time', (q) => q.lt('_creationTime', old)).take(200),
    ]);
    // The feed's anonymous outcome rows (convex/learn.ts): the fit reads the newest, nothing needs the rest.
    const outcomes = await ctx.db.query('outcomes').withIndex('by_creation_time', (q) => q.lt('_creationTime', Date.now() - 90 * DAY)).take(500);
    // The model's memory after a year (docs/tech/AI.md), its day counts after 400 days, what it wrote into a form nobody saved after a day.
    // A page drafted and never taken over, and an event's texts to post (docs/tech/MANAGE.md "What we suggest"), after 90 days.
    const suggested = (await Promise.all((['placeDrafts', 'postTexts'] as const).map((t) => ctx.db.query(t).withIndex('by_creation_time', (q) => q.lt('_creationTime', Date.now() - 90 * DAY)).take(500)))).flat();
    // Searches without a result after 13 weeks.
    const misses = await ctx.db.query('searchMisses').withIndex('by_week', (q) => q.lt('week', localDate(Date.now() - 91 * DAY, CITY_TZ))).take(500);
    // What became of our mails after 30 days (docs/tech/MAIL.md).
    const mails = await ctx.db.query('mails').withIndex('by_creation_time', (q) => q.lt('_creationTime', Date.now() - 30 * DAY)).take(500);
    const boxed = await ctx.db.query('mailOutbox').withIndex('by_creation_time', (q) => q.lt('_creationTime', Date.now() - 30 * DAY)).take(100); // whole mails: fewer at once
    // What providers reported about our name after 90 days.
    const reports = await ctx.db.query('dmarcReports').withIndex('by_to', (q) => q.lt('to', Date.now() - 90 * DAY)).take(500);
    const [corrections, days, written] = await Promise.all([
      ctx.db.query('aiCorrections').withIndex('by_at', (q) => q.lt('at', Date.now() - 365 * DAY)).take(500),
      ctx.db.query('aiDays').withIndex('by_day', (q) => q.lt('day', localDate(Date.now() - 400 * DAY, CITY_TZ))).take(500),
      ctx.db.query('aiWritten').withIndex('by_creation_time', (q) => q.lt('_creationTime', Date.now() - DAY)).take(500),
    ]);
    await Promise.all([...limits, ...logs, ...redeemed, ...outcomes, ...corrections, ...days, ...written, ...suggested, ...misses, ...mails, ...boxed, ...reports].map((r) => ctx.db.delete(r._id)));
    // More left than one batch: continue right away instead of waiting a day.
    if ([corrections, days, written].some((x) => x.length === 500) || outcomes.length === 500 || misses.length === 500 || mails.length === 500 || boxed.length === 100 || reports.length === 500 || limits.length === 500 || logs.length === 200 || redeemed.length === 200) await ctx.scheduler.runAfter(0, internal.retention.cleanup, {});
  },
});
