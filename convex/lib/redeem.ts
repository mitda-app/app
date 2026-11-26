// Redemption rules (docs/tech/MANAGE.md "Redemption", docs/tech/AGE.md). Pure: no server imports.
import { dealAgeMin } from './age.ts';

const DAY = 24 * 60 * 60 * 1000;
export const SHOW_MS = 10 * 60 * 1000;
export const MAX_GROUP = 50;

type Tier = { minGroupSize: number; perk: string; perkAlcoholFree?: string };
type DealRules = { tiers: Tier[]; ageMin?: number; requiresAge18?: boolean; titleAlcoholFree?: string };

/** The highest tier the group reaches, or null when it is smaller than the lowest tier. */
export function pickTier<T extends { minGroupSize: number }>(tiers: T[], groupSize: number): T | null {
  return tiers.filter((t) => t.minGroupSize <= groupSize).sort((a, b) => b.minGroupSize - a.minGroupSize)[0] ?? null;
}

export type RedeemError = 'bad group size' | 'age needed' | 'too young' | 'group too small';

/**
 * What a group of this size and a guest of this age gets: the perk, or the error code.
 * Alcohol deal + unknown age = ask first; too young = the alcohol-free perk if the deal has one for a reached tier.
 */
export function redeemPerk(deal: DealRules, groupSize: number, age: number | undefined): { perk: string; alcoholFree: boolean } | RedeemError {
  if (!Number.isInteger(groupSize) || groupSize < 1 || groupSize > MAX_GROUP) return 'bad group size';
  const ageMin = dealAgeMin(deal);
  if (ageMin !== undefined && age === undefined) return 'age needed';
  if (ageMin === undefined || age! >= ageMin) {
    const tier = pickTier(deal.tiers, groupSize);
    return tier ? { perk: tier.perk, alcoholFree: false } : 'group too small';
  }
  const free = deal.titleAlcoholFree ? deal.tiers.filter((t) => t.perkAlcoholFree) : [];
  if (!free.length) return 'too young';
  const tier = pickTier(free, groupSize);
  return tier ? { perk: tier.perkAlcoholFree!, alcoholFree: true } : 'group too small';
}

/** `maxRedemptionsPerDay` unset = no limit. */
export function soldOut(redeemedToday: number, maxPerDay: number | undefined) {
  return maxPerDay !== undefined && redeemedToday >= maxPerDay;
}

/** Staff should check the ID: an alcohol deal, and the guest got the regular perk. */
export function checkId(deal: { ageMin?: number; requiresAge18?: boolean }, alcoholFree: boolean) {
  return dealAgeMin(deal) !== undefined && !alcoholFree;
}

/** Groups and guests of the last 7 and 30 days. */
export function tally(rows: { _creationTime: number; groupSize: number }[], now: number) {
  const out = { week: 0, month: 0, guestsWeek: 0, guestsMonth: 0 };
  for (const r of rows) {
    if (r._creationTime <= now - 30 * DAY) continue;
    out.month++;
    out.guestsMonth += r.groupSize;
    if (r._creationTime > now - 7 * DAY) {
      out.week++;
      out.guestsWeek += r.groupSize;
    }
  }
  return out;
}
