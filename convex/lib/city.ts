// The one way to find a city by its slug, and to read its published places.
import { ConvexError } from 'convex/values';

import type { Id } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';

export function cityBySlug(ctx: QueryCtx, slug: string) {
  return ctx.db
    .query('cities')
    .withIndex('by_slug', (q) => q.eq('slug', slug))
    .unique();
}

/** The city, or ConvexError('no city'). */
export async function requireCity(ctx: QueryCtx, slug: string) {
  const city = await cityBySlug(ctx, slug);
  if (!city) throw new ConvexError('no city');
  return city;
}

// shortcut: a region's places are read whole and filtered in memory, fine for a few hundred; index by category, town or map tile past that.
export const PLACES_CAP = 1000;

/** The region's published places, up to PLACES_CAP. Past it the rest would be missing without a word, so the log says it. */
export async function publishedPlaces(ctx: QueryCtx, cityId: Id<'cities'>) {
  const places = await ctx.db
    .query('places')
    .withIndex('by_city_status', (q) => q.eq('cityId', cityId).eq('status', 'published'))
    .take(PLACES_CAP);
  if (places.length === PLACES_CAP) console.warn(`publishedPlaces: city ${cityId} has ${PLACES_CAP} or more places, only the first ${PLACES_CAP} are read`);
  return places;
}
