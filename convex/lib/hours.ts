// Opening hours of a place (docs/tech/DATA_MODEL.md#opening-hours). Pure. All times are city-local wall-clock minutes.
// shortcut: arithmetic on wall-clock minutes, so a span that crosses a DST switch is off by one hour on two nights a
// year; go through fromWallClock (lib/time.ts) if that ever matters.
import { holidayOn } from './holidays.ts';
import { hhmm, NIGHT_CUT_H } from './time.ts';

/** Minutes of the day (0–1439). `to <= from` = ends the next day; 0–0 = all day. */
export type Range = { from: number; to: number };
/**
 * `week`: Mon … Sun, [] = closed that day. `unset`: weekdays (0 = Mon) nobody has answered yet; their `week` entry is []
 * and counts as closed in the arithmetic, but nobody says "closed" for them. `exceptions`: these dates replace the
 * weekday, [] = closed. `eventsOnly`: no regular hours, open for its events only; all seven days are `unset` then, so
 * nobody counts it as closed. `source`: 'osm' / 'maps' (where they were imported from) until someone edits them.
 */
export type Hours = { week: Range[][]; unset?: number[]; eventsOnly?: true; exceptions?: { date: string; ranges: Range[] }[]; source?: 'osm' | 'maps' };
/** `wallClock()` of lib/time.ts. weekday: 1 = Mon … 7 = Sun. */
export type Clock = { y: number; m: number; d: number; h: number; min: number; weekday: number };
export type Span = [from: number, to: number];

/** A place without regular hours that opens for its events only. */
export const EVENTS_ONLY = { week: Array.from({ length: 7 }, (): Range[] => []), unset: [0, 1, 2, 3, 4, 5, 6], eventsOnly: true } satisfies Hours;

/** A place that never closes, like a park: every weekday is all day. */
export const ALWAYS_WEEK: Range[][] = Array.from({ length: 7 }, () => [{ from: 0, to: 0 }]);
export const isAlways = (week: (Range[] | null)[]) => week.every((day) => day?.length === 1 && day[0].from === 0 && day[0].to === 0);

const DAY = 1440;
const DAYS = 8; // today + a week: far enough to find the next opening

/**
 * Open spans in minutes since the midnight that started `w`'s day (yesterday's night is negative), merged and sorted.
 * Covers yesterday, whose night may still run, plus `days` days from today.
 */
export function spans(hours: Hours, w: Clock, days = DAYS): Span[] {
  const out: Span[] = [];
  for (let k = -1; k < days; k++) {
    // The date only when there are exceptions to look it up in: this runs per place on every feed read.
    const date = hours.exceptions?.length ? isoDate(w, k) : '';
    const ranges = (date && hours.exceptions!.find((e) => e.date === date)?.ranges) || hours.week[(w.weekday + 6 + k) % 7] || [];
    for (const r of [...ranges].sort((a, b) => a.from - b.from)) {
      const from = k * DAY + r.from;
      const to = k * DAY + r.to + (r.to <= r.from ? DAY : 0);
      const last = out[out.length - 1];
      if (last && from <= last[1]) last[1] = Math.max(last[1], to);
      else out.push([from, to]);
    }
  }
  return out;
}

/** Open at `from`, and without a break until `to` when given (same minutes as `spans`). */
export const covers = (s: Span[], from: number, to = from) => s.some(([a, b]) => a <= from && from < b && to <= b);

const minuteOf = (w: Clock) => w.h * 60 + w.min;

export const openAt = (hours: Hours, w: Clock) => covers(spans(hours, w, 1), minuteOf(w));

/** Open from `w` on for `minutes` without a break. */
export const openFor = (hours: Hours, w: Clock, minutes: number) => covers(spans(hours, w, 2 + Math.ceil(minutes / DAY)), minuteOf(w), minuteOf(w) + minutes);

const isoDate = (w: Clock, k = 0) => new Date(Date.UTC(w.y, w.m - 1, w.d + k)).toISOString().slice(0, 10);

/**
 * A public holiday (lib/holidays.ts) the place entered no hours for: its week is no answer for that day, so nobody
 * says "Offen bis 2". The day is yesterday while that night still runs. A date of its own (an exception) is an answer.
 */
export function unconfirmed(hours: Hours, w: Clock) {
  if (hours.eventsOnly || isAlways(hours.week)) return false; // no usual times a holiday could change
  // Yesterday's spans alone: merged with today's, a place open around the clock would run yesterday's night forever.
  const k = spans(hours, w, 0).some(([, to]) => minuteOf(w) < to) ? -1 : 0;
  const [y, m, d] = isoDate(w, k).split('-').map(Number);
  return !!holidayOn({ y, m, d }) && !hours.exceptions?.some((e) => e.date === isoDate(w, k));
}

/**
 * What is known of the calendar day of `w` (a day other than today, so no night is running): its ranges, [] = closed,
 * null = nothing to say (nobody answered for that weekday, or a public holiday without hours of its own, unless it never closes).
 */
export function dayRanges(hours: Hours, w: Clock): Range[] | null {
  const own = hours.exceptions?.find((e) => e.date === isoDate(w));
  if (own) return own.ranges;
  return (holidayOn(w) && !isAlways(hours.week)) || isUnset(hours, w.weekday - 1) ? null : (hours.week[w.weekday - 1] ?? []);
}

/** The hours where they can be relied on: none on a holiday nobody confirmed (Überrasch mich treats them as unknown). */
export const confirmedHours = (hours: Hours | undefined, w: Clock) => (hours && !unconfirmed(hours, w) ? hours : undefined);

