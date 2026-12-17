import { v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { cityBySlug } from './lib/city';
import { townOf } from './lib/town';

// Regions and their towns (docs/tech/DATA_MODEL.md "Regions"). A handful of rows: read whole.

/**
 * Every region with its towns, for the app's region choice, map centre and town filter. Public, shared in the cache.
 * `listed`: something is on there (a published place; every event has its place), so the place sheet offers it. On a
 * region: its city itself (places without a town).
 */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const cities = await ctx.db.query('cities').collect();
    // One indexed read per town: a hype or hours write to some place doesn't re-run this unless it is that town's first.
    const listed = (cityId: Id<'cities'>, townId: Id<'towns'> | undefined) =>
      ctx.db
        .query('places')
        .withIndex('by_city_status_town', (q) => q.eq('cityId', cityId).eq('status', 'published').eq('townId', townId))
        .first()
        .then((p) => p !== null);
    return Promise.all(
      cities.map(async (c) => {
        const [own, towns] = await Promise.all([listed(c._id, undefined), townsOf(ctx, c._id)]);
        return {
          _id: c._id,
          slug: c.slug,
          name: c.name,
          timezone: c.timezone,
          lat: c.lat,
          lng: c.lng,
          listed: own,
          towns: await Promise.all(
            towns.map(async (t) => ({ _id: t._id, slug: t.slug, name: t.name, lat: t.lat, lng: t.lng, listed: await listed(c._id, t._id) })),
          ),
        };
      }),
    );
  },
});

export const townsOf = (ctx: QueryCtx, cityId: Id<'cities'>) =>
  ctx.db
    .query('towns')
    .withIndex('by_city', (q) => q.eq('cityId', cityId))
    .collect();

/** The `townId` a place gets from its address; call on every write that sets `address` (or `cityId`). */
export async function townIdFor(ctx: QueryCtx, cityId: Id<'cities'>, address: string): Promise<Id<'towns'> | undefined> {
  return townOf(address, await townsOf(ctx, cityId))?._id;
}

const townNames = new WeakMap<object, Map<string, Promise<string | null>>>();

/** A place's town name, or null in the region's city (cards stay as they are in Chemnitz). */
export function townName(ctx: QueryCtx, place: Pick<Doc<'places'>, 'townId'>): Promise<string | null> {
  const id = place.townId;
  if (!id) return Promise.resolve(null);
  // A list of cards shares a handful of towns: one read each per function run (keyed by its db, which is per run).
  let names = townNames.get(ctx.db);
  if (!names) townNames.set(ctx.db, (names = new Map()));
  if (!names.has(id)) names.set(id, ctx.db.get(id).then((t) => t?.name ?? null));
  return names.get(id)!;
}

// Towns around Chemnitz, names as Deutsche Post writes them; centres approximate (town hall), used for "away" and the region choice.
const CHEMNITZ_TOWNS: [string, string, number, number][] = [
  ['augustusburg', 'Augustusburg', 50.814, 13.101],
  ['burgstaedt', 'Burgstädt', 50.917, 12.811],
  ['floeha', 'Flöha', 50.856, 13.075],
  ['frankenberg', 'Frankenberg/Sa.', 50.911, 13.038],
  ['gornau', 'Gornau/Erzgeb.', 50.757, 13.044],
  ['hartmannsdorf', 'Hartmannsdorf', 50.888, 12.8],
  ['hohenstein-ernstthal', 'Hohenstein-Ernstthal', 50.802, 12.708],
  ['lichtenau', 'Lichtenau', 50.913, 12.917],
  ['limbach-oberfrohna', 'Limbach-Oberfrohna', 50.859, 12.761],
  ['mittweida', 'Mittweida', 50.986, 12.981],
  ['neukirchen', 'Neukirchen/Erzgeb.', 50.775, 12.866],
  ['niederwiesa', 'Niederwiesa', 50.861, 13.023],
  ['oederan', 'Oederan', 50.861, 13.17],
  ['oelsnitz', 'Oelsnitz/Erzgeb.', 50.721, 12.718],
  ['stollberg', 'Stollberg/Erzgeb.', 50.708, 12.778],
  ['thalheim', 'Thalheim/Erzgeb.', 50.7, 12.849],
  ['zschopau', 'Zschopau', 50.748, 13.069],
];

/**
 * Sets up the launch region on a backend: the city itself if missing (a fresh backend has none, and every admin screen
 * needs it), the towns around it (idempotent by slug), then every place's town. `npx convex run cities:seedChemnitzTowns`
 */
export const seedChemnitzTowns = internalMutation({
  args: {},
  handler: async (ctx) => {
    const city =
      (await cityBySlug(ctx, 'chemnitz')) ??
      (await ctx.db.get(await ctx.db.insert('cities', { name: 'Chemnitz', slug: 'chemnitz', timezone: 'Europe/Berlin', lat: 50.8322, lng: 12.9252 })))!;
    const have = new Set((await townsOf(ctx, city._id)).map((t) => t.slug));
    for (const [slug, name, lat, lng] of CHEMNITZ_TOWNS) if (!have.has(slug)) await ctx.db.insert('towns', { cityId: city._id, slug, name, lat, lng });
    return assignTowns(ctx, city._id);
  },
});

/** Re-derives `townId` of a region's places from their addresses; returns how many changed. */
async function assignTowns(ctx: MutationCtx, cityId: Id<'cities'>) {
  const towns = await townsOf(ctx, cityId);
  let changed = 0;
  // shortcut: one transaction over the region's places, fine below a few thousand; paginate past that
  for (const p of await ctx.db
    .query('places')
    .withIndex('by_city_status', (q) => q.eq('cityId', cityId))
    .collect()) {
    const townId = townOf(p.address, towns)?._id;
    if (townId !== p.townId) {
      await ctx.db.patch(p._id, { townId });
      changed++;
    }
  }
  return changed;
}

export const reassignTowns = internalMutation({ args: { cityId: v.id('cities') }, handler: (ctx, { cityId }) => assignTowns(ctx, cityId) });
