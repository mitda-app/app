import { v } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import { query } from './_generated/server';
import { activeDeal, dealValidAt } from './lib/deals';
import { feedWindow } from './lib/time';

const SAMPLE_CAP = 200; // shortcut: in-memory filtering, fine for one city; add filtered indexes past ~1k events/week

export const list = query({
  args: {
    citySlug: v.string(),
    range: v.union(v.literal('tonight'), v.literal('weekend')),
    // Client passes its clock; queries can't use Date.now() without losing caching.
    now: v.number(),
    free: v.optional(v.boolean()),
    deals: v.optional(v.boolean()),
    indoor: v.optional(v.boolean()),
    alcoholFree: v.optional(v.boolean()),
    category: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const city = await ctx.db
      .query('cities')
      .withIndex('by_slug', (q) => q.eq('slug', args.citySlug))
      .unique();
    if (!city) return [];

    const [from, to] = feedWindow(args.range, args.now, city.timezone);
    const events = await ctx.db
      .query('events')
      .withIndex('by_city_status_start', (q) =>
        q.eq('cityId', city._id).eq('status', 'published').gte('startsAt', from).lt('startsAt', to),
      )
      .take(SAMPLE_CAP);

    const placeCache = new Map<string, Promise<Doc<'places'> | null>>();
    const dealCache = new Map<string, Promise<Doc<'deals'> | null>>();
    const items = await Promise.all(
      events.map(async (event) => {
        const pid = event.placeId;
        if (pid && !placeCache.has(pid)) {
          placeCache.set(pid, ctx.db.get(pid));
          dealCache.set(pid, activeDeal(ctx, pid));
        }
        const place = pid ? await placeCache.get(pid)! : null;
        const deal = pid ? await dealCache.get(pid)! : null;
        const dealValid = deal && dealValidAt(deal, event.startsAt, city.timezone) ? deal : null;
        return { event, place: place?.status === 'published' ? place : null, deal: dealValid };
      }),
    );

    return items
      .filter(({ event, place, deal }) => {
        if (args.free && !event.isFree) return false;
        if (args.deals && !deal) return false;
        if (args.indoor && event.setting === 'outdoor') return false;
        if (args.alcoholFree && !place?.tags.includes('alcohol_free_friendly')) return false;
        if (args.category && !event.categories.includes(args.category)) return false;
        return true;
      })
      .map(({ event, place, deal }) => ({
        _id: event._id,
        title: event.title,
        startsAt: event.startsAt,
        categories: event.categories,
        isFree: event.isFree,
        priceMin: event.priceMin ?? null,
        ageMin: event.ageMin ?? null,
        isSample: event.source === 'sample',
        place: place ? { _id: place._id, name: place.name, lat: place.lat, lng: place.lng } : null,
        // Show the smallest tier as the teaser ("ab 4 Personen: …").
        deal: deal ? { title: deal.title, firstTier: [...deal.tiers].sort((a, b) => a.minGroupSize - b.minGroupSize)[0] ?? null } : null,
      }));
  },
});
