// Time windows for the feed, computed in the city's timezone (DST-safe). The one home of time constants and the
// 06:00 night rule: server and app both import from here (no imports, runs under node:test).

export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
/** The timezone of the launch city; prefer `city.timezone` wherever a city is at hand. */
export const CITY_TZ = 'Europe/Berlin';
/** A night runs to this hour next morning: 01:30 still belongs to last night. */
export const NIGHT_CUT_H = 6;
/** When "heute" becomes "heute Abend". */
export const EVENING_H = 17;
/** An event without a known end is assumed to last this long. */
export const EVENT_MS = 2 * HOUR;

/** When an event ends: its own end, else EVENT_MS after it starts. */
export const endOf = (e: { startsAt: number; endsAt?: number | null }) => e.endsAt ?? e.startsAt + EVENT_MS;

// `day2` … `day6`: the single night that starts 2 … 6 days from "tonight" (the day strip's weekdays).
export type FeedRange = 'tonight' | 'tomorrow' | 'weekend' | 'week' | `day${2 | 3 | 4 | 5 | 6}`;

/** How many nights after "tonight" a single-night range starts (tomorrow = 1, day3 = 3); null for weekend and week. */
export const nightOffset = (range: FeedRange) =>
  range === 'tonight' ? 0 : range === 'tomorrow' ? 1 : range.startsWith('day') ? Number(range.slice(3)) : null;

const QUARTER = 15 * MIN;
const OFFSETS_MAX = 5000; // per zone: 52 days of quarter hours
const zones = new Map<string, { format: Intl.DateTimeFormat; offsets: Map<number, number> }>();

/**
 * What `tz` is ahead of UTC at `ms`. Intl costs about 20 µs a call and lists ask thousands of times, so it is asked once per quarter hour.
 * shortcut: an offset that changes inside a quarter hour is seen up to 15 minutes late (today's zones all change on one); key by the minute if one ever does not.
 */
function offsetAt(ms: number, tz: string) {
  let zone = zones.get(tz);
  if (!zone) {
    const format = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    zones.set(tz, (zone = { format, offsets: new Map() }));
  }
  const at = Math.floor(ms / QUARTER) * QUARTER;
  let offset = zone.offsets.get(at);
  if (offset === undefined) {
    const p = Object.fromEntries(zone.format.formatToParts(at).map((x) => [x.type, +x.value]));
    offset = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at;
    if (zone.offsets.size >= OFFSETS_MAX) zone.offsets.clear();
    zone.offsets.set(at, offset);
  }
  return offset;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Wall-clock parts of `ms` in `tz`. weekday: 1 = Mon … 7 = Sun. */
export function wallClock(ms: number, tz: string) {
  const t = new Date(ms + offsetAt(ms, tz));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), min: t.getUTCMinutes(), weekday: t.getUTCDay() || 7 };
}

