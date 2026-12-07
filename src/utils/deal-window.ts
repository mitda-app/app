import { dealPhase, dealValidAt, type DealWindow } from '@convex/lib/deals';
import { CITY_TZ, wallClock } from '@convex/lib/time';

// The dates come with the deal since 1.45; an older backend sends none and the server keeps the last word.
type Window = DealWindow;

/**
 * Whether the deal can be redeemed right now: the server's own check (weekday, hours and dates, by the night they belong to).
 * shortcut: the launch city's timezone; take it from the place once a second city exists.
 */
export const validNow = (deal: Window, now: number) => dealValidAt(deal, now, CITY_TZ);

/**
 * Minutes until the deal opens later today (valid weekday, window not started yet), else null.
 * shortcut: a window that wraps past midnight and an upcoming valid weekday tomorrow aren't counted down, only today's start.
 */
export const startsInMin = (deal: Window, now: number) => {
  if (!deal.validFromTime || dealPhase(deal, now, CITY_TZ)) return null;
  const w = wallClock(now, CITY_TZ);
  if (deal.validWeekdays.length && !deal.validWeekdays.includes(w.weekday)) return null;
  const [h, m] = deal.validFromTime.split(':').map(Number);
  const diff = h * 60 + m - (w.h * 60 + w.min);
  return diff > 0 ? diff : null;
};
