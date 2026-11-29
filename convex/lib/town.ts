// Regions and their towns (docs/tech/DATA_MODEL.md "Regions"). Pure, shared by the backend and the app.

import { metersBetween } from '../../src/utils/near.ts';
import { fold } from './search.ts';

/** "Frankenberg/Sa." / "Limbach-Oberfrohna OT Kändler" → "frankenberg" / "limbach-oberfrohna": the comparable core of a locality. */
const core = (s: string) =>
  fold(s)
    .split(/\s+ot\s+|[/(,]/)[0]
    .replace(/\s+(i\.\s*sa\.?|sa\.?|erzgeb\.?|erzgebirge)$/, '')
    .trim();

/** The locality of a German address: what follows the postcode ("Markt 1, 09669 Frankenberg/Sa." → "Frankenberg/Sa."). */
export function localityOf(address: string): string | null {
  const m = address.match(/\b\d{5}\s+([^,]+)/);
  return m ? m[1].trim() : null;
}

/** The town an address is in, among a region's towns; undefined = the region's city (or not one of its towns). */
export function townOf<T extends { name: string }>(address: string, towns: T[]): T | undefined {
  const locality = localityOf(address);
  if (!locality) return undefined;
  const key = core(locality);
  return towns.find((t) => core(t.name) === key);
}

type Point = { lat: number; lng: number };
/** @deprecated `metersBetween` (src/utils/near.ts), the same haversine; kept until its callers import that. */
export const metersApart = metersBetween;

/** Metres from a point to a region: to its city's centre or its nearest town, whichever is closer. */
export const metersToRegion = (pos: Point, region: Point & { towns: Point[] }) => Math.min(...[region, ...region.towns].map((p) => metersBetween(pos, p)));

/** The region a point is closest to; undefined for an empty list. */
export function nearestRegion<T extends Point & { towns: Point[] }>(pos: Point, regions: T[]): T | undefined {
  let best: T | undefined;
  let bestM = Infinity;
  for (const r of regions) {
    const m = metersToRegion(pos, r);
    if (m < bestM) [best, bestM] = [r, m];
  }
  return best;
}
