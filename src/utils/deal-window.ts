import type { Doc } from '@convex/_generated/dataModel';
import { dealValidAt } from '@convex/lib/deals';
import { CITY_TZ, wallClock } from '@convex/lib/time';

type Window = { validWeekdays: number[]; validFromTime: string | null; validToTime: string | null };

/**
 * Whether the deal can be redeemed right now: the server's own check on weekday and time window. The deal's date range
 * isn't sent to guests, so the server still has the last word ('deal not valid now').
 * shortcut: the launch city's timezone; take it from the place once a second city exists.
 */
export const validNow = (deal: Window, now: number) =>
  dealValidAt(
    { validWeekdays: deal.validWeekdays, validFromTime: deal.validFromTime ?? undefined, validToTime: deal.validToTime ?? undefined } as Doc<'deals'>,
    now,
    CITY_TZ,
  );

/**
 * Minutes until the deal opens later today (valid weekday, window not started yet), else null.
 * shortcut: a window that wraps past midnight and an upcoming valid weekday tomorrow aren't counted down, only today's start.
 */
export const startsInMin = (deal: Window, now: number) => {
  if (!deal.validFromTime) return null;
  const w = wallClock(now, CITY_TZ);
  if (deal.validWeekdays.length && !deal.validWeekdays.includes(w.weekday)) return null;
  const [h, m] = deal.validFromTime.split(':').map(Number);
  const diff = h * 60 + m - (w.h * 60 + w.min);
  return diff > 0 ? diff : null;
};
