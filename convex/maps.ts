// The Google Maps source (docs/tech/FINDS.md "Google Maps"): read like OpenStreetMap's, once a day, through the same
// spots pipeline (finds.ts `takeSpot`, `fillPlace`). Convex cannot run a browser, so our own small service does
// (scripts/maps-browser.mjs, MAPS_URL on the internal network, like the route planner's TRANSIT_URL).
// 1. `search`: one search per kind of place around the city, each its own action, one after the other: new places,
//    places we have, places closed for good.
// 2. `lookup`: then up to LOOKUPS place panels of our published places, the longest unread first (again after 30 days):
//    hours, website, phone, address.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction, internalMutation } from './_generated/server';
import { allPlaces } from './admin';
import { OSM_RADIUS } from './finder';
import { pendingPlaces, takeSpot, tellAdmins, type Spot } from './finds';
import { env } from './lib/env';
import { checkPhone } from './lib/manage';
import { listItem, mapsCategory, mapsWeek, type MapsItem } from './lib/maps';
import { NEARBY_M } from './lib/match';
import { nameMatches } from './lib/osmHours';
import { DAY, MIN } from './lib/time';
import { spot as spotV } from './schema';
import { metersBetween } from '../src/utils/near';

// What is searched for: Google's words for our kinds of place. The category each result gets is Google's own (`mapsCategory`).
const SEARCHES = ['Bar', 'Kneipe', 'Club', 'Biergarten', 'Café', 'Restaurant', 'Kino', 'Theater', 'Kulturzentrum'];
const SEARCH_GAP_MS = 20_000;
const LOOKUPS = 40; // place panels per day: every place again within a month at ~1000 places
const LOOKUP_GAP_MS = 15_000;
const AGAIN_MS = 30 * DAY;
const TIMEOUT_MS = 3 * MIN; // a search scrolls a long list

