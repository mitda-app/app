// Walk matrix: routed walking minutes between nearby published places (MOTIS one-to-many on OSM paths), read by the
// evening engine (convex/surprise.ts) instead of straight-line guesses. Pure parts in lib/walks.ts.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, type QueryCtx } from './_generated/server';
import { lookup, nearby, oneToManyUrl, toNear } from './lib/walks';
import { motis } from './transit';

const near = v.array(v.object({ id: v.id('places'), min: v.number() }));
// shortcut: a city's walks are read whole (one row per published place); page them past this many places.
const CITY_MAX = 2000;

/** Every city's published places (positions only). */
export const spots = internalQuery({
  args: {},
  handler: async (ctx) => {
    const out = [];
    for (const city of await ctx.db.query('cities').take(100)) {
      const places = await ctx.db
        .query('places')
        .withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'published'))
        .take(CITY_MAX);
      out.push({ cityId: city._id, places: places.map((p) => ({ id: p._id, lat: p.lat, lng: p.lng })) });
    }
    return out;
  },
});

/** Places' rows; each written only when its walks changed, so the engine's cached queries survive most refreshes. */
export const save = internalMutation({
  args: { cityId: v.id('cities'), rows: v.array(v.object({ placeId: v.id('places'), near })) },
  handler: async (ctx, { cityId, rows }) => {
    await Promise.all(
      rows.map(async ({ placeId, near }) => {
        const row = await ctx.db.query('walks').withIndex('by_place', (q) => q.eq('placeId', placeId)).unique();
        if (!row) await ctx.db.insert('walks', { cityId, placeId, near, at: Date.now() });
        else if (JSON.stringify(row.near) !== JSON.stringify(near)) await ctx.db.patch(row._id, { cityId, near, at: Date.now() });
      }),
    );
  },
});

/** Drops the rows of places that are no longer published in a city. */
export const prune = internalMutation({
  args: { cityId: v.id('cities'), keep: v.array(v.id('places')) },
  handler: async (ctx, { cityId, keep }) => {
    const live = new Set<string>(keep);
    const rows = await ctx.db.query('walks').withIndex('by_city', (q) => q.eq('cityId', cityId)).take(2 * CITY_MAX);
    await Promise.all(rows.filter((r) => !live.has(r.placeId)).map((r) => ctx.db.delete(r._id)));
  },
});

/**
 * Cron (convex/crons.ts): one MOTIS one-to-many per place, one after another, to go easy on MOTIS; written in batches.
 * A failed call keeps that place's old row. shortcut: sequential at ~0.1–1 s a place fits the 10-min action limit up to a few hundred
 * places; past that, schedule one action per city.
 */
export const refreshAll = internalAction({
  args: {},
  handler: async (ctx) => {
    let failed = 0;
    for (const { cityId, places } of await ctx.runQuery(internal.walks.spots, {})) {
      let rows: { placeId: Id<'places'>; near: { id: Id<'places'>; min: number }[] }[] = [];
      // Written in batches: a mutation's arguments are capped at a few MB (up to 128 walks per row).
      const flush = async () => {
        if (rows.length) await ctx.runMutation(internal.walks.save, { cityId, rows });
        rows = [];
      };
      for (const p of places) {
        const many = nearby(p, places);
        const res = many.length ? await motis<{ duration?: number }[]>(oneToManyUrl('', p, many)) : [];
        if (!Array.isArray(res)) {
          // MOTIS down: each try waits the full timeout, so stop before the action's 10 min run out; old rows stay.
          if (++failed < 5) continue;
          await flush();
          return console.warn('walks: MOTIS unreachable, refresh stopped');
        }
        failed = 0;
        rows.push({ placeId: p.id, near: toNear(many, res) });
        if (rows.length >= 50) await flush();
      }
      await flush();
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

/** The same for a whole city in one read: for the evening engine, which asks about every published place anyway. */
export async function cityWalks(ctx: QueryCtx, cityId: Id<'cities'>) {
  return lookup(await ctx.db.query('walks').withIndex('by_city', (q) => q.eq('cityId', cityId)).take(CITY_MAX));
}
