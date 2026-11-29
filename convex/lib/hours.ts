// Opening hours of a place (docs/tech/DATA_MODEL.md#opening-hours). Pure. All times are city-local wall-clock minutes.
// shortcut: arithmetic on wall-clock minutes, so a span that crosses a DST switch is off by one hour on two nights a
// year; go through fromWallClock (lib/time.ts) if that ever matters.
import { hhmm } from './time.ts';

/** Minutes of the day (0–1439). `to <= from` = ends the next day; 0–0 = all day. */
export type Range = { from: number; to: number };
/** `week`: Mon … Sun, [] = closed that day. `exceptions`: these dates replace the weekday, [] = closed. `source: 'osm'` until someone edits them. */
export type Hours = { week: Range[][]; exceptions?: { date: string; ranges: Range[] }[]; source?: 'osm' };
/** `wallClock()` of lib/time.ts. weekday: 1 = Mon … 7 = Sun. */
export type Clock = { y: number; m: number; d: number; h: number; min: number; weekday: number };
export type Span = [from: number, to: number];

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
    const date = hours.exceptions?.length ? new Date(Date.UTC(w.y, w.m - 1, w.d + k)).toISOString().slice(0, 10) : '';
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
  const out: { from: number; to: number; ranges: Range[] }[] = [];
  hours.week.forEach((ranges, day) => {
    const last = out[out.length - 1];
    if (last && formatRanges(last.ranges) === formatRanges(ranges)) last.to = day;
    else out.push({ from: day, to: day, ranges });
  });
  return out;
}

// --- Text form, for the dashboard's fields ---

const pad = (n: number | string) => String(n).padStart(2, '0');
/** "18:00", "09:30": the one time format (lib/time.ts `hhmm`). */
export const clock = hhmm;
export const formatRanges = (ranges: Range[]) => ranges.map((r) => `${clock(r.from)}-${clock(r.to)}`).join(', ');

function minutes(text: string) {
  const m = /^(\d{1,2})(?:[:.](\d{2}))?$/.exec(text.trim());
  if (!m) return null;
  const total = +m[1] * 60 + +(m[2] ?? 0);
  return +(m[2] ?? 0) < 60 && total <= DAY ? total % DAY : null;
}

/** "18-3, 11:30-14" → ranges; "" → [] (closed); null = can't read it. */
export function parseRanges(text: string): Range[] | null {
  if (!text.trim()) return [];
  const out: Range[] = [];
  for (const part of text.split(',')) {
    const ends = part.split(/[-–]/).map(minutes);
    if (ends.length !== 2 || ends[0] === null || ends[1] === null) return null;
    out.push({ from: ends[0], to: ends[1] });
  }
  return out;
}

/** One date per line: "24.12.2026: zu", "31.12.2026: 18-5". null = can't read it. */
export function parseExceptions(text: string): NonNullable<Hours['exceptions']> | null {
  const out: NonNullable<Hours['exceptions']> = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})\s*:?\s*(.*)$/.exec(line.trim());
    if (!m) return null;
    const date = `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
    const ranges = /^(zu|geschlossen|closed|off)?$/i.test(m[4].trim()) ? [] : parseRanges(m[4]);
    if (!ranges || Number.isNaN(Date.parse(date))) return null;
    out.push({ date, ranges });
  }
  return out;
}

export const formatExceptions = (exceptions: Hours['exceptions'] = [], closed = 'zu') =>
  exceptions
    .map((e) => {
      const [y, m, d] = e.date.split('-');
      return `${+d}.${+m}.${y}: ${e.ranges.length ? formatRanges(e.ranges) : closed}`;
    })
    .join('\n');

const validRanges = (ranges: Range[]) =>
  ranges.length <= 4 && ranges.every((r) => [r.from, r.to].every((n) => Number.isInteger(n) && n >= 0 && n < DAY));

/** What a mutation accepts: 7 days, at most 4 ranges a day, at most 60 dated exceptions. */
export const validHours = (hours: Hours) =>
  hours.week.length === 7 &&
  hours.week.every(validRanges) &&
  (hours.exceptions ?? []).length <= 60 &&
  (hours.exceptions ?? []).every((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date) && validRanges(e.ranges));
