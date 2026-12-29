// Which events are on in a list, and what their card says there (docs/tech/RANKING.md "Several days"): a club night
// that has started stays until it is over, a festival from Friday to Sunday is in the list of each of its days, and
// an exhibition of months is a row of every day it is open. Pure: no server imports.

import { spans, type Hours } from './hours.ts';
import { DAY, endOf, EVENT_MS, fromWallClock, MIN, sameNight, wallClock } from './time.ts';

/** A run longer than this is a long run (an exhibition, a Christmas market): `longRunTime`, not `cardTime`. */
export const MAX_RUN_MS = 7 * DAY;
/** A long run counts as ending soon in its last days: "Nur noch bis 20.12." in the "Bald" rail. */
export const LAST_DAYS = 14 * DAY;

type Run = { startsAt: number; endsAt?: number; program?: readonly { startsAt: number }[] };

/**
 * What a card says. `runsUntil`: simply on, no time to print (`cardTime`). `endsAt`, when set, replaces the event's own
 * on the row. `longUntil`: a long run's last day, for "läuft noch bis 11.1.".
 */
export type CardTime = { startsAt: number; runsUntil: number | null; endsAt?: number | null; longUntil?: number };

/** Started before `at` and not over then. Without an end it lasts EVENT_MS (`endOf`), as "Läuft gerade" counts it. */
export const running = (e: Run, at: number) => e.startsAt < at && endOf(e) > at;

/** Longer than a day, started before `from` and still on then: it belongs in that list too. A club night never is. */
export const carried = (e: Run, from: number) => e.endsAt !== undefined && e.endsAt - e.startsAt > DAY && e.startsAt < from && e.endsAt > from;

/**
 * Whether an event that started before `from` belongs in the list that starts there. In the night it started in, as
 * long as it runs (the list is "now"). In a later day's list only a run of several days: Friday's party that ends at
 * 07:00 is not an event of Saturday, and nothing without an end is copied into the next morning.
 * The night is asked last: it needs the time zone, and nearly every past event is simply over.
 */
export const stillOn = (e: Run, from: number, tz: string) => running(e, from) && (carried(e, from) || sameNight(e.startsAt, from, tz));

export const isLongRun = (e: Run): e is Run & { endsAt: number } => e.endsAt !== undefined && e.endsAt - e.startsAt > MAX_RUN_MS;
/** What `events.longUntil` stores: a long run's end, nothing on any other event (convex/lib/longRun.ts keeps it). */
export const longUntilOf = (e: Run) => (isLongRun(e) ? e.endsAt : undefined);
/** What `events.runUntil` stores: the end of a run of more than a day that is no long run (a festival), null on any other event. */
export const runUntilOf = (e: Run) => (e.endsAt !== undefined && e.endsAt - e.startsAt > DAY && !isLongRun(e) ? e.endsAt : null);

/** A long run in its last LAST_DAYS (`longUntil` of a feed row): the only time it may fill a rail. */
export const endingSoon = (longUntil: number | null | undefined, now: number) => longUntil != null && longUntil > now && longUntil - now <= LAST_DAYS;

/**
 * What a card says in the list of [from, to). Its own start, unless it is carried into it: then a day still ahead
 * opens with that day's first act, and anything else is simply on (`runsUntil`: cards say "bis So" instead of a time,
 * and `startsAt` is the list's start, so it never counts as "already running" in the ranking).
 */
export function cardTime(e: Run, from: number, to: number, now: number): CardTime {
  if (!carried(e, from)) return { startsAt: e.startsAt, runsUntil: null };
  const first = from > now ? e.program?.find((s) => s.startsAt >= from && s.startsAt < to) : undefined;
  return first ? { startsAt: first.startsAt, runsUntil: null } : { startsAt: from, runsUntil: e.endsAt! };
}

/**
 * A long run in the list of [from, to): a row with that day's opening and closing time, or null when it is not open
 * in it any more (closed that day, or already closed at `now`). Its start is an event like any other.
 * The times are its place's opening hours when every weekday is answered, else its own clock on every day (an event
 * from "27.11. 10:00" to "23.12. 21:00" is on from 10 to 21, one until 00:00 or 02:00 closes the next day); with neither it
 * is simply on (`runsUntil`).
 */
export function longRunTime(e: Run & { endsAt: number }, hours: Hours | null | undefined, from: number, to: number, now: number, tz: string): CardTime | null {
  // Its opening (a vernissage at 19:00, after the museum's hours) is an event of its own length.
  if (e.startsAt + EVENT_MS > Math.max(from, now)) return { startsAt: e.startsAt, runsUntil: null, endsAt: null, longUntil: e.endsAt };
  const w = wallClock(from, tz);
  const midnight = fromWallClock(w.y, w.m, w.d, 0, tz);
  const days = Math.min(8, Math.ceil((to - from) / DAY) + 1);
  // Its own clock: a closing at or after midnight (a market from 18:00 to 00:00) belongs to the day it opened on.
  // Without a clock time of its own either (it starts and ends at the same time of day), it is simply on, as `cardTime` says it.
  const [a, b] = [wallClock(e.startsAt, tz), wallClock(e.endsAt, tz)].map((c) => c.h * 60 + c.min);
  const known = hours && !hours.unset?.length;
  if (!known && a === b) return { startsAt: from, runsUntil: e.endsAt, longUntil: e.endsAt };
  const open = (known ? spans(hours, w, days) : Array.from({ length: days + 1 }, (_, k) => [(k - 1) * 1440 + a, (k - 1) * 1440 + b + (b < a ? 1440 : 0)]))
    .map(([a, b]) => [midnight + a * MIN, midnight + b * MIN])
    .find(([a, b]) => b > Math.max(from, now) && a < to && b > e.startsAt && a < e.endsAt);
  return open ? { startsAt: Math.max(open[0], e.startsAt), runsUntil: null, endsAt: Math.min(open[1], e.endsAt), longUntil: e.endsAt } : null;
}
