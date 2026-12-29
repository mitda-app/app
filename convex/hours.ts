// One-off import of opening hours from OpenStreetMap (docs/tech/DATA_MODEL.md#opening-hours). Admins start it by hand.
// OSM data is ODbL: imported hours carry `source: 'osm'` and the place page credits it until someone edits them.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import { action, internalMutation, internalQuery } from './_generated/server';
import { allPlaces } from './admin';
import { requireAdmin } from './lib/access';
import { metersBetween } from '../src/utils/near';
import { nameMatches } from './lib/match';
import { parseOpeningHours } from './lib/osmHours';
import { hours } from './schema';

// Public Overpass API: no key, fair use. One request per batch of places.
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const RADIUS = 50; // metres around the place's pin
const BATCH = 50;

type Element = { lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

/**
 * For every place without hours: the nearest OSM object within 50 m whose name matches loosely and whose
 * `opening_hours` we can read for sure (lib/osmHours.ts). Everything else stays unknown.
 * `failed` = Overpass didn't answer for at least one batch; what was found before is stored.
 */
export const importOsm = action({
  args: {},
  handler: async (ctx): Promise<{ checked: number; imported: number; failed: boolean }> => {
    const places = await ctx.runQuery(internal.hours.missing, {});
    let imported = 0;
    for (let i = 0; i < places.length; i += BATCH) {
      const batch = places.slice(i, i + BATCH);
      const around = batch.map((p) => `nwr(around:${RADIUS},${p.lat},${p.lng})["opening_hours"]["name"];`).join('');
      let elements: Element[];
      try {
        const res = await fetch(OVERPASS, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'opening-hours-import/1.0' },
          body: `data=${encodeURIComponent(`[out:json][timeout:25];(${around});out tags center;`)}`,
          signal: AbortSignal.timeout(40_000),
        });
        if (!res.ok) throw new Error(`Overpass ${res.status}`);
        elements = ((await res.json()) as { elements?: Element[] }).elements ?? [];
      } catch (e) {
        console.warn('OSM hours import failed', e);
        return { checked: i, imported, failed: true };
      }
      const found = batch.flatMap((p) => {
        const week = elements
          .flatMap((el) => {
            const at = el.center ?? (el.lat != null && el.lon != null ? { lat: el.lat, lon: el.lon } : null);
            const distance = at ? metersBetween(p, { lat: at.lat, lng: at.lon }) : Infinity;
            if (distance > RADIUS || !nameMatches(p.name, el.tags?.name ?? '')) return [];
            const parsed = parseOpeningHours(el.tags?.opening_hours ?? '');
            return parsed ? [{ distance, week: parsed }] : [];
          })
          .sort((a, b) => a.distance - b.distance)[0]?.week;
        return week ? [{ placeId: p._id, hours: { week, source: 'osm' as const } }] : [];
      });
      if (found.length > 0) imported += await ctx.runMutation(internal.hours.store, { found });
    }
    return { checked: places.length, imported, failed: false };
  },
});

/** Places that have no hours yet. Also the action's admin check: an action has no database of its own. */
export const missing = internalQuery({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return (await allPlaces(ctx))
      .filter((p) => !p.hours && !p.binnedAt)
      .map((p) => ({ _id: p._id, name: p.name, lat: p.lat, lng: p.lng }));
  },
});

/** Stores what the import found; hours someone entered in the meantime win. Returns how many were written. */
export const store = internalMutation({
  args: { found: v.array(v.object({ placeId: v.id('places'), hours })) },
  handler: async (ctx, { found }) => {
    let written = 0;
    for (const f of found) {
      if ((await ctx.db.get(f.placeId))?.hours) continue;
      await ctx.db.patch(f.placeId, { hours: f.hours });
      written++;
    }
    return written;
  },
});