/** The browser service's answer; errors are source codes the Quellen screen explains ('maps blocked', 'maps unreachable'). */
async function browser<T>(path: string, params: Record<string, string | number | undefined>): Promise<T> {
  if (!env.MAPS_URL) throw new Error('maps off');
  const query = new URLSearchParams(Object.entries(params).flatMap(([k, x]) => (x === undefined ? [] : [[k, String(x)]])));
  const res = await fetch(`${env.MAPS_URL.replace(/\/$/, '')}${path}?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => null);
  if (!res) throw new Error('maps unreachable');
  if (res.status === 503) throw new Error('maps blocked');
  if (!res.ok) throw new Error(`maps ${res.status}`);
  return (await res.json()) as T;
}

const phoneOf = (raw: string | undefined) => {
  try {
    const p = checkPhone(raw);
    return p?.startsWith('0') && !p.startsWith('00') ? `+49${p.slice(1)}` : p;
  } catch {
    return undefined;
  }
};
const webOf = (raw: string | undefined) => {
  try {
    const u = new URL(raw ?? '');
    return /^https?:$/.test(u.protocol) && u.href.length <= 500 ? u.href : undefined;
  } catch {
    return undefined;
  }
};

// --- 1. Searches ---

/** One search of the chain (`step` into SEARCHES); the last one closes the read and plans the panels. */
export const search = internalAction({
  args: { sourceId: v.id('sources'), at: v.number(), step: v.number(), count: v.number() },
  handler: async (ctx, { sourceId, at, step, count }) => {
    const s = await ctx.runQuery(internal.finder.source, { sourceId });
    if (!s || !s.active) return;
    try {
      const { items } = await browser<{ items: MapsItem[] }>('/search', { q: SEARCHES[step], lat: s.city.lat, lng: s.city.lng });
      const spots = items.flatMap((item): Spot[] => {
        const { label, address, closed } = listItem(item);
        const category = mapsCategory(label);
        // Not our kind of place ("Hotel"), or outside the ground OpenStreetMap covers too.
        if (!category || metersBetween(item, s.city) > OSM_RADIUS) return [];
        return [{ key: item.key, name: item.name.slice(0, 80), lat: item.lat, lng: item.lng, category, ...(address && { address }), ...(closed && { closed }) }];
      });
      const last = step + 1 >= SEARCHES.length;
      await ctx.runMutation(internal.maps.ingest, { sourceId, spots, at, count: count + spots.length, last });
      if (last) await ctx.runMutation(internal.maps.planLookups, { sourceId });
      else await ctx.scheduler.runAfter(SEARCH_GAP_MS, internal.maps.search, { sourceId, at, step: step + 1, count: count + spots.length });
    } catch (e) {
      console.warn(`maps: "${SEARCHES[step]}" failed`, e);
      await ctx.runMutation(internal.finder.failed, { sourceId, error: String(e instanceof Error ? e.message : e).slice(0, 200), at });
    }
  },
});

/** One search's places, through the same steps as OpenStreetMap's (finds.ts `takeSpot`). The last one sets the source's state. */
export const ingest = internalMutation({
  args: { sourceId: v.id('sources'), spots: v.array(spotV), at: v.number(), count: v.number(), last: v.boolean() },
  handler: async (ctx, { sourceId, spots, at, count, last }) => {
    const s = await ctx.db.get(sourceId);
    if (!s) return;
    const places = await allPlaces(ctx, [{ _id: s.cityId }]);
    const pending = await pendingPlaces(ctx, s.cityId);
    const seen = new Set<string>(); // the same place comes from several searches ("Bar", "Kneipe")
    let asked = 0;
    for (const spot of spots) {
      if (seen.has(spot.key)) continue;
      seen.add(spot.key);
      asked += Number((await takeSpot(ctx, s, spot, places, pending)) === 'asked');
    }
    if (last) await ctx.db.patch(sourceId, count > 0 ? { checkedAt: at, okAt: at, fails: 0, error: undefined, count, reader: 'maps' } : { checkedAt: at, fails: s.fails + 1, error: 'maps none' });
    if (asked > 0) await tellAdmins(ctx, `Google Maps: ${asked} ${asked === 1 ? 'Place wartet' : 'Places warten'}.`, false);
  },
});

// --- 2. Place panels ---

/** Schedules today's panels: published places never read first, then the longest ago; through their Maps id when known. */
export const planLookups = internalMutation({
  args: { sourceId: v.id('sources') },
  handler: async (ctx, { sourceId }) => {
    const s = await ctx.db.get(sourceId);
    if (!s) return;
    const before = Date.now() - AGAIN_MS;
    const due = (await allPlaces(ctx, [{ _id: s.cityId }]))
      .filter((p) => p.status === 'published' && (p.mapsAt ?? 0) < before)
      .sort((a, b) => (a.mapsAt ?? 0) - (b.mapsAt ?? 0))
      .slice(0, LOOKUPS);
    for (const [i, p] of due.entries()) {
      const mine = (await ctx.db.query('finds').withIndex('by_place', (q) => q.eq('placeId', p._id)).take(50)).find((f) => f.sourceId === sourceId && f.key);
      await ctx.scheduler.runAfter((i + 1) * LOOKUP_GAP_MS, internal.maps.lookup, { sourceId, placeId: p._id, key: mine?.key, name: p.name, address: p.address, lat: p.lat, lng: p.lng });
    }
  },
});

type Panel = { key: string; name: string; lat: number; lng: number; category?: string; address?: string; website?: string; phone?: string; hours?: string[]; closed?: boolean };

/** One place's panel on Maps. A place Maps does not have is marked read as well, so it waits its 30 days like the others. */
export const lookup = internalAction({
  args: { sourceId: v.id('sources'), placeId: v.id('places'), key: v.optional(v.string()), name: v.string(), address: v.string(), lat: v.number(), lng: v.number() },
  handler: async (ctx, { sourceId, placeId, key, name, address, lat, lng }) => {
    let panel: Panel | null;
    try {
      ({ place: panel } = await browser<{ place: Panel | null }>('/place', { q: `${name}, ${address || `${lat},${lng}`}`, name, lat, lng, key }));
    } catch (e) {
      console.warn(`maps: panel of "${name}" not read`, e); // read again on the next day's round
      return;
    }
    await ctx.runMutation(internal.maps.took, { sourceId, placeId, panel });
  },
});

/** A panel into the place's find and its gaps; a place Maps calls closed for good is asked about ("Verschwunden"). */
export const took = internalMutation({
  args: { sourceId: v.id('sources'), placeId: v.id('places'), panel: v.union(v.any(), v.null()) },
  handler: async (ctx, { sourceId, placeId, panel }) => {
    const [source, place] = await Promise.all([ctx.db.get(sourceId), ctx.db.get(placeId)]);
    if (!source || !place) return 'gone';
    await ctx.db.patch(placeId, { mapsAt: Date.now() });
    const p = panel as Panel | null;
    // Only the place we asked for: its name, near its pin. A search can land on another one.
    if (!p || typeof p.key !== 'string' || !nameMatches(p.name, place.name) || metersBetween(p, place) > NEARBY_M) return 'no match';
    const read = p.hours ? mapsWeek(p.hours) : null;
    const spot: Spot = {
      ...{ key: p.key.slice(0, 100), name: p.name.slice(0, 80), lat: p.lat, lng: p.lng },
      ...(mapsCategory(p.category) && { category: mapsCategory(p.category) }),
      ...(p.address && { address: p.address.slice(0, 200) }),
      ...(webOf(p.website) && { website: webOf(p.website) }),
      ...(phoneOf(p.phone) && { phone: phoneOf(p.phone) }),
      // shortcut: a week with a day Maps leaves open (a holiday's note) is not taken; it comes on a later read.
      ...(read && !read.unset && { week: read.week }),
      ...(p.closed && { closed: true }),
    };
    const find = await ctx.db
      .query('finds')
      .withIndex('by_source_key', (q) => q.eq('sourceId', sourceId).eq('key', spot.key))
      .first();
    if (find?.placeId && find.placeId !== placeId) return 'other place'; // two of ours on one Maps place: a duplicate for an admin, not this
    // The search's steps, with this place as the only candidate: it is ours, so no "Neuer Place" or "Doppelt?".
    if (find && !find.placeId) await ctx.db.patch(find._id, { placeId, otherPlaceId: undefined, ask: undefined, askedAt: undefined });
    else if (!find) await ctx.db.insert('finds', { cityId: place.cityId, sourceId, key: spot.key, placeId, spot, seenAt: Date.now() });
    await takeSpot(ctx, source, spot, [place]);
    return spot.closed ? 'closed' : 'read';
  },
});
