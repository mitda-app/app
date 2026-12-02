import { v } from 'convex/values';

import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from './_generated/server';
import { cityBySlug } from './lib/city';
import { pickReport } from './lib/picks';
import { dayOf } from './lib/pulse';
import { hit } from './lib/rateLimit';
import { DAY, MIN } from './lib/time';

/** `by` more for `step` on `day` (UTC 'YYYY-MM-DD'). With `set`, `by` becomes the count, so a re-run does not double. */
export async function bump(ctx: MutationCtx, day: string, step: string, by = 1, set = false) {
  // shortcut: one row per step and day, so concurrent counts of one step conflict and Convex retries; shard the row when the logs show failed retries.
  const row = await ctx.db
    .query('funnel')
    .withIndex('by_day_step', (q) => q.eq('day', day).eq('step', step))
    .unique();
  if (row) await ctx.db.patch(row._id, { count: set ? by : row.count + by });
  else await ctx.db.insert('funnel', { day, step, count: by });
}

/**
 * Vote page funnel and "Für dich" picks: one more for `step` today (UTC). Counts only: no token, no user, and the IP just as the salted
 * hash of the rate limit. Internal: clients count via POST /funnel (convex/http.ts), which whitelists the step.
 * A `use_` step (convex/lib/pulse.ts) with a known city counts as `use_<step>@<slug>`.
 */
export const count = internalMutation({
  args: { step: v.string(), ipHash: v.string(), city: v.optional(v.string()) },
  handler: async (ctx, { step, ipHash, city }) => {
    const use = step.startsWith('use_');
    // The picks and the app's use steps count in their own windows, so a feed session never uses up the vote page's counts on the same IP.
    // Per IP: big enough for a group voting from one Wi-Fi; only counts are at stake.
    const window = step.startsWith('pick_') ? 'picks' : step.startsWith('x:') ? 'x' : use ? 'use' : 'funnel';
    await hit(ctx, `${window}:${ipHash}`, 600, 10 * MIN);
    await bump(ctx, dayOf(Date.now()), use && city && (await cityBySlug(ctx, city)) ? `${step}@${city}` : step);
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
