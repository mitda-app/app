import { internal } from './_generated/api';
import { internalMutation } from './_generated/server';

// There is no seed data any more: everything in the app comes from venues, organizers and the finder.
// One-off cleanup of what older seeds left behind (places, events, deals and what hangs off them); users, organizers, cities and towns stay.
// Run: npx convex run seed:clear. Repeats itself until every table is empty.
const TABLES = ['votes', 'plans', 'lists', 'follows', 'redemptions', 'visits', 'evenings', 'walks', 'drops', 'finds', 'opens', 'deals', 'events', 'eventSeries', 'places'] as const;

export const clear = internalMutation({
  args: {},
  handler: async (ctx) => {
    let left = false;
    for (const t of TABLES) {
      const rows = await ctx.db.query(t).take(300);
      for (const r of rows) await ctx.db.delete(r._id);
      if (rows.length === 300) left = true;
    }
    if (left) await ctx.scheduler.runAfter(0, internal.seed.clear, {});
  },
});
