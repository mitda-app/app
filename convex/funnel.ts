import { v } from 'convex/values';

import { internalMutation, internalQuery, type QueryCtx } from './_generated/server';
import { pickReport } from './lib/picks';
import { hit } from './lib/rateLimit';
import { DAY, MIN } from './lib/time';

const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * Vote page funnel and "Für dich" picks: one more for `step` today (UTC). Counts only: no token, no user, and the IP just as the salted
 * hash of the rate limit. Internal: clients count via POST /funnel (convex/http.ts), which whitelists the step.
 */
export const count = internalMutation({
  args: { step: v.string(), ipHash: v.string() },
  handler: async (ctx, { step, ipHash }) => {
    // The picks count in their own window, so a feed session never uses up the vote page's counts on the same IP.
    // Per IP: big enough for a group voting from one Wi-Fi; only counts are at stake.
    await hit(ctx, `${step.startsWith('pick_') ? 'picks' : 'funnel'}:${ipHash}`, 600, 10 * MIN);
    const day = dayOf(Date.now());
    const row = await ctx.db
      .query('funnel')
      .withIndex('by_day_step', (q) => q.eq('day', day).eq('step', step))
      .unique();
    if (row) await ctx.db.patch(row._id, { count: row.count + 1 });
    else await ctx.db.insert('funnel', { day, step, count: 1 });
  },
});

const last30Days = (ctx: QueryCtx) =>
  ctx.db
    .query('funnel')
    .withIndex('by_day_step', (q) => q.gte('day', dayOf(Date.now() - 29 * DAY)))
    .collect();

/** `npx convex run funnel:report`: the last 30 days, oldest first. */
export const report = internalQuery({
  args: {},
  handler: async (ctx) => (await last30Days(ctx)).map(({ day, step, count }) => ({ day, step, count })),
});

/** `npx convex run funnel:picks`: the "Für dich" picks of the last 30 days per reason kind: shown, opened, rate. */
export const picks = internalQuery({
  args: {},
  handler: async (ctx) => pickReport(await last30Days(ctx)),
});
