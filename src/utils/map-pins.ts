import type { api } from '@convex/_generated/api';
import type { FunctionReturnType } from 'convex/server';

import type { EventGiveaway } from '@/utils/giveaway';
import type { LatLng } from '@/utils/near';

type FeedItem = FunctionReturnType<typeof api.feed.list>[number];
/**
 * `categories`: of the place's first entry in the list; they give the pin its colour (`categoryColor`).
 * `radiusM`: a big site (festival ground): the map draws its area under the pin.
 * `giveaway`: the open Verlosung of one of its events that day, the one drawn first: the pin is the ticket.
 * `quiet`: a Place with nothing on that day: a small dot in the map's own grey. `closed`: closed right now, drawn dimmed.
 */
export type Pin = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusM?: number | null;
  count: number;
  deal: boolean;
  categories: readonly string[];
  giveaway?: PinGiveaway;
  quiet?: boolean;
  closed?: boolean;
};

export type PinGiveaway = EventGiveaway & { eventId: string };

/** Chemnitz's centre: only where a map opens while the regions are still loading. */
export const FALLBACK_CENTER = { lat: 50.8322, lng: 12.9252 };
/** Zoom after the locate button: the streets around the viewer. */
export const ME_ZOOM = 15;

const fromCentre = (p: Pin, c: LatLng) => Math.hypot((p.lng - c.lng) * Math.cos((c.lat * Math.PI) / 180), p.lat - c.lat);
/** Nearest to the region's centre first: the order pins pop in. */
export const centreOut = (pins: Pin[], centre: LatLng) => [...pins].sort((a, b) => fromCentre(a, centre) - fromCentre(b, centre));

/** One pin per place, counting its events. Events without a place can't be placed on the map. */
export function pinsOf(items: { place: FeedItem['place']; deal: unknown; categories: readonly string[]; giveaway?: PinGiveaway | null }[]): Pin[] {
  const pins = new Map<string, Pin>();
  for (const { place, deal, categories, giveaway } of items) {
    if (!place) continue;
    const pin = pins.get(place._id) ?? { id: place._id, name: place.name, lat: place.lat, lng: place.lng, radiusM: place.radiusM, count: 0, deal: false, categories };
    pin.count++;
    pin.deal ||= !!deal;
    if (giveaway && !(pin.giveaway && pin.giveaway.drawAt <= giveaway.drawAt)) pin.giveaway = giveaway;
    pins.set(place._id, pin);
  }
  return [...pins.values()];
}

const EARTH_M = 6_371_000;
const metresToLat = (m: number) => (m / EARTH_M) * (180 / Math.PI);

/** The smallest box (metres a side) the camera fits: one pin, or a few close together, still show their streets. */
export const FIT_MIN_M = 800;
/** The box around the pins as MapLibre's [west, south, east, north], at least `minM` a side; none without pins. */
export function pinBounds(pins: readonly LatLng[], minM = FIT_MIN_M): [number, number, number, number] | undefined {
  if (!pins.length) return undefined;
  const lats = pins.map((p) => p.lat);
  const lngs = pins.map((p) => p.lng);
  const [s, n, w, e] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const halfLat = Math.max((n - s) / 2, metresToLat(minM / 2));
  const halfLng = Math.max((e - w) / 2, metresToLat(minM / 2) / Math.cos((((s + n) / 2) * Math.PI) / 180));
  const [lat, lng] = [(s + n) / 2, (w + e) / 2];
  return [lng - halfLng, lat - halfLat, lng + halfLng, lat + halfLat];
}

/**
 * The outline of a site's area as a closed [lng, lat] ring, for the maps that only draw shapes (MapLibre; Apple Maps
 * has circles of its own). Flat-earth maths: fine for a few kilometres.
 */
export function circleRing(centre: { lat: number; lng: number }, radiusM: number, steps = 48): [number, number][] {
  const dLat = metresToLat(radiusM);
  const dLng = dLat / Math.cos((centre.lat * Math.PI) / 180);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (2 * Math.PI * (i % steps)) / steps;
    return [centre.lng + dLng * Math.cos(a), centre.lat + dLat * Math.sin(a)];
  });
}

/** A Place of the feed that has a deal for the viewer on the picked day (Entdecken's "Mit Gruppen-Deal"). */
type DealPlace = { _id: string; name: string; lat: number; lng: number; radiusM?: number | null; categories: readonly string[] };

/**
 * The day's pins with the Places that have a deal that day and no event: each its own pin with the deal mark, counting
 * no events. A Place already among the pins keeps its pin and gets the mark.
 */
