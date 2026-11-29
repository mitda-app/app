// Distance from the viewer to a place, computed on the device (docs/tech/ARCHITECTURE.md "Location"). No imports: runs under node:test.

export type LatLng = { lat: number; lng: number };

const EARTH_M = 6_371_000;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Straight-line metres between two points (haversine). */
export function metersBetween(a: LatLng, b: LatLng) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.sqrt(h));
}

/** A place as distances see it: the pin, and for a big site how far it reaches and its ways in (unset = a point). */
export type Site = LatLng & { radiusM?: number | null; entrances?: readonly (LatLng & { name?: string })[] | null };

/** On the site: within its radius of the pin. A point has no inside. */
export const onSite = (from: LatLng, site: Site) => !!site.radiusM && metersBetween(from, site) <= site.radiusM;

/** Where to walk to: the entrance nearest to `from` (the first one without a position), or the pin when the site has none. */
export function entranceFor(site: Site, from?: LatLng): LatLng & { name?: string } {
  const list = site.entrances ?? [];
  if (!list.length) return { lat: site.lat, lng: site.lng };
  return from ? list.reduce((best, e) => (metersBetween(from, e) < metersBetween(from, best) ? e : best)) : list[0];
}

/** Metres left to walk: 0 on the site, else to its nearest entrance, else to its edge (the pin, for a point). */
export function metersTo(from: LatLng, site: Site) {
  if (onSite(from, site)) return 0;
  if (site.entrances?.length) return metersBetween(from, entranceFor(site, from));
  return Math.max(0, metersBetween(from, site) - (site.radiusM ?? 0));
}

const WALK_MAX_M = 2000;
// shortcut: no routing. Streets are about 1.3 × the straight line, walked at 5 km/h; ask MOTIS if minutes ever have to be exact.
const DETOUR = 1.3;
const WALK_M_PER_MIN = 5000 / 60;
/** Walking minutes for a straight-line distance (at least 1): the one estimate the app and the evening planner share. */
export const walkMinutes = (meters: number) => Math.max(1, Math.round((meters * DETOUR) / WALK_M_PER_MIN));

const kmFmts = new Map<string, Intl.NumberFormat>();
/** "4,5" in the locale's number format (one formatter per locale). */
export function kmText(meters: number, locale: string) {
  let f = kmFmts.get(locale);
  if (!f) kmFmts.set(locale, (f = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })));
  return f.format(meters / 1000);
}

/** Up to 2 km: walking minutes (at least 1). Beyond: straight-line kilometres in the locale's number format ("4,5"). */
export function near(meters: number, locale: string): { walkMin: number } | { km: string } {
  return meters <= WALK_MAX_M ? { walkMin: walkMinutes(meters) } : { km: kmText(meters, locale) };
}

/** Nearest first; entries without a position keep their order at the end. Without `from` the list is returned as it is. */
export function byNearest<T extends { lat?: number; lng?: number } & Omit<Site, 'lat' | 'lng'>>(items: T[], from: LatLng | undefined): T[] {
  if (!from) return items;
  const d = (x: T) => (typeof x.lat === 'number' && typeof x.lng === 'number' ? metersTo(from, { ...x, lat: x.lat, lng: x.lng }) : Infinity);
  return items
    .map((item) => ({ item, m: d(item) }))
    .sort((a, b) => (a.m === b.m ? 0 : a.m - b.m))
    .map((x) => x.item);
}
