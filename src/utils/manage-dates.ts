// Date maths for the dashboard forms, in device-local time.
// shortcut: venue timezone = device timezone (same as DateTimeField), upgrade when a second city in another timezone exists.
const two = (n: number) => String(n).padStart(2, '0');

/** Same weekday and wall-clock time as `ms`, on the first such day after today ("Duplizieren"). */
export function nextWeekSameTime(ms: number, now: number): number {
  const src = new Date(ms);
  const d = new Date(now);
  d.setHours(src.getHours(), src.getMinutes(), 0, 0);
  // setDate keeps the wall-clock time across a DST change.
  d.setDate(d.getDate() + ((src.getDay() - d.getDay() + 6) % 7) + 1);
  return d.getTime();
}

export const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
export const endOfDay = (ms: number) => new Date(ms).setHours(23, 59, 59, 999);

/** 1 = Mon … 7 = Sun. */
export const isoWeekday = (ms: number) => new Date(ms).getDay() || 7;

/** Epoch ms → "HH:MM". */
export function toHHMM(ms: number): string {
  const d = new Date(ms);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** "HH:MM" → epoch ms at that time on the day of `day` (the day only carries the time through a DateTimeField). */
export function fromHHMM(time: string, day: number): number {
  const [h, m] = time.split(':').map(Number);
  return new Date(day).setHours(h, m, 0, 0);
}

/** Epoch ms → 'YYYY-MM-DD'. */
export function toYmd(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** 'YYYY-MM-DD' → epoch ms at local midnight. */
export function fromYmd(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}
