// The departures board's rules (src/screens/site/board.tsx), free of React Native so they run under node --test.

/** Rows on the board at a time, and how many pages it turns through before it loops. */
export const PER_PAGE = 5;
const MAX_PAGES = 4;
/** `feed.list` stops at this many events (convex/feed.ts SAMPLE_CAP): at the cap the real number is unknown. */
export const WEEK_CAP = 1000;

const MINUTE = 60_000;
// shortcut: a feed row has no `endsAt`, so an event counts as running for the feed's default length
// (convex/lib/weather.ts DEFAULT_EVENT_MS); read the real end once `eventRow` returns it.
const RUNS_FOR = 180 * MINUTE;

/**
 * What the board lists, from the week in time order: tonight (everything before `tonightEnd`) while at least three
 * are left tonight, else the week's next ones. `today` = how many are left tonight, for the count line.
 */
export function boardList<T extends { startsAt: number }>(week: readonly T[], tonightEnd: number) {
  const tonight = week.filter((e) => e.startsAt < tonightEnd);
  const live = tonight.length >= 3;
  return { live, today: tonight.length, items: (live ? tonight : week).slice(0, PER_PAGE * MAX_PAGES) };
}

export const pageCount = (n: number) => Math.ceil(n / PER_PAGE);

/** The rows of one page. The last page is filled up from the rows before it, so every page is full and none is left out. */
export function pageOf<T>(items: readonly T[], page: number) {
  const start = Math.max(0, Math.min(page * PER_PAGE, items.length - PER_PAGE));
  return items.slice(start, start + PER_PAGE);
}

/** A row's status, only when it is true: running since its start, or starting within the hour (`min` minutes, rounded up). */
export function statusOf(startsAt: number, now: number): { running: true } | { running: false; min: number } | null {
  const wait = startsAt - now;
  if (wait <= 0) return -wait < RUNS_FOR ? { running: true } : null;
  return wait <= 60 * MINUTE ? { running: false, min: Math.ceil(wait / MINUTE) } : null;
}

/**
 * The count line: events listed, never people, and only when it is worth showing. Under 10 in the week: none.
 * `both`: today is worth naming too (from 5). `many`: the query hit its cap, so the week reads "über 1000".
 */
export function countLine(today: number, week: number) {
  return week < 10 ? null : { both: today >= 5, many: week >= WEEK_CAP };
}
