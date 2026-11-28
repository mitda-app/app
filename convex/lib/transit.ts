// "Wie komm ich heim?" (docs/tech/TRANSIT.md): pure logic over MOTIS v5 /plan answers, tested in transit.test.ts.
import { fromWallClock, wallClock } from './time.ts';

export type LatLng = { lat: number; lng: number };

// The subset of a MOTIS v5 itinerary we read.
export type Leg = {
  mode: string; // WALK, BUS, TRAM, REGIONAL_RAIL, …
  routeShortName?: string;
  startTime: string;
  endTime: string;
  duration: number; // seconds
  from: { name: string };
  realTime?: boolean;
};
export type Itinerary = { startTime: string; endTime: string; duration: number; transfers: number; legs: Leg[] };

export type Connection = {
  departs: number; // first vehicle leaves (ms)
  arrives: number;
  stop: string; // where the first vehicle leaves from
  walkMin: number; // walk to that stop
  changes: number;
  lines: string[]; // e.g. ['C13', 'RB30']
  live: boolean; // some leg uses live data
};
export type HomeAnswer =
  | { kind: 'last'; last: Connection } // the last connection tonight
  | { kind: 'gone'; first: Connection } // nothing tonight anymore: first one in the morning
  | { kind: 'walk'; walkMin: number } // close enough to walk
  | { kind: 'unpublished'; until: number } // beyond the published timetable: "Fahrplan ab <until> noch nicht veröffentlicht"
  | { kind: 'unknown' }; // no data (no timetable for that day, or the planner is down): UI shows only the VMS/DB link

const MIN = 60_000;
/** Departures before 03:00 still count as "tonight"; from then on it's the morning service. */
export const NIGHT_END_HOUR = 3;
/** A trip home longer than this is no real option (TRANSIT.md: max total duration). */
export const MAX_TRIP_MS = 150 * MIN;
const MAX_WALK_S = 30 * 60;
/** Search this long after the night ends, so the first morning connection is found too. */
const MORNING_MS = 4 * 60 * MIN;
// Cut generously around Saxony: rejects nonsense input; the timetable itself only covers trips touching Saxony.
const BOX = { lat: [49.5, 52.5], lng: [10.5, 16] } as const;

export const inArea = (p: LatLng) =>
  Number.isFinite(p.lat) && Number.isFinite(p.lng) &&
  p.lat >= BOX.lat[0] && p.lat <= BOX.lat[1] && p.lng >= BOX.lng[0] && p.lng <= BOX.lng[1];

/**
 * 03:00 (local) at the end of the night `after` belongs to. A night runs noon to noon: from 12:00 on it ends the next
 * morning; before 12:00 it already ended today at 03:00 (so an event ending at 04:00 gets the first morning connection,
 * not the next evening's last one).
 */
export function nightEnd(after: number, tz: string) {
  const w = wallClock(after, tz);
  return fromWallClock(w.y, w.m, w.h >= 12 ? w.d + 1 : w.d, NIGHT_END_HOUR, tz);
}

/** MOTIS `timetable_metrics.json`, as far as we read it: one entry per dataset, days as 'YYYY-MM-DD' (local). */
export type TimetableMetrics = { firstDay?: string; lastDay?: string }[];

/** End of the last published day (local midnight after it), or null if the metrics are unreadable. */
export function publishedUntil(metrics: unknown, tz: string): number | null {
  if (!Array.isArray(metrics)) return null;
  const days = (metrics as TimetableMetrics).map((m) => m?.lastDay).filter((d): d is string => /^\d{4}-\d\d-\d\d$/.test(d ?? ''));
  if (days.length === 0) return null;
  const [y, m, d] = days.sort().at(-1)!.split('-').map(Number);
  return fromWallClock(y, m, d + 1, 0, tz);
}