export function withDeals(pins: Pin[], places: readonly DealPlace[]): Pin[] {
  const ids = new Set(places.map((p) => p._id));
  const have = new Set(pins.map((p) => p.id));
  return [
    ...pins.map((p) => (ids.has(p.id) && !p.deal ? { ...p, deal: true } : p)),
    ...places.filter((p) => !have.has(p._id)).map((p) => ({ id: p._id, name: p.name, lat: p.lat, lng: p.lng, radiusM: p.radiusM, count: 0, deal: true, categories: p.categories })),
  ];
}

/** A Place as the map's own query sends it (convex/map.ts `places`). */
type MapPlace = { _id: string; name: string; lat: number; lng: number; radiusM: number | null; categories: readonly string[]; closed: boolean };

/**
 * Every Place of the region as a pin: the day's pins as they are, every other Place as a quiet one. `dim`: the picked
 * day is today, so a Place that is closed right now is marked. A day's pin the Places don't have (yet) stays.
 */
export function withQuiet(day: Pin[], places: readonly MapPlace[] | undefined, dim: boolean): Pin[] {
  if (!places) return day;
  const on = new Map(day.map((p) => [p.id, p]));
  const known = new Set(places.map((p) => p._id));
  return [
    ...places.map((p) => on.get(p._id) ?? { id: p._id, name: p.name, lat: p.lat, lng: p.lng, radiusM: p.radiusM, count: 0, deal: false, categories: p.categories, quiet: true, closed: dim && p.closed }),
    ...day.filter((p) => !known.has(p.id)),
  ];
}

/** Degrees of longitude one screen point covers at a MapLibre zoom (512 px tiles); `zoomAt` is its inverse, for a map that reports its span (Apple Maps). */
export const degPerPx = (zoom: number) => 360 / (512 * 2 ** zoom);
export const zoomAt = (degrees: number) => Math.log2(360 / (512 * degrees));

/** Where the camera centres so that `pin` sits `x` points right of and `y` points above the middle of the map (the room a sheet or card leaves free). */
export const centreFor = (pin: LatLng, zoom: number, shift: { x: number; y: number }): LatLng => ({
  lat: pin.lat - shift.y * degPerPx(zoom) * Math.cos((pin.lat * Math.PI) / 180),
  lng: pin.lng - shift.x * degPerPx(zoom),
});

export type Cluster = { id: string; lat: number; lng: number; count: number };

const mercatorY = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;

/**
 * What a map without clustering of its own draws at `zoom` (Apple Maps; MapLibre clusters its quiet source, by the
 * same rules). The day's pins are always there, each on its own: what is on never disappears into a number. From
 * `quietZoom` on, every quiet pin too. Below it, quiet pins closer than `reach` screen points gather into one cluster
 * that counts its Places, and a quiet pin that stands free is left out. `keep`: the selected Place, never gathered or left out.
 */
export function clusterPins(pins: Pin[], zoom: number, quietZoom: number, reach: number, keep?: string): { pins: Pin[]; clusters: Cluster[] } {
  if (zoom >= quietZoom) return { pins, clusters: [] };
  // Whole zoom levels, as MapLibre's index: the clusters hold still while the map moves within one.
  const px = degPerPx(Math.floor(zoom));
  const own = (p: Pin) => !p.quiet || p.id === keep;
  const at = pins.filter((p) => !own(p)).map((p) => ({ p, x: p.lng / px, y: mercatorY(p.lat) / px }));
  const taken = new Set<string>();
  const out = { pins: pins.filter(own), clusters: [] as Cluster[] };
  for (const a of at) {
    if (taken.has(a.p.id)) continue;
    const group = at.filter((b) => !taken.has(b.p.id) && Math.hypot(a.x - b.x, a.y - b.y) <= reach);
    group.forEach((b) => taken.add(b.p.id));
    if (group.length === 1) continue;
    const mean = (pick: (p: Pin) => number) => group.reduce((sum, b) => sum + pick(b.p), 0) / group.length;
    out.clusters.push({ id: `cluster-${a.p.id}-${group.length}`, lat: mean((p) => p.lat), lng: mean((p) => p.lng), count: group.length });
  }
  return out;
}

/** Of the features in a tap's hit box (Android's is 44 dp, so two close pins are both in it), the one nearest the finger. */
export function nearestFeature({ lngLat: [lng, lat], features }: { lngLat: [number, number]; features: GeoJSON.Feature[] }) {
  const wide = Math.cos((lat * Math.PI) / 180);
  const away = (f: GeoJSON.Feature) => (f.geometry.type === 'Point' ? Math.hypot((f.geometry.coordinates[0] - lng) * wide, f.geometry.coordinates[1] - lat) : Infinity);
  return [...features].sort((a, b) => away(a) - away(b))[0] as GeoJSON.Feature | undefined;
}
