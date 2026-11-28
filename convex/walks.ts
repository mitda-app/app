// Walk matrix: routed walking minutes between nearby published places (MOTIS one-to-many on OSM paths), read by the
// evening engine (convex/surprise.ts) instead of straight-line guesses. Pure parts in lib/walks.ts.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction, internalMutation, internalQuery, type QueryCtx } from './_generated/server';
import { lookup, nearby, oneToManyUrl, toNear } from './lib/walks';
import { motis } from './transit';

const near = v.array(v.object({ id: v.id('places'), min: v.number() }));

/** Every city's published places (positions only). */
export const spots = internalQuery({
  args: {},
  handler: async (ctx) => {
    const out = [];
    for (const city of await ctx.db.query('cities').collect()) {
      const places = await ctx.db
        .query('places')
        .withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'published'))
        .collect();
      out.push({ cityId: city._id, places: places.map((p) => ({ id: p._id, lat: p.lat, lng: p.lng })) });
    }
    return out;
  },
});

/** One place's row; written only when the walks changed, so the engine's cached queries survive most refreshes. */
export const save = internalMutation({
  args: { cityId: v.id('cities'), placeId: v.id('places'), near },
  handler: async (ctx, { cityId, placeId, near }) => {
    const row = await ctx.db.query('walks').withIndex('by_place', (q) => q.eq('placeId', placeId)).unique();
    if (!row) await ctx.db.insert('walks', { cityId, placeId, near, at: Date.now() });
    else if (JSON.stringify(row.near) !== JSON.stringify(near)) await ctx.db.patch(row._id, { cityId, near, at: Date.now() });
  },
});

/** Drops the rows of places that are no longer published in a city. */
export const prune = internalMutation({
  args: { cityId: v.id('cities'), keep: v.array(v.id('places')) },
  handler: async (ctx, { cityId, keep }) => {
    const live = new Set<string>(keep);
    for (const row of await ctx.db.query('walks').withIndex('by_city', (q) => q.eq('cityId', cityId)).collect()) {
      if (!live.has(row.placeId)) await ctx.db.delete(row._id);
    }
  },
});

/**
 * Cron (convex/crons.ts): one MOTIS one-to-many per place, one after another, to go easy on MOTIS. A failed call keeps
 * that place's old row. shortcut: sequential at ~0.1–1 s a place fits the 10-min action limit up to a few hundred
 * places; past that, schedule one action per city.
 */
export const refreshAll = internalAction({
  args: {},
  handler: async (ctx) => {
    let failed = 0;
    for (const { cityId, places } of await ctx.runQuery(internal.walks.spots, {})) {
      for (const p of places) {
        const many = nearby(p, places);
        const res = many.length ? await motis<{ duration?: number }[]>(oneToManyUrl('', p, many)) : [];
        if (!Array.isArray(res)) {
          // MOTIS down: each try waits the full timeout, so stop before the action's 10 min run out; old rows stay.
          if (++failed >= 5) return console.warn('walks: MOTIS unreachable, refresh stopped');
          continue;
        }
        failed = 0;
        await ctx.runMutation(internal.walks.save, { cityId, placeId: p.id, near: toNear(many, res) });
      }
      await ctx.runMutation(internal.walks.prune, { cityId, keep: places.map((p) => p.id) });
    }
  },
});

/**
 * Routed walking minutes between two of these places, either way round; undefined = not stored (far, or not yet).
 * Only the rows of the places asked for: a refresh elsewhere in the city leaves the reading query's cache alone.
 */
export async function walksOf(ctx: QueryCtx, placeIds: string[]): Promise<(a: string, b: string) => number | undefined> {
  const ids = [...new Set(placeIds)].flatMap((id) => ctx.db.normalizeId('places', id) ?? []);
  const rows = await Promise.all(ids.map((id) => ctx.db.query('walks').withIndex('by_place', (q) => q.eq('placeId', id)).first()));
  return lookup(rows.filter((r) => r !== null));
}
