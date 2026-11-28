import type { api } from '@convex/_generated/api';
import type { FunctionReturnType } from 'convex/server';

import type { LatLng } from '@/utils/near';

type FeedItem = FunctionReturnType<typeof api.feed.list>[number];
/**
 * `categories`: of the place's first entry in the list; they give the pin its colour (`categoryColor`).
 * `radiusM`: a big site (festival ground): the map draws its area under the pin.
 */
export type Pin = { id: string; name: string; lat: number; lng: number; radiusM?: number | null; count: number; deal: boolean; categories: readonly string[] };

/** Chemnitz's centre: only where a map opens while the regions are still loading. */
export const FALLBACK_CENTER = { lat: 50.8322, lng: 12.9252 };
/** Zoom after the locate button: the streets around the viewer. */
export const ME_ZOOM = 15;

// OpenFreeMap: free vector tiles, no key (web + Android). shortcut: no SLA; self-host a Protomaps extract if it gets flaky.
export const MAP_STYLE = { light: 'https://tiles.openfreemap.org/styles/positron', dark: 'https://tiles.openfreemap.org/styles/dark' };

const fromCentre = (p: Pin, c: LatLng) => Math.hypot((p.lng - c.lng) * Math.cos((c.lat * Math.PI) / 180), p.lat - c.lat);
/** Nearest to the region's centre first: the order pins pop in. */
export const centreOut = (pins: Pin[], centre: LatLng) => [...pins].sort((a, b) => fromCentre(a, centre) - fromCentre(b, centre));

/** One pin per place, counting its events. Events without a place can't be placed on the map. */
export function pinsOf(items: { place: FeedItem['place']; deal: unknown; categories: readonly string[] }[]): Pin[] {
  const pins = new Map<string, Pin>();
  for (const { place, deal, categories } of items) {
    if (!place) continue;
    const pin = pins.get(place._id) ?? { id: place._id, name: place.name, lat: place.lat, lng: place.lng, radiusM: place.radiusM, count: 0, deal: false, categories };
    pin.count++;
    pin.deal ||= !!deal;
    pins.set(place._id, pin);
  }
  return [...pins.values()];
}

const EARTH_M = 6_371_000;
/**
 * The outline of a site's area as a closed [lng, lat] ring, for the maps that only draw shapes (MapLibre; Apple Maps
 * has circles of its own). Flat-earth maths: fine for a few kilometres.
 */
export function circleRing(centre: { lat: number; lng: number }, radiusM: number, steps = 48): [number, number][] {
  const dLat = (radiusM / EARTH_M) * (180 / Math.PI);
  const dLng = dLat / Math.cos((centre.lat * Math.PI) / 180);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (2 * Math.PI * (i % steps)) / steps;
    return [centre.lng + dLng * Math.cos(a), centre.lat + dLat * Math.sin(a)];
  });
}
