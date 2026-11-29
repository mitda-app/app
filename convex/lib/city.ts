// The one way to find a city by its slug.
import { ConvexError } from 'convex/values';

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
