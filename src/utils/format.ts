import { i18n, t } from '@/i18n';

// All times are shown in the city's timezone, not the device's.
const TZ = 'Europe/Berlin';

const shortFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit' });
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
// 2024-01-01 was a Monday → index 0..6 = Mon..Sun
const weekdayNames = Array.from({ length: 7 }, (_, i) =>
  new Intl.DateTimeFormat(i18n.locale, { weekday: 'short', timeZone: 'UTC' }).format(Date.UTC(2024, 0, 1 + i)),
);

export const formatShort = (ms: number) => shortFmt.format(ms);
export const formatLong = (ms: number) => longFmt.format(ms);
export const formatDate = (ms: number) => dateFmt.format(ms);

/** Price in euro cents → "Kostenlos" | "12,00 €" | "8,00–12,00 €" | null. */
export function formatPrice(p: { isFree: boolean; priceMin: number | null; priceMax?: number | null }) {
  if (p.isFree) return t('feed.free');
  if (p.priceMin == null) return null;
  if (p.priceMax != null && p.priceMax !== p.priceMin) {
    return `${euroFmt.format(p.priceMin / 100)} – ${euroFmt.format(p.priceMax / 100)}`;
  }
  return euroFmt.format(p.priceMin / 100);
}

/** Weekdays 1..7 (Mon..Sun) → "täglich" | "Di, Mi". */
export function formatWeekdays(days: number[]) {
  if (days.length === 0 || days.length === 7) return t('deal.daily');
  return [...days].sort().map((d) => weekdayNames[d - 1]).join(', ');
}
