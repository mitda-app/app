// Pure helpers of the admin's week (Programm), in the city's time zone. Tests: week.test.ts.
import { fromWallClock, wallClock } from '../../../../../convex/lib/time.ts';

/** City-local midnight of the Monday of `ms`'s week. */
export function weekStart(ms: number, tz: string) {
  const w = wallClock(ms, tz);
  return fromWallClock(w.y, w.m, w.d - (w.weekday - 1), 0, tz);
}

/** `hour` o'clock in the city, `days` days after the city-local day of `ms`: another week (`days` = ±7), a day's usual evening. DST-safe. */
export function atDay(ms: number, days: number, tz: string, hour = 0) {
  const w = wallClock(ms, tz);
  return fromWallClock(w.y, w.m, w.d + days, hour, tz);
}

/** Which of the week's days (`from` = each day's start, ascending; the week ends at `end`) `now` falls on; the first one for another week. */
export function dayIndex(days: readonly { from: number }[], now: number, end: number) {
  return now >= end ? 0 : Math.max(0, days.findLastIndex((d) => d.from <= now));
}

/** How full a day is beside the week's fullest, 0 … 1; a week of thin days fills no bar. */
export const density = (count: number, counts: readonly number[], full: number) => Math.min(1, count / Math.max(full, ...counts));
