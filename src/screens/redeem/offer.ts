import { ConvexError } from 'convex/values';

import type { Doc, Id } from '@convex/_generated/dataModel';
import { dealValidAt } from '@convex/lib/deals';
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

/** What the group-size sheet needs: the deal as this viewer sees it (the alcohol-free variant when too young). */
export type Offer = { dealId: Id<'deals'>; title: string; tiers: { minGroupSize: number; perk: string }[] };

// The sheet is a route; the deal travels here instead of through the URL. Opened without one (reload, deep link), the sheet says so.
let offer: Offer | undefined;
export const setOffer = (next: Offer) => {
  offer = next;
};
export const currentOffer = () => offer;

/** The backend's code ('group too small') of a failed redemption, '' for anything else (network, unknown). */
export const redeemCode = (e: unknown) => (e instanceof ConvexError && typeof e.data === 'string' ? e.data : '');

/** Friendly text with a next step for every code of convex/redemptions.ts `redeem`. */
export function redeemError(code: string): string {
  const key = code.replace(/ (\w)/g, (_, c: string) => c.toUpperCase());
  return t(`redeem.error.${key}`, { defaultValue: t('redeem.error.generic') });
}
