// Saved "Überrasch mich" evenings (convex/evenings.ts, convex/surprise.ts): the pure rules, tested in evening.test.ts.
import { ConvexError } from 'convex/values';

import { saneAt } from './plan.ts';
import { fromWallClock, HOUR, MIN, NIGHT_CUT_H, wallClock } from './time.ts';
import type { Mode } from './transit.ts';

const QUARTER = 15 * MIN;
const MAX_STOPS = 4;

export type { Mode };
export type SavedStop = { kind: 'event' | 'place'; id: string; at: number; end?: number; mode?: Mode };

/**
 * The stops as the client sends them: 1–4 in time order, each at most 12 h, all within a day, each time sane as a
 * plan's (lib/plan.ts). The first stop is the start, so it has no way there: a `mode` on it is dropped. Returns the
 * stops to store and `endsAt` (the last stop's end, else its start) for cleanup.
 */
export function checkStops(stops: SavedStop[], now: number) {
  if (stops.length < 1 || stops.length > MAX_STOPS) throw new ConvexError('1–4 stops');
  stops.forEach((s, i) => {
    if (!saneAt(s.at, now)) throw new ConvexError('bad time');
    if (s.end !== undefined && !(Number.isFinite(s.end) && s.end >= s.at && s.end <= s.at + 12 * HOUR)) throw new ConvexError('bad end');
    if (i > 0 && s.at < stops[i - 1].at) throw new ConvexError('stops out of order');
  });
  const last = stops[stops.length - 1];
  if (last.at - stops[0].at > 24 * HOUR) throw new ConvexError('bad time');
  return {
    stops: stops.map(({ kind, id, at, end, mode }, i) => ({ kind, id, at, ...(end !== undefined && { end }), ...(i > 0 && mode && { mode }) })),
    endsAt: last.end ?? last.at,
  };
}

/**
 * Until when a deal valid at `at` stays valid: the last valid quarter hour after it (deals end on wall-clock times like
 * 21:00, so this never promises too much), `windowEnd` when it lasts the evening. Null when it isn't valid at `at`.
 */
export function dealUntil(valid: (ms: number) => boolean, at: number, windowEnd: number) {
  if (!valid(at)) return null;
  let last = at;
  for (let t = Math.floor(at / QUARTER) * QUARTER + QUARTER; t <= windowEnd; t += QUARTER) {
    if (!valid(t)) return last;
    last = t;
  }
  return Math.max(last, windowEnd);
}

/**
 * The night `now` belongs to (as a clock; the 'YYYY-MM-DD' key is time.ts nightOf): before 06:00 it is still last night. `day` = that night's calendar day (a clock for
 * lib/hours.ts `spans`), `midnight` = its local 00:00 (DST-safe), so 00:30 is minute 1470 and Friday's bar still counts.
 */
export function nightClock(now: number, tz: string) {
  const w = wallClock(now, tz);
  const day = w.h < NIGHT_CUT_H ? wallClock(fromWallClock(w.y, w.m, w.d - 1, 12, tz), tz) : w;
  return { day, midnight: fromWallClock(day.y, day.m, day.d, 0, tz) };
}
