// Date maths for the dashboard forms, in device-local time.
// shortcut: venue timezone = device timezone (same as DateTimeField), upgrade when a second city in another timezone exists.
import { DAY, endOf, HOUR, NIGHT_CUT_H } from '../../convex/lib/time.ts';

export { DAY, HOUR };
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

/**
 * A moment on the day the night of `ms` belongs to (the 06:00 rule): "Deal für heute" made at 01:00 is for the night
 * that is still running, so for yesterday's date and weekday. Use with `startOfDay`, `endOfDay`, `isoWeekday`.
 */
export const nightDay = (ms: number) => ms - NIGHT_CUT_H * HOUR;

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

// --- An event's programme (its acts) ---

type Slot = { startsAt: number; endsAt?: number };

/** Every act moved by `by` ms, so the programme keeps its place in an event whose start moves. */
export const shiftSlots = <T extends Slot>(slots: readonly T[], by: number): T[] =>
  slots.map((s) => ({ ...s, startsAt: s.startsAt + by, endsAt: s.endsAt === undefined ? undefined : s.endsAt + by }));

/** Where a new act starts: with the event, else an hour after the last act (at its end when that is later). */
export function nextSlotStart(slots: readonly Slot[], eventStart: number): number {
  const prev = slots.at(-1);
  return prev ? Math.max(prev.startsAt + HOUR, prev.endsAt ?? 0) : eventStart;
}

/**
 * Whether the server takes an act's times (convex/lib/manage.ts checkProgram): it starts while the event runs
 * (`endOf`: an event without an end lasts EVENT_MS) and ends after its own start, at most a day later.
 */
export function slotFits(s: Slot, event: Slot): boolean {
  const starts = s.startsAt >= event.startsAt && s.startsAt < endOf(event);
  return starts && (s.endsAt === undefined || (s.endsAt > s.startsAt && s.endsAt <= s.startsAt + DAY));
}
