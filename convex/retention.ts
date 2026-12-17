// Daily (convex/crons.ts): what the privacy policy promises to delete, outside the tables that clean up after themselves.
import { internal } from './_generated/api';
import { internalMutation } from './_generated/server';
import { DAY } from './lib/time';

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
    await Promise.all([...limits, ...logs, ...redeemed, ...outcomes].map((r) => ctx.db.delete(r._id)));
    // More left than one batch: continue right away instead of waiting a day.
    if (outcomes.length === 500 || limits.length === 500 || logs.length === 200 || redeemed.length === 200) await ctx.scheduler.runAfter(0, internal.retention.cleanup, {});
  },
});