/** True when the night `after` belongs to starts after the last published day (its late trips still count as published). */
export const unpublished = (after: number, until: number, tz: string) => {
  const w = wallClock(until, tz);
  return nightEnd(after, tz) > fromWallClock(w.y, w.m, w.d, NIGHT_END_HOUR, tz);
};

// A MOTIS geocode/reverse-geocode hit, as far as we read it.
export type GeoHit = { type: string; name: string; lat: number; lon: number; areas?: { name: string; default?: boolean }[] };
export type Spot = { kind: 'stop' | 'address' | 'place'; name: string; area: string; lat: number; lng: number };

/** Hits as the home picker shows them: in the area, named with their town, one row per name and town. */
export function toSpots(hits: GeoHit[], max = 8): Spot[] {
  const seen = new Set<string>();
  const out: Spot[] = [];
  for (const h of hits) {
    const p = { lat: h.lat, lng: h.lon };
    if (!inArea(p)) continue;
    const kind = h.type === 'STOP' ? 'stop' : h.type === 'ADDRESS' ? 'address' : 'place';
    const area = h.areas?.find((a) => a.default)?.name ?? '';
    // Stops already carry their town ("Zwickau, Zentrum"); streets come once per postcode, so drop the repeats.
    const key = `${h.name}|${area}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ kind, name: h.name, area: kind === 'stop' || h.name.startsWith(area) ? '' : area, ...p });
    if (out.length === max) break;
  }
  return out;
}

export function planUrl(base: string, from: LatLng, to: LatLng, after: number, tz: string) {
  // Until a few hours into the morning; at least that long when the night is already over.
  const window = Math.round((Math.max(nightEnd(after, tz), after) + MORNING_MS - after) / 1000);
  const q = new URLSearchParams({
    fromPlace: `${from.lat},${from.lng}`,
    toPlace: `${to.lat},${to.lng}`,
    time: new Date(after).toISOString(),
    searchWindow: String(window),
    numItineraries: '30',
    // MOTIS allows 15 min walking at either end by default: too little from a station to a town-centre home.
    maxPreTransitTime: String(MAX_WALK_S),
    maxPostTransitTime: String(MAX_WALK_S),
  });
  return `${base.replace(/\/$/, '')}/api/v5/plan?${q}`;
}

function connection(it: Itinerary): Connection | null {
  const ride = it.legs.filter((l) => l.mode !== 'WALK');
  if (ride.length === 0) return null;
  const firstRide = it.legs.indexOf(ride[0]);
  const walk = it.legs.slice(0, firstRide).reduce((s, l) => s + l.duration, 0);
  return {
    departs: Date.parse(ride[0].startTime),
    arrives: Date.parse(it.endTime),
    stop: ride[0].from.name,
    walkMin: Math.round(walk / 60),
    changes: it.transfers,
    lines: ride.map((l) => l.routeShortName ?? l.mode),
    live: ride.some((l) => l.realTime),
  };
}

/** Pick the answer from MOTIS itineraries for a trip home leaving no earlier than `after`. */
export function pickHome(itineraries: Itinerary[], after: number, tz: string): HomeAnswer {
  const walkOnly = itineraries.find((it) => it.legs.every((l) => l.mode === 'WALK'));
  if (walkOnly && walkOnly.duration * 1000 <= 45 * MIN) return { kind: 'walk', walkMin: Math.round(walkOnly.duration / 60) };

  const end = nightEnd(after, tz);
  const options = itineraries
    .filter((it) => it.duration * 1000 <= MAX_TRIP_MS)
    .map(connection)
    .filter((c): c is Connection => c !== null && c.departs >= after)
    .sort((a, b) => a.departs - b.departs);
  const tonight = options.filter((c) => c.departs < end);
  if (tonight.length > 0) return { kind: 'last', last: tonight[tonight.length - 1] };
  const morning = options.find((c) => c.departs >= end);
  return morning ? { kind: 'gone', first: morning } : { kind: 'unknown' };
}
