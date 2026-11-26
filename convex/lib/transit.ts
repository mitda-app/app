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

/** The first 03:00 (local) strictly after `after`: where "tonight" ends. */
export function nightEnd(after: number, tz: string) {
  const w = wallClock(after, tz);
  const today = fromWallClock(w.y, w.m, w.d, NIGHT_END_HOUR, tz);
  return today > after ? today : fromWallClock(w.y, w.m, w.d + 1, NIGHT_END_HOUR, tz);
}

export function planUrl(base: string, from: LatLng, to: LatLng, after: number, tz: string) {
  const window = Math.round((nightEnd(after, tz) + MORNING_MS - after) / 1000);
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
