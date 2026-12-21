import { v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import { query } from './_generated/server';
import { DAY } from './lib/time';
const MAX = 5000; // shortcut: one sitemap file holds 50 000 URLs; split it into an index when Chemnitz alone nears this

/**
 * What the sitemap lists (src/app/+middleware.ts, docs/tech/SEO.md): every published place and every published event
 * from yesterday on, every published list and every author who has one. Only ids, slugs and dates, all public anyway.
 */
export const sitemap = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    const cities = await ctx.db.query('cities').collect();
    const events: { id: string; at: number }[] = [];
    const places: { id: string; at: number }[] = [];
    const guides: { slug: string; at: number }[] = [];
    const authors = new Map<string, number>(); // author id → their newest check
    // MAX is one budget over all cities, so the reads stop with it instead of reading MAX per city.
    for (const city of cities) {
      const [upcoming, open, lists] = await Promise.all([
        ctx.db
          .query('events')
          .withIndex('by_city_status_start', (q) => q.eq('cityId', city._id).eq('status', 'published').gte('startsAt', now - DAY))
          .take(MAX - events.length),
        ctx.db
          .query('places')
          .withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'published'))
          .take(MAX - places.length),
        ctx.db
          .query('guides')
          .withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'published'))
          .take(MAX - guides.length),
      ]);
      for (const e of upcoming) events.push({ id: e._id, at: e.verifiedAt });
      for (const p of open) places.push({ id: p._id, at: p.verifiedAt });
      for (const g of lists) {
        guides.push({ slug: g.slug, at: g.checkedAt });
        authors.set(g.authorId, Math.max(authors.get(g.authorId) ?? 0, g.checkedAt));
      }
    }
    const writers = await Promise.all([...authors].map(async ([id, at]) => ({ slug: (await ctx.db.get(id as Id<'authors'>))?.slug, at })));
    return { events, places, guides, authors: writers.flatMap((w) => (w.slug ? [{ slug: w.slug, at: w.at }] : [])) };
  },
});