/**
 * What a card says. Open: `until` = closing time as minute of the day, null = never closes within a week.
 * Closed: `next` = the next opening (`day` 0 = today, 1 = tomorrow …), null = none within a week.
 */
export type HoursState = { open: true; until: number | null } | { open: false; next: { day: number; at: number } | null };
export function hoursState(hours: Hours, w: Clock): HoursState {
  const now = minuteOf(w);
  const all = spans(hours, w);
  const current = all.find(([a, b]) => a <= now && now < b);
  if (current) return { open: true, until: current[1] >= DAYS * DAY ? null : current[1] % DAY };
  const next = all.find(([a]) => a > now);
  return { open: false, next: next ? { day: Math.floor(next[0] / DAY), at: next[0] % DAY } : null };
}

/** The week in as few lines as possible: neighbouring weekdays (0 = Mon) with the same times are one line. */
export function weekGroups(hours: Hours) {
  const out: { from: number; to: number; ranges: Range[]; unset: boolean }[] = [];
  hours.week.forEach((ranges, day) => {
    const last = out[out.length - 1];
    const unset = isUnset(hours, day);
    if (last && last.unset === unset && formatRanges(last.ranges) === formatRanges(ranges)) last.to = day;
    else out.push({ from: day, to: day, ranges, unset });
  });
  return out;
}

/** Nobody has said whether the place is open on this weekday (0 = Mon). */
export const isUnset = (hours: Hours, day: number) => !!hours.unset?.includes(day);

const HOUR = 60;
const AFTERNOON = 14 * HOUR; // from here on people look for the evening
const EVENING = 18 * HOUR; // closed by then = no Place for tonight

/** Late evening and night: who looks now wants somewhere to go before the morning. */
export const isLate = (w: Clock) => w.h >= 21 || w.h < NIGHT_CUT_H;

/** How well a place works at `w`, for "Orte, die immer gehen": 0 open, 1 opens later today, 1.5 open but closing within the hour or, in the afternoon, before the evening, 2 hours unknown today (or a holiday nobody confirmed), 3 closed today (at night: until the morning). 4: a park at night (`outdoor`, and no closing time we know of). */
export function openRank(hours: Hours | null | undefined, w: Clock, outdoor = false) {
  if (outdoor && isLate(w) && (!hours || isAlways(hours.week))) return 4;
  if (!hours || unconfirmed(hours, w)) return 2;
  const now = minuteOf(w);
  // After midnight "later today" ends with the night: a snack bar that opens at 10 is no tip at half past twelve.
  const today = w.h < NIGHT_CUT_H ? NIGHT_CUT_H * HOUR : DAY;
  const near = spans(hours, w, 2); // tomorrow too: a night runs past midnight, and some never close
  const current = near.find(([a, b]) => a <= now && now < b);
  if (current) {
    const useful = Math.max(now + HOUR, now >= AFTERNOON ? EVENING : 0);
    if (current[1] > useful) return 0;
    return near.some(([a]) => a > now && a < today) ? 1 : 1.5; // a kitchen that opens again tonight
  }
  const state = hoursState(hours, w);
  if (!state.open && state.next?.day === 0 && state.next.at < today) return 1;
  // A date of its own is an answer, as in the card's wording (src/components/hours.tsx).
  return isUnset(hours, w.weekday - 1) && !hours.exceptions?.some((e) => e.date === isoDate(w)) ? 2 : 3;
}

/** "18:00", "09:30": the one time format (lib/time.ts `hhmm`). */
export const clock = hhmm;
export const formatRanges = (ranges: Range[]) => ranges.map((r) => `${clock(r.from)}-${clock(r.to)}`).join(', ');

/**
 * "Nur heute anders": the hours with `date` answered on its own (`ranges`, [] = closed), or back to its weekday (null).
 * Works on unknown hours too: the week stays unanswered. The oldest dates give way past the limit of `validHours`.
 */
export function withDate(hours: Hours | undefined, date: string, ranges: Range[] | null): Hours | undefined {
  const rest = (hours?.exceptions ?? []).filter((e) => e.date !== date);
  const exceptions = (ranges ? [...rest, { date, ranges }] : rest).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-MAX_EXCEPTIONS);
  const { exceptions: _, ...week } = hours ?? { week: Array.from({ length: 7 }, (): Range[] => []), unset: [0, 1, 2, 3, 4, 5, 6] };
  if (!exceptions.length && week.unset?.length === 7 && !week.eventsOnly) return undefined; // nothing is known any more
  return { ...week, ...(exceptions.length > 0 && { exceptions }) };
}

export const MAX_RANGES = 4; // a day
export const MAX_EXCEPTIONS = 60;
const validRanges = (ranges: Range[]) =>
  ranges.length <= MAX_RANGES && ranges.every((r) => [r.from, r.to].every((n) => Number.isInteger(n) && n >= 0 && n < DAY));

/** What a mutation accepts: 7 days, at most 4 ranges a day, unanswered days without times (all seven for `eventsOnly`), at most 60 dated exceptions. */
export const validHours = (hours: Hours) =>
  hours.week.length === 7 &&
  hours.week.every(validRanges) &&
  (hours.unset ?? []).length <= 7 &&
  (hours.unset ?? []).every((d) => Number.isInteger(d) && d >= 0 && d < 7 && hours.week[d].length === 0) &&
  (!hours.eventsOnly || new Set(hours.unset).size === 7) &&
  (hours.exceptions ?? []).length <= MAX_EXCEPTIONS &&
  (hours.exceptions ?? []).every((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date) && validRanges(e.ranges));
