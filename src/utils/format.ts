import { nightOf } from '@convex/lib/redeem';
import { CITY_TZ as TZ, DAY } from '@convex/lib/time';
import { i18n, t } from '@/i18n';
import { kmText } from '@/utils/near';

// All times are shown in the city's timezone, not the device's.

const shortFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit' });
const timeFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: TZ, weekday: 'short' });
const longFmt = new Intl.DateTimeFormat(i18n.locale, {
  timeZone: TZ,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
});
const dateFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: TZ, day: 'numeric', month: 'numeric', year: 'numeric' });
const euroFmt = new Intl.NumberFormat(i18n.locale, { style: 'currency', currency: 'EUR' });
const euroWholeFmt = new Intl.NumberFormat(i18n.locale, { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 0 });
/** Cents as euros on screen, without ",00" on whole amounts ("6 €", "6,50 €"; "€6.50" in English). Inputs use utils/money. */
export const formatCents = (cents: number) => (cents % 100 === 0 ? euroWholeFmt : euroFmt).format(cents / 100);
/** A street distance: "350 m" (to 10 m), "1,2 km". */
export const formatDistance = (meters: number) => (meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)} m` : `${kmText(meters, i18n.locale)} km`);
// 2024-01-01 was a Monday → index 0..6 = Mon..Sun
const weekdayNames = (['short', 'long'] as const).map((weekday) =>
  Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(i18n.locale, { weekday, timeZone: 'UTC' }).format(Date.UTC(2024, 0, 1 + i))),
);
/** ISO weekday 1..7 (Mon..Sun) → "Mo." / "Montag", built once. */
export const weekdayName = (isoDay: number, style: 'short' | 'long' = 'short') => weekdayNames[style === 'short' ? 0 : 1][isoDay - 1];
/** "Januar" … "Dezember", index 0..11 (the age sheet and the account row). */
export const monthNames = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat(i18n.locale, { month: 'long', timeZone: 'UTC' }).format(Date.UTC(2024, i, 1)),
);
/** { year: 2007, month: 3 } → "März 2007". */
export const formatBirth = (birth: { year: number; month: number }) => `${monthNames[birth.month - 1]} ${birth.year}`;

export const formatShort =(ms: number) => shortFmt.format(ms);
/** "20:00" and "Fr.": the two halves of a feed card's ticket stub. */
export const formatTime = (ms: number) => timeFmt.format(ms);
export const formatDay = (ms: number) => dayFmt.format(ms);
const dateNumFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: TZ, day: 'numeric' });
/** "28": the big half of a date tile ("FR" / "28"). */
export const formatDayOfMonth = (ms: number) => dateNumFmt.format(ms);
/** The night a time belongs to ("2026-11-27"): it runs to 06:00, as everywhere in the app. */
export const nightKey = (ms: number) => nightOf(ms, TZ);
/**
 * "bis 23:00", or "bis So" when that is more than a day after the list starts: what a card says instead of a time for
 * an event that is simply on (convex/lib/span.ts: its `startsAt` is then the list's start, not a time to print).
 * Null for a row with a real start time.
 */
export const formatRun = (row: { startsAt: number; runsUntil?: number | null }) =>
  row.runsUntil == null ? null : t('feed.until', { when: row.runsUntil - row.startsAt <= DAY ? formatTime(row.runsUntil) : formatDay(row.runsUntil).replace(/\.$/, '') });
export const formatLong = (ms: number) => longFmt.format(ms);
export const formatDate = (ms: number) => dateFmt.format(ms);

/** Price in euro cents → "Kostenlos" | "12,00 €" | "8,00–12,00 €" | null. */
export function formatPrice(p: { isFree: boolean; priceMin: number | null; priceMax?: number | null }) {
  if (p.isFree) return t('feed.free');
  if (p.priceMin == null) return null;
  if (p.priceMax != null && p.priceMax !== p.priceMin) {
    return `${formatCents(p.priceMin)} – ${formatCents(p.priceMax)}`;
  }
  return formatCents(p.priceMin);
}

/** Weekdays 1..7 (Mon..Sun) → "täglich" | "Di, Mi". */
export function formatWeekdays(days: number[]) {
  if (days.length === 0 || days.length === 7) return t('deal.daily');
  return [...days].sort().map((d) => weekdayName(d)).join(', ');
}