/** UTC ms for a wall-clock time in `tz`. Day overflow (d = 32) is normalised. */
export function fromWallClock(y: number, m: number, d: number, h: number, tz: string, min = 0) {
  const guess = Date.UTC(y, m - 1, d, h, min);
  const offset = (ms: number) => {
    const w = wallClock(ms, tz);
    return Date.UTC(w.y, w.m - 1, w.d, w.h, w.min) - Math.floor(ms / 60000) * 60000;
  };
  return guess - offset(guess - offset(guess));
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** The calendar date of `ms` in `tz`, 'YYYY-MM-DD'. */
export function localDate(ms: number, tz: string) {
  const w = wallClock(ms, tz);
  return `${w.y}-${pad2(w.m)}-${pad2(w.d)}`;
}

/** The city-local night `ms` belongs to, 'YYYY-MM-DD': before 06:00 it is still the previous day's night. DST-safe. */
export function nightOf(ms: number, tz: string) {
  const w = wallClock(ms, tz);
  return w.h < NIGHT_CUT_H ? localDate(fromWallClock(w.y, w.m, w.d - 1, 12, tz), tz) : localDate(ms, tz);
}

/** The Monday of the city-local week `ms` is in, 'YYYY-MM-DD'. */
export function mondayOf(ms: number, tz: string) {
  const w = wallClock(ms, tz);
  return localDate(fromWallClock(w.y, w.m, w.d + 1 - w.weekday, 12, tz), tz);
}

/** Same night in `tz` (the 06:00 rule). */
export const sameNight = (a: number, b: number, tz: string) => nightOf(a, tz) === nightOf(b, tz);

/** 'HH:MM' from minutes after midnight (wraps past 24 h). */
export const hhmm = (minutes: number) => `${pad2(Math.floor(minutes / 60) % 24)}:${pad2(minutes % 60)}`;
export const isHHMM = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

const DE_DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
/** Server-side German copy (push, mail): "20:00". */
export const deTime = (ms: number, tz: string) => {
  const w = wallClock(ms, tz);
  return hhmm(w.h * 60 + w.min);
};
/** "Sa., 5.12.": not padded, as the app writes it. */
export const deDate = (ms: number, tz: string) => {
  const w = wallClock(ms, tz);
  return `${DE_DAYS[w.weekday - 1]}., ${w.d}.${w.m}.`;
};
/** "Sa., 20:00" */
export const deWhen = (ms: number, tz: string) => `${DE_DAYS[wallClock(ms, tz).weekday - 1]}., ${deTime(ms, tz)}`;
/** "Sa., 5.12., 20:00" */
export const deDateTime = (ms: number, tz: string) => `${deDate(ms, tz)}, ${deTime(ms, tz)}`;

const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** `deWhen` in the recipient's language (pushes, mails): "Sa., 20:00" / "Sat, 20:00". */
export const whenIn = (ms: number, tz: string, lang: 'de' | 'en') => (lang === 'en' ? `${WEEKDAYS[wallClock(ms, tz).weekday - 1]}, ${deTime(ms, tz)}` : deWhen(ms, tz));
/** `deDateTime` in the recipient's language: "Sa., 5.12., 20:00" / "Sat, 5 Dec, 20:00". */
export const dateTimeIn = (ms: number, tz: string, lang: 'de' | 'en') => {
  if (lang !== 'en') return deDateTime(ms, tz);
  const w = wallClock(ms, tz);
  return `${WEEKDAYS[w.weekday - 1]}, ${w.d} ${EN_MONTHS[w.m - 1]}, ${deTime(ms, tz)}`;
};

/** [from, to) for a feed range. Nights end at 06:00 next morning, so "tomorrow" starts where "tonight" ends. */
export function feedWindow(range: FeedRange, now: number, tz: string): [number, number] {
  const w = wallClock(now, tz);
  // The day "tonight" ends on: before 06:00 we are still in last night.
  const endDay = w.h < NIGHT_CUT_H ? w.d : w.d + 1;
  if (range === 'tonight') return [now, fromWallClock(w.y, w.m, endDay, 6, tz)];
  const n = nightOffset(range);
  if (n) return [fromWallClock(w.y, w.m, endDay + n - 1, 6, tz), fromWallClock(w.y, w.m, endDay + n, 6, tz)];
  if (range === 'week') return [now, fromWallClock(w.y, w.m, endDay + 6, 6, tz)];
  // Weekend: Friday 17:00 → Monday 06:00. Sat/Sun look back to this Friday.
  const toFriday = w.weekday <= 5 ? 5 - w.weekday : -(w.weekday - 5);
  const start = fromWallClock(w.y, w.m, w.d + toFriday, 17, tz);
  const end = fromWallClock(w.y, w.m, w.d + toFriday + 3, 6, tz);
  return [Math.max(now, start), end];
}

const NIGHTS = ['tonight', 'tomorrow', 'day2', 'day3', 'day4', 'day5', 'day6'] as const;
/** The day strip's entry for the night `at` belongs to, seen from `now`; null when it is over or past the strip. */
export const rangeOf = (at: number, now: number, tz: string) => NIGHTS.find((r) => nightOf(nightDay(nightOffset(r)!, now, tz), tz) === nightOf(at, tz)) ?? null;
/** What was picked at `then`, seen from `now`: the same date under its new name, or tonight once it is over. */
export function sameDay<R extends Exclude<FeedRange, 'week'>>(range: R, then: number, now: number, tz: string) {
  const n = nightOffset(range);
  if (n === null) return feedWindow(range, then, tz)[1] > now ? range : 'tonight';
  return rangeOf(nightDay(n, then, tz), now, tz) ?? 'tonight';
}

/** Noon of the calendar day on which the night `offset` nights after "tonight" starts: for its weekday and date label. */
export function nightDay(offset: number, now: number, tz: string) {
  const w = wallClock(now, tz);
  return fromWallClock(w.y, w.m, (w.h < 6 ? w.d - 1 : w.d) + offset, 12, tz);
}
