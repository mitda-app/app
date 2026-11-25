// Dates of a repeating event (docs/tech/MANAGE.md). Pure: calendar maths on plain Y-M-D days,
// a timezone only enters in startMs / localDate.
import { fromWallClock, wallClock } from './time.ts';

export type Rule = {
  freq: 'weekly' | 'biweekly' | 'monthly';
  weekday: number; // 1 = Mon … 7 = Sun
  nth?: number; // monthly: 1–4 = nth weekday of the month, -1 = last
  startsOn: string;
  endsOn?: string;
  skipDates: string[];
};

const DAY = 24 * 60 * 60 * 1000;
// A date is its day number since 1970-01-01 (a Thursday).
const toDay = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY;
const fromDay = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
const weekdayOf = (day: number) => ((((day + 3) % 7) + 7) % 7) + 1;

/** 'YYYY-MM-DD' and a real calendar day (the round trip rejects 02-30, which Date.parse lets through). */
export function isDate(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toDay(s)) && fromDay(toDay(s)) === s;
}

export const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

export const addDays = (date: string, n: number) => fromDay(toDay(date) + n);

function nthWeekday(y: number, m: number, weekday: number, nth: number) {
  if (nth < 0) {
    const last = Date.UTC(y, m + 1, 0) / DAY;
    return last - ((weekdayOf(last) - weekday + 7) % 7);
  }
  const first = Date.UTC(y, m, 1) / DAY;
  return first + ((weekday - weekdayOf(first) + 7) % 7) + (nth - 1) * 7;
}

/** Dates of the rule within [fromDate, toDate], both inclusive. Invalid dates give []. */
export function occurrences(rule: Rule, fromDate: string, toDate: string): string[] {
  const first = toDay(rule.startsOn);
  const from = Math.max(toDay(fromDate), first);
  const to = Math.min(toDay(toDate), rule.endsOn ? toDay(rule.endsOn) : Infinity);
  const days: number[] = [];
  if (rule.freq === 'monthly') {
    const d = new Date(from * DAY);
    // m may run past 11: Date.UTC normalises it into the next year.
    for (let y = d.getUTCFullYear(), m = d.getUTCMonth(); Date.UTC(y, m, 1) / DAY <= to; m++) {
      days.push(nthWeekday(y, m, rule.weekday, rule.nth ?? 1));
    }
  } else {
    const step = rule.freq === 'weekly' ? 7 : 14;
    // Biweekly counts from the first matching weekday on/after startsOn, whatever range is asked for.
    const anchor = first + ((rule.weekday - weekdayOf(first) + 7) % 7);
    for (let day = anchor + Math.ceil(Math.max(0, from - anchor) / step) * step; day <= to; day += step) days.push(day);
  }
  return days
    .filter((day) => day >= from && day <= to)
    .map(fromDay)
    .filter((date) => !rule.skipDates.includes(date));
}

/** Epoch ms of `date` at `time` ("HH:MM") on the wall clock of `tz`. */
export function startMs(date: string, time: string, tz: string) {
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return fromWallClock(y, m, d, h, tz, min);
}

/** The calendar date of `ms` in `tz`. */
export function localDate(ms: number, tz: string) {
  const w = wallClock(ms, tz);
  return fromDay(Date.UTC(w.y, w.m - 1, w.d) / DAY);
}
