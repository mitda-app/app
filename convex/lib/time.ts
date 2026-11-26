// Time windows for the feed, computed in the city's timezone (DST-safe).

export type FeedRange = 'tonight' | 'tomorrow' | 'weekend' | 'week';

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      weekday: 'short',
    });
    fmtCache.set(tz, f);
  }
  return f;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Wall-clock parts of `ms` in `tz`. weekday: 1 = Mon … 7 = Sun. */
export function wallClock(ms: number, tz: string) {
  const p = Object.fromEntries(fmt(tz).formatToParts(ms).map((x) => [x.type, x.value]));
  return {
    y: +p.year,
    m: +p.month,
    d: +p.day,
    h: +p.hour,
    min: +p.minute,
    weekday: WEEKDAYS.indexOf(p.weekday) + 1,
  };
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

/** [from, to) for a feed range. Nights end at 06:00 next morning, so "tomorrow" starts where "tonight" ends. */
export function feedWindow(range: FeedRange, now: number, tz: string): [number, number] {
  const w = wallClock(now, tz);
  // The day "tonight" ends on: before 06:00 we are still in last night.
  const endDay = w.h < 6 ? w.d : w.d + 1;
  if (range === 'tonight') return [now, fromWallClock(w.y, w.m, endDay, 6, tz)];
  if (range === 'tomorrow') return [fromWallClock(w.y, w.m, endDay, 6, tz), fromWallClock(w.y, w.m, endDay + 1, 6, tz)];
  if (range === 'week') return [now, fromWallClock(w.y, w.m, endDay + 6, 6, tz)];
  // Weekend: Friday 17:00 → Monday 06:00. Sat/Sun look back to this Friday.
  const toFriday = w.weekday <= 5 ? 5 - w.weekday : -(w.weekday - 5);
  const start = fromWallClock(w.y, w.m, w.d + toFriday, 17, tz);
  const end = fromWallClock(w.y, w.m, w.d + toFriday + 3, 6, tz);
  return [Math.max(now, start), end];
}
