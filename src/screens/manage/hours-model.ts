// The opening-hours editor's state (hours.tsx) ⇄ `Hours` (convex/lib/hours.ts). Pure. Dates are 'YYYY-MM-DD'.
import { EVENTS_ONLY, type Hours, type Range } from '../../../convex/lib/hours.ts';

export const MAX_RANGES = 4;
export const MAX_EXCEPTIONS = 60;

export type Exceptions = NonNullable<Hours['exceptions']>;
/** `week`: Mon … Sun, null = nobody answered yet, [] = closed, else open. `exceptions`: sorted by date. `eventsOnly`: the week is not asked for (and not saved). */
export type HoursForm = { week: (Range[] | null)[]; eventsOnly?: true; exceptions: Exceptions };

const byDate = (a: { date: string }, b: { date: string }) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

/** A place without hours starts with seven unanswered days. Exceptions before `today` are over and dropped. */
export const fromHours = (hours: Hours | null, today: string): HoursForm => ({
  week: Array.from({ length: 7 }, (_, d) => (!hours || hours.unset?.includes(d) ? null : (hours.week[d] ?? []))),
  ...(hours?.eventsOnly && { eventsOnly: true }),
  exceptions: (hours?.exceptions ?? []).filter((e) => e.date >= today).sort(byDate),
});

/** Weekdays (0 = Mon) without an answer. */
export const missingDays = (week: HoursForm['week']) => week.flatMap((ranges, d) => (ranges === null ? [d] : []));

/** What `manage.updatePlace` takes; null when nothing at all is answered (= unknown). */
export function toHours({ week, eventsOnly, exceptions }: HoursForm): Omit<Hours, 'source'> | null {
  if (eventsOnly) return { ...EVENTS_ONLY, ...(exceptions.length > 0 && { exceptions }) };
  const unset = missingDays(week);
  if (unset.length === 7 && exceptions.length === 0) return null;
  return { week: week.map((ranges) => ranges ?? []), ...(unset.length > 0 && { unset }), ...(exceptions.length > 0 && { exceptions }) };
}

/** Times for a day that is switched to open: those of the nearest open weekday (the day before first), else 18:00–01:00. */
export function defaultRanges(week: HoursForm['week'], day: number): Range[] {
  for (let k = 0; k < 7; k++) for (const d of [day - k, day + k]) if (week[d]?.length) return week[d];
  return [{ from: 18 * 60, to: 60 }];
}

/** `day`'s answer on every other day, or only on those without an answer. */
export const copyDay = (week: HoursForm['week'], day: number, only: 'all' | 'missing') =>
  week.map((ranges) => (only === 'missing' && ranges !== null ? ranges : week[day]));

const nextDate = (date: string) => new Date(Date.parse(date) + 86_400_000).toISOString().slice(0, 10);

/** Every date from `from` to `to`, both included; none when `to` is earlier. Stops after `max`: enough to see it is too many. */
export function datesBetween(from: string, to: string, max = MAX_EXCEPTIONS + 1) {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < max; d = nextDate(d)) out.push(d);
  return out;
}

/** One exception per date; a date that already had one gets the new value. */
export const withExceptions = (exceptions: Exceptions, dates: string[], ranges: Range[]): Exceptions =>
  [...exceptions.filter((e) => !dates.includes(e.date)), ...dates.map((date) => ({ date, ranges }))].sort(byDate);

/** Dates in a row with the same value are one line ("24.–26.12.2026"). */
export function groupExceptions(exceptions: Exceptions) {
  const out: { from: string; to: string; ranges: Range[] }[] = [];
  for (const e of [...exceptions].sort(byDate)) {
    const last = out[out.length - 1];
    if (last && nextDate(last.to) === e.date && JSON.stringify(last.ranges) === JSON.stringify(e.ranges)) last.to = e.date;
    else out.push({ from: e.date, to: e.date, ranges: e.ranges });
  }
  return out;
}

/** "24.12.2026", "24.–26.12.2026", "30.12.2026–2.1.2027". */
// shortcut: day.month.year in every language, go through Intl's formatRange once the app's JS engine has it.
export function dateLabel(from: string, to = from) {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  const end = `${d2}.${m2}.${y2}`;
  if (from === to) return end;
  if (y1 !== y2) return `${d1}.${m1}.${y1}–${end}`;
  return m1 === m2 ? `${d1}.–${end}` : `${d1}.${m1}.–${end}`;
}
