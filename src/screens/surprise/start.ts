// Relative, with the extension, so the test runs under plain node (start.test.ts).
import { fromWallClock, NIGHT_CUT_H, wallClock } from '../../../convex/lib/time.ts';

const FIRST = 18;
const LAST = 23;
const DEFAULT = 19;

/**
 * "Wann geht's los?": the full hours from 18:00 to 23:00 still ahead tonight (none after midnight, no wrap), and the
 * default start: now from 18:00 on (undefined), else 19:00.
 */
export function startHours(now: number, tz: string): { hours: number[]; initial: number | undefined } {
  const w = wallClock(now, tz);
  if (w.h < NIGHT_CUT_H) return { hours: [], initial: undefined };
  const hours: number[] = [];
  for (let h = FIRST; h <= LAST; h++) {
    const ms = fromWallClock(w.y, w.m, w.d, h, tz);
    if (ms > now) hours.push(ms);
  }
  return { hours, initial: w.h < FIRST ? fromWallClock(w.y, w.m, w.d, DEFAULT, tz) : undefined };
}
