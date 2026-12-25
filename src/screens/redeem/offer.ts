import type { Id } from '@convex/_generated/dataModel';
import type { CampaignLook } from '@/components/campaign';
import { t } from '@/i18n';
import { errorCode, errorKey } from '@/utils/manage-error';

/** What the claim sheet needs: the deal as this viewer sees it (the alcohol-free variant when too young). */
export type Offer = {
  dealId: Id<'deals'>;
  title: string;
  tiers: { minGroupSize: number; perk: string; condition: string | null }[];
  terms: string[];
  finePrint: string | null;
  /** A brand pays for the round: its look, for the top of the sheet and the picked tier. */
  brand?: CampaignLook | null;
  /** A brand pays, with or without its look: the sheet says "Anzeige". */
  ad?: boolean;
};

/** The deal's rules, the per-guest limit and the place's blocker as short labels ("1× pro Tisch", "1× pro Woche"): ticket, claim sheet, live screen. */
export const dealTerms = (rules: readonly string[], perGuest?: { count: number; period: string }, block?: { days: number; scope: string } | null) => [
  ...rules.map((r) => t(`deal.rules.${r}`)),
  ...(perGuest ? [t(`deal.limit.${perGuest.period}`, { count: perGuest.count })] : []),
  ...(block ? [t(`deal.block.${block.scope}`, { count: block.days })] : []),
];

// The sheet is a route; the deal travels here instead of through the URL. Opened without one (reload, deep link), the sheet says so.
let offer: Offer | undefined;
export const setOffer = (next: Offer) => {
  offer = next;
};
export const currentOffer = () => offer;

/** The backend's code ('group too small') of a failed redemption, '' for anything else (network, unknown). */
export const redeemCode = errorCode;

/** Friendly text with a next step for every code of convex/redemptions.ts, and 'location denied' from the phone. */
export function redeemError(code: string): string {
  return t(`redeem.error.${errorKey(code)}`, { defaultValue: t('common.error') });
}
