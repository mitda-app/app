// Relative, with the extension, so the test runs under plain node (start.test.ts).
import { fromWallClock, NIGHT_CUT_H, nightDay, nightOf, wallClock } from '../../../convex/lib/time.ts';

const FIRST = 18;
const LAST = 23;
const DEFAULT = 19;
const DAYS = 7;

/**
 * The nights the day menu offers, each as the noon of its calendar day: tonight, then up to six more while the
 * programme reaches them (`horizon`: the start of the last known event; not known yet = tonight only).
 */
export function startDays(now: number, tz: string, horizon: number | null | undefined): number[] {
  const days = [nightDay(0, now, tz)];
  for (let n = 1; n < DAYS && horizon != null && nightDay(n, now, tz) <= horizon; n++) days.push(nightDay(n, now, tz));
  return days;
}

/**
 * "Wann geht's los?" on `day` (a noon of `startDays`, default tonight). Tonight: the full hours from 18:00 to 23:00
 * still ahead (none after midnight, no wrap), and the default start: now from 18:00 on (undefined), else 19:00.
 * Another day: every hour from 18:00 to 23:00, starting at 19:00.
 */
export function startHours(now: number, tz: string, day = nightDay(0, now, tz)): { hours: number[]; initial: number | undefined } {
  const tonight = day === nightDay(0, now, tz);
  if (tonight && wallClock(now, tz).h < NIGHT_CUT_H) return { hours: [], initial: undefined };
  const w = wallClock(day, tz);
  const hours: number[] = [];
  for (let h = FIRST; h <= LAST; h++) {
    const ms = fromWallClock(w.y, w.m, w.d, h, tz);
    if (ms > now) hours.push(ms);
  }
  return { hours, initial: tonight && wallClock(now, tz).h >= FIRST ? undefined : fromWallClock(w.y, w.m, w.d, DEFAULT, tz) };
}

/** Which of `days` a chosen start belongs to: tonight when none is chosen or it has passed. */
export const dayOfStart = (days: number[], start: number | undefined, now: number, tz: string) =>
  (start !== undefined && start > now ? days.find((d) => nightOf(d, tz) === nightOf(start, tz)) : undefined) ?? days[0];

/** The start after a pick of another day: the same hour there. Another day has no "Jetzt": 19:00. Tonight keeps "Jetzt" (undefined). */
export function startOn(day: number, start: number | undefined, now: number, tz: string) {
  const hour = start !== undefined && start > now ? wallClock(start, tz).h : undefined;
  if (hour === undefined && day === nightDay(0, now, tz)) return undefined;
  const w = wallClock(day, tz);
  return fromWallClock(w.y, w.m, w.d, hour ?? DEFAULT, tz);
}
