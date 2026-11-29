// Events that run over several days: a festival from Friday to Sunday is in the list of each of its days
// (docs/tech/RANKING.md "Several days"). Pure: no server imports.

import { DAY } from './time.ts';

// shortcut: a feed looks this far back for events still running, so a longer run (an exhibition) drops out after a
// week. Long runs get their own "läuft noch bis …" (RANKING.md, step 4); add a by-end index with it.
export const MAX_RUN_MS = 7 * DAY;

type Run = { startsAt: number; endsAt?: number; program?: readonly { startsAt: number }[] };

/** Longer than a day, started before `from` and still on then: it belongs in that list too. A club night never is. */
export const carried = (e: Run, from: number) => e.endsAt !== undefined && e.endsAt - e.startsAt > DAY && e.startsAt < from && e.endsAt > from;

/**
 * What a card says in the list of [from, to). Its own start, unless it is carried into it: then a day still ahead
 * opens with that day's first act, and anything else is simply on (`runsUntil`: cards say "bis So" instead of a time,
 * and `startsAt` is the list's start, so it sorts first and never counts as "already running" in the ranking).
 */
export function cardTime(e: Run, from: number, to: number, now: number): { startsAt: number; runsUntil: number | null } {
  if (!carried(e, from)) return { startsAt: e.startsAt, runsUntil: null };
  const first = from > now ? e.program?.find((s) => s.startsAt >= from && s.startsAt < to) : undefined;
  return first ? { startsAt: first.startsAt, runsUntil: null } : { startsAt: from, runsUntil: e.endsAt! };
}
