import { ConvexError } from 'convex/values';

import type { Doc, Id } from '@convex/_generated/dataModel';
import { dealValidAt } from '@convex/lib/deals';
import { wallClock } from '@convex/lib/time';
import { t } from '@/i18n';

// shortcut: one city, one timezone (same constant as src/utils/format.ts); take it from the place once a second city exists.
const TZ = 'Europe/Berlin';

/**
 * Whether the deal can be redeemed right now: the server's own check on weekday and time window. The deal's date range
 * isn't sent to guests, so the server still has the last word ('deal not valid now').
 */
export const validNow = (deal: { validWeekdays: number[]; validFromTime: string | null; validToTime: string | null }, now: number) =>
  dealValidAt(
    { validWeekdays: deal.validWeekdays, validFromTime: deal.validFromTime ?? undefined, validToTime: deal.validToTime ?? undefined } as Doc<'deals'>,
    now,
    TZ,
  );

/**
 * Minutes until the deal opens later today (valid weekday, window not started yet), else null.
 * shortcut: a window that wraps past midnight and an upcoming valid weekday tomorrow aren't counted down, only today's start.
 */
export const startsInMin = (deal: { validWeekdays: number[]; validFromTime: string | null; validToTime: string | null }, now: number) => {
  if (!deal.validFromTime) return null;
  const w = wallClock(now, TZ);
  if (deal.validWeekdays.length && !deal.validWeekdays.includes(w.weekday)) return null;
  const [h, m] = deal.validFromTime.split(':').map(Number);
  const diff = h * 60 + m - (w.h * 60 + w.min);
  return diff > 0 ? diff : null;
};

/** What the claim sheet needs: the deal as this viewer sees it (the alcohol-free variant when too young). */
export type Offer = {
  dealId: Id<'deals'>;
  title: string;
  tiers: { minGroupSize: number; perk: string; condition: string | null }[];
  terms: string[];
  finePrint: string | null;
};

/** The deal's rules and the per-guest limit as short labels ("1× pro Tisch", "1× pro Woche"): ticket, claim sheet, live screen. */
export const dealTerms = (rules: readonly string[], perGuest?: { count: number; period: string }) => [
  ...rules.map((r) => t(`deal.rules.${r}`)),
  ...(perGuest ? [t(`deal.limit.${perGuest.period}`, { count: perGuest.count })] : []),
];

// The sheet is a route; the deal travels here instead of through the URL. Opened without one (reload, deep link), the sheet says so.
let offer: Offer | undefined;
export const setOffer = (next: Offer) => {
  offer = next;
};
export const currentOffer = () => offer;

/** The backend's code ('group too small') of a failed redemption, '' for anything else (network, unknown). */
export const redeemCode = (e: unknown) => (e instanceof ConvexError && typeof e.data === 'string' ? e.data : '');

/** Friendly text with a next step for every code of convex/redemptions.ts, and 'location denied' from the phone. */
export function redeemError(code: string): string {
  const key = code.replace(/ (\w)/g, (_, c: string) => c.toUpperCase());
  return t(`redeem.error.${key}`, { defaultValue: t('redeem.error.generic') });
}
