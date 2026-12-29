import { nightOf } from '@convex/lib/redeem';
import { CITY_TZ as TZ, DAY, wallClock } from '@convex/lib/time';
import { i18n, t } from '@/i18n';
import { ago } from '@/utils/ago';
import { kmText } from '@/utils/near';

export { formatPriceLevel } from '@convex/lib/euro';

// All times are shown in the city's timezone, not the device's.
// shortcut: one city (CITY_TZ), pass a zone through when a city in another one exists.

const timeFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const longFmt = new Intl.DateTimeFormat(i18n.locale, {
  timeZone: TZ,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
});
const dayLongFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
const dayMonthFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: TZ, day: 'numeric', month: 'numeric' });
const dateFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: TZ, day: 'numeric', month: 'numeric', year: 'numeric' });
const euroFmt = new Intl.NumberFormat(i18n.locale, { style: 'currency', currency: 'EUR' });
const euroWholeFmt = new Intl.NumberFormat(i18n.locale, { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 0 });
/** Cents as euros on screen, without ",00" on whole amounts ("6 €", "6,50 €"; "€6.50" in English). Inputs use utils/money. */
export const formatCents = (cents: number) => (cents % 100 === 0 ? euroWholeFmt : euroFmt).format(cents / 100);
/** A street distance: "350 m" (to 10 m), "1,2 km". */
export const formatDistance = (meters: number) => (meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)} m` : `${kmText(meters, i18n.locale)} km`);
/** A count on a tab, a chip or a badge: "99+" past 99, so the label keeps its width. */
export const countText = (n: number) => (n > 99 ? '99+' : String(n));
// The German stop is set here: Intl says "Sa" or "Sa." by engine (Node, Hermes) and by what else is in the pattern.
const stop = (name: string) => (i18n.locale.startsWith('de') ? name.replace(/\.?$/, '.') : name);
// 2024-01-01 was a Monday → index 0..6 = Mon..Sun
const weekdayNames = (['short', 'long'] as const).map((weekday) => {
  const fmt = new Intl.DateTimeFormat(i18n.locale, { weekday, timeZone: 'UTC' });
  return Array.from({ length: 7 }, (_, i) => fmt.format(Date.UTC(2024, 0, 1 + i))).map(weekday === 'short' ? stop : (name) => name);
});
/** ISO weekday 1..7 (Mon..Sun) → "Mo." / "Montag", built once. */
export const weekdayName = (isoDay: number, style: 'short' | 'long' = 'short') => weekdayNames[style === 'short' ? 0 : 1][isoDay - 1];
const monthFmt = new Intl.DateTimeFormat(i18n.locale, { month: 'long', timeZone: 'UTC' });
/** "Januar" … "Dezember", index 0..11 (the age sheet and the account row). */
export const monthNames = Array.from({ length: 12 }, (_, i) => monthFmt.format(Date.UTC(2024, i, 1)));
/** { year: 2007, month: 3 } → "März 2007". */
export const formatBirth = (birth: { year: number; month: number }) => `${monthNames[birth.month - 1]} ${birth.year}`;

/** "20:00" and "Fr.": the two halves of a feed card's ticket stub. */
export const formatTime = (ms: number) => timeFmt.format(ms);
export const formatDay = (ms: number, style: 'short' | 'long' = 'short') => weekdayName(wallClock(ms, TZ).weekday, style);
/** "5.12." */
export const formatDayMonth = (ms: number) => dayMonthFmt.format(ms);
/** "Sa., 5.12." */
export const formatDayDate = (ms: number) => `${formatDay(ms)}, ${formatDayMonth(ms)}`;
/** "Sa., 5.12., 20:00" */
export const formatDateTime = (ms: number) => `${formatDayDate(ms)}, ${formatTime(ms)}`;
/** "Fr., 20:00", and from six days ahead with its date ("Fr., 15.1., 20:00"), where the weekday alone would mean another one. */
export const formatShort = (ms: number, now = Date.now()) => (ms - now < 6 * DAY ? `${formatDay(ms)}, ${formatTime(ms)}` : formatDateTime(ms));
/** The day of a deadline: "Mi.", and with its date from a week ahead on ("Mi. 7.1."), where the weekday alone would mean another one. */
export const formatDeadlineDay = (ms: number, now: number) => (ms - now < 6 * DAY ? formatDay(ms) : `${formatDay(ms)} ${formatDayMonth(ms)}`);
/** A deadline on one line: "Mi. 18:00", "Mi. 7.1. 18:00". */
export const formatDeadline = (ms: number, now: number) => `${formatDeadlineDay(ms, now)} ${formatTime(ms)}`;
/** "Samstag, 5. Dezember" */
export const formatDayLong = (ms: number) => dayLongFmt.format(ms);
const dateNumFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: TZ, day: 'numeric' });
/** "28": the big half of a date tile ("FR." / "28"). */
export const formatDayOfMonth = (ms: number) => dateNumFmt.format(ms);
/** The night a time belongs to ("2026-11-27"): it runs to 06:00, as everywhere in the app. */
export const nightKey = (ms: number) => nightOf(ms, TZ);
/**
 * "bis 23:00", or "bis So." when that is more than a day after the list starts: what a card says instead of a time for
 * an event that is simply on (convex/lib/span.ts: its `startsAt` is then the list's start, not a time to print).
 * Null for a row with a real start time.
 */
export const formatRun = (row: { startsAt: number; runsUntil?: number | null }) =>
  row.runsUntil == null ? null : t('feed.until', { when: row.runsUntil - row.startsAt <= DAY ? formatTime(row.runsUntil) : formatDay(row.runsUntil) });
export const formatLong = (ms: number) => longFmt.format(ms);
export const formatDate = (ms: number) => dateFmt.format(ms);

/**
 * An event's later dates under its card in a list (convex/lib/dates.ts): "+ So. 11:00 und 14:40", "+ 14:40" on the
 * card's own day. More than three: "+ 4 weitere Termine" (its page lists them).
 */
export function alsoLine(also: readonly number[] | undefined, lead: number) {
  if (!also?.length) return null;
  if (also.length > 3) return t('feed.alsoMore', { count: also.length });
  const days = new Map<string, number[]>();
  for (const at of also) days.set(formatDayMonth(at), [...(days.get(formatDayMonth(at)) ?? []), at]);
  const and = ` ${t('feed.alsoAnd')} `;
  return `+ ${[...days].map(([day, times]) => [day !== formatDayMonth(lead) && formatDay(times[0]), times.map(formatTime).join(and)].filter(Boolean).join(' ')).join(', ')}`;
}
/** "5.12.2026, 20:00": when something happened, in the admin area's logs and lists. */
export const formatStamp = (ms: number) => `${formatDate(ms)}, ${formatTime(ms)}`;
/** How long ago: "gerade eben", "vor 5 Min.", "gestern", "vor 3 Tagen"; from a week on the date. */
export function formatAgo(then: number, now: number) {
  const a = ago(then, now);
  return a ? t(`manage.shell.ago.${a.key}`, { count: a.count }) : formatDate(then);
}

/**
 * Price in euro cents → "Kostenlos" | "12 €" | "8–12 €" | "ab 6 €" (only a minimum is known) | null.
 * `tickets`: what its Place says about them: "Ausverkauft" ("Voll" where it is free) stands in the price's place, "8 € · Abendkasse" behind it.
 * `inLine`: the price follows other words on its line, so "kostenlos" is not capitalised.
 */
export function formatPrice(p: { isFree: boolean; priceMin: number | null; priceMax?: number | null; tickets?: 'soldOut' | 'door' | null }, inLine = false) {
  if (p.tickets === 'soldOut') {
    const none = t(p.isFree ? 'feed.full' : 'feed.soldOut');
    return inLine ? none.toLocaleLowerCase(i18n.locale) : none;
  }
  return p.tickets === 'door' ? [priceOf(p, inLine), t('feed.doorOnly')].filter(Boolean).join(' · ') : priceOf(p, inLine);
}

function priceOf(p: { isFree: boolean; priceMin: number | null; priceMax?: number | null }, inLine: boolean) {
  if (p.isFree) return inLine ? t('feed.free').toLocaleLowerCase(i18n.locale) : t('feed.free');
  if (p.priceMin == null) return null;
  if (p.priceMax == null) return t('feed.priceFrom', { price: formatCents(p.priceMin) });
  if (p.priceMax !== p.priceMin) return `${formatCents(p.priceMin).replace(/\s?€$/, '')}–${formatCents(p.priceMax)}`;
  return formatCents(p.priceMin);
}

/** Weekdays 1..7 (Mon..Sun) → "täglich" | "Di., Mi.". */
export function formatWeekdays(days: number[]) {
  if (days.length === 0 || days.length === 7) return t('deal.daily');
  return [...days].sort().map((d) => weekdayName(d)).join(', ');
}
