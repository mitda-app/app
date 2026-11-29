import { v } from 'convex/values';

import { query } from './_generated/server';
import { DAY } from './lib/time';
const MAX = 5000; // shortcut: one sitemap file holds 50 000 URLs; split it into an index when Chemnitz alone nears this

/**
 * What the sitemap lists (src/app/+middleware.ts, docs/tech/SEO.md): every published place and every published event
 * from yesterday on. Only ids and dates, all public anyway (the feed lists the same).
 */
export const sitemap = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    const cities = await ctx.db.query('cities').collect();
    const events: { id: string; at: number }[] = [];
    const places: { id: string; at: number }[] = [];
    for (const city of cities) {
      const upcoming = await ctx.db
        .query('events')
        .withIndex('by_city_status_start', (q) => q.eq('cityId', city._id).eq('status', 'published').gte('startsAt', now - DAY))
        .take(MAX);
      for (const e of upcoming) events.push({ id: e._id, at: e.verifiedAt });
      const open = await ctx.db
        .query('places')
        .withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'published'))
        .take(MAX);
      for (const p of open) places.push({ id: p._id, at: p.verifiedAt });
    }
    return { events: events.slice(0, MAX), places: places.slice(0, MAX) };
  },
});
