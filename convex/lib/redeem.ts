// Redemption rules (docs/tech/MANAGE.md "Redemption", docs/tech/AGE.md). Pure: no server imports.
import { metersBetween, type LatLng } from '../../src/utils/near.ts';
import { dealAgeMin, dealFits } from './age.ts';
import { addDays } from './series.ts';
import { DAY, MIN, nightOf } from './time.ts';

/** The city-local night of `ms` ('YYYY-MM-DD', the day runs to 06:00): a deal from 20:00 to 02:00 is one night. */
export { nightOf };

export const SHOW_MS = 10 * MIN;
/** A claim holds a spot in the limits this long; activate it in front of staff before then. */
export const CLAIM_MS = 15 * MIN;
export const MAX_GROUP = 50;
/** Per account and hour (convex/redemptions.ts); an account that reaches one is worth a look (lib/alerts.ts). */
export const CLAIMS_PER_HOUR = 10;
export const ACTIVATIONS_PER_HOUR = 20;
/** Activation only this close to the venue, after taking off the phone's own accuracy (at most ACCURACY_MAX). */
export const NEAR_M = 150;
const ACCURACY_MAX = 100;

type Tier = { minGroupSize: number; perk: string; perkAlcoholFree?: string; condition?: string };
type DealRules = { tiers: Tier[]; ageMin?: number; requiresAge18?: boolean; titleAlcoholFree?: string; brand?: object };

/** The highest tier the group reaches, or null when it is smaller than the lowest tier. */
export function pickTier<T extends { minGroupSize: number }>(tiers: T[], groupSize: number): T | null {
  return tiers.filter((t) => t.minGroupSize <= groupSize).sort((a, b) => b.minGroupSize - a.minGroupSize)[0] ?? null;
}

export type RedeemError = 'bad group size' | 'age needed' | 'too young' | 'group too small';

/**
 * What a group of this size and a guest of this age gets: the perk, or the error code.
 * Alcohol deal + unknown age = ask first; too young = the alcohol-free perk if the deal has one for a reached tier.
 */
export function redeemPerk(
  deal: DealRules,
  groupSize: number,
  age: number | undefined,
): { perk: string; alcoholFree: boolean; condition?: string } | RedeemError {
  if (!Number.isInteger(groupSize) || groupSize < 1 || groupSize > MAX_GROUP) return 'bad group size';
  const ageMin = dealAgeMin(deal);
  if (ageMin !== undefined && age === undefined) return 'age needed';
  if (dealFits({ ageMin, brand: deal.brand }, age)) {
    const tier = pickTier(deal.tiers, groupSize);
    return tier ? { perk: tier.perk, alcoholFree: false, ...(tier.condition && { condition: tier.condition }) } : 'group too small';
  }
  const free = deal.titleAlcoholFree ? deal.tiers.filter((t) => t.perkAlcoholFree) : [];
  if (!free.length) return 'too young';
  const tier = pickTier(free, groupSize);
  return tier ? { perk: tier.perkAlcoholFree!, alcoholFree: true, ...(tier.condition && { condition: tier.condition }) } : 'group too small';
}

export type Period = 'day' | 'week' | 'month' | 'ever';
export type Limit = { count: number; period: Period };

/** First night of the period `night` is in (week = Monday), '' for 'ever'. Rows with `day >=` it are in the period. */
export function periodStart(period: Period, night: string) {
  if (period === 'ever') return '';
  if (period === 'day') return night;
  if (period === 'month') return night.slice(0, 8) + '01';
  const weekday = (new Date(night + 'T00:00:00Z').getUTCDay() + 6) % 7; // 0 = Mon
  return addDays(night, -weekday);
}

/** The first night of the next period: when a guest at their limit can claim again. null for 'ever'. */
export function nextPeriod(period: Period, night: string) {
  if (period === 'ever') return null;
  if (period === 'day') return addDays(night, 1);
  if (period === 'week') return addDays(periodStart('week', night), 7);
  const [y, m] = night.split('-').map(Number);
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
}

/** The per-guest limit: once per night unless the venue set one. */
export const guestLimit = (deal: { perGuest?: Limit }): Limit => deal.perGuest ?? { count: 1, period: 'day' };

/** The total limit; old deals kept a daily number in `maxRedemptionsPerDay`. */
export const dealCap = (deal: { cap?: Limit; maxRedemptionsPerDay?: number }): Limit | undefined =>
  deal.cap ?? (deal.maxRedemptionsPerDay !== undefined ? { count: deal.maxRedemptionsPerDay, period: 'day' } : undefined);

/**
 * The blocker (owner, 2026-12-19): after a guest activates a deal, the place's deal (`scope` 'deal') or all its deals
 * ('place') are closed to them for `days` nights, counted from the night of the activation. `days` 0 = off. Set per place.
 */
export type DealBlock = { days: number; scope: 'deal' | 'place' };
export const DEAL_BLOCK: DealBlock = { days: 14, scope: 'deal' };
/** Choices in Mein Place. At most 90: redemptions lose their guest after 90 days (redemptions.anonymize). */
export const BLOCK_DAYS = [0, 1, 7, 14, 30] as const;
export const BLOCK_MAX = 90;
export const dealBlock = (place: { dealBlock?: DealBlock }): DealBlock => place.dealBlock ?? DEAL_BLOCK;

/** The first night of the window the blocker looks back over: rows with `day >=` it can block tonight. */
export const blockFrom = (block: DealBlock, night: string) => addDays(night, 1 - Math.max(1, block.days));

/**
 * The night the guest may claim `dealId` again under the blocker, or null when nothing blocks. `rows`: the guest's (and
 * their phone's) rows at the place from `blockFrom` on. A trial blocks nothing: the venue's team must be able to try again.
 */
export function blockedUntil(rows: { dealId: string; day: string; activatedAt?: number; claimedUntil?: number; trial?: true }[], block: DealBlock, dealId: string, night: string) {
  if (block.days <= 0) return null;
  const last = rows
    .filter((r) => activated(r) && !r.trial && (block.scope === 'place' || r.dealId === dealId))
    .reduce<string | null>((max, r) => (max === null || r.day > max ? r.day : max), null);
  const again = last && addDays(last, block.days);
  return again && again > night ? again : null;
}

type Row = { claimedUntil?: number; activatedAt?: number };

/** Activated, or from before claims existed (no `claimedUntil`). Only these count in stats and fees. */
export const activated = (r: Row) => r.activatedAt !== undefined || r.claimedUntil === undefined;

/** A real guest's activation: the round went out. A trial is the venue's own team (or an admin) trying the flow. */
export const given = (r: Row & { trial?: true }) => activated(r) && !r.trial;

/**
 * "Stimmt nicht" (docs/tech/MANAGE.md "Objections"): the venue says a group was not there. `counts` is our answer, unset
 * while it waits (`open`).
 */
export const DISPUTE_REASONS = ['absent', 'fewer', 'twice'] as const;
export type DisputeReason = (typeof DISPUTE_REASONS)[number];
export type Dispute = { reason: DisputeReason; at: number; open?: true; counts?: boolean };
/** How long after the activation a venue can object. Shorter than FREEZE_DAY (lib/recap.ts), so every objection is in before the month is fixed. */
export const DISPUTE_MS = 7 * DAY;
export const canDispute = (r: Row & { _creationTime: number; trial?: true; dispute?: Dispute }, now: number) =>
  given(r) && (!r.dispute || !!r.dispute.open) && now - (r.activatedAt ?? r._creationTime) < DISPUTE_MS;

/** An objection holds until we say the group counts after all. */
export const struck = (r: { dispute?: Dispute }) => !!r.dispute && r.dispute.counts !== true;

/** What the numbers, the recap and a fee count: a round given that the venue does not dispute. */
export const counted = (r: Row & { trial?: true; dispute?: Dispute }) => given(r) && !struck(r);

/** A trial skips the venue's total limit and is never counted, so it has one of its own: this many per place and night. */
export const TRIAL_MAX = 3;

/** The trials at `placeId` in `night` that hold: activated, or a claim still running. */
export const trialsUsed = (rows: (Row & { trial?: true; placeId: string; day: string })[], placeId: string, night: string, now: number) =>
  rows.filter((r) => r.trial && r.placeId === placeId && r.day === night && holdsSpot(r, now)).length;

/** Holds a spot in the limits: activated, or a claim that hasn't run out. */
export const holdsSpot = (r: Row, now: number) => activated(r) || r.claimedUntil! > now;

/** Spots taken out of `limit`. */
export const used = (rows: Row[], now: number) => rows.filter((r) => holdsSpot(r, now)).length;

/** Whether a phone at `at` (± `accuracy` m) may be at the venue at `place`. A big site counts out to its radius. */
export function nearVenue(place: LatLng & { radiusM?: number }, at: LatLng, accuracy: number) {
  if (![at.lat, at.lng, accuracy].every(Number.isFinite) || accuracy < 0) return false;
  return metersBetween(place, at) - Math.min(accuracy, ACCURACY_MAX) <= NEAR_M + (place.radiusM ?? 0);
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

/** The phone's fix at activation, as expo-location gives it. `platform` = EXPO_OS. Never stored. */
export type Fix = LatLng & { accuracy: number; timestamp?: number; mocked?: boolean; platform?: string };

/** Older or newer than this against the server clock: a replayed fix. */
export const FIX_MAX_AGE_MS = 2 * MIN;

/**
 * How far to trust a fix (docs/tech/MANAGE.md "Location checks"). `mocked` = the OS says so: block, tell the guest.
 * `suspect` = near-certain fake (a pin on the venue's exact coordinates, no accuracy on a phone, a replayed fix): block,
 * neutral notice. `weak` = plausible but odd: allow, flag for staff. The rule that fired goes to the security log.
 */
export function locationVerdict(
  place: LatLng,
  fix: Fix,
  now: number,
): { kind: 'ok' } | { kind: 'mocked' } | { kind: 'suspect' | 'weak'; rule: string } {
  if (fix.mocked === true) return { kind: 'mocked' };
  const web = fix.platform === 'web';
  // Spoofers drop the pin on the venue: a real fix within ~10 cm of the stored point is all but impossible.
  if (Math.abs(fix.lat - place.lat) < 1e-6 && Math.abs(fix.lng - place.lng) < 1e-6) return { kind: 'suspect', rule: 'venue pin' };
  // A phone's OS always reports an accuracy; some browsers don't (the client sends 0 then).
  if (!web && !(fix.accuracy > 0)) return { kind: 'suspect', rule: 'no accuracy' };
  if (fix.timestamp !== undefined && !(Math.abs(now - fix.timestamp) <= FIX_MAX_AGE_MS)) return { kind: 'suspect', rule: 'stale fix' };
  if (web) return { kind: 'weak', rule: 'web' }; // browsers can't report spoofing at all
  // Android's fused provider gives fractional metres; mock apps often set a whole number. iOS rounds itself, so not there.
  if (fix.platform === 'android' && Number.isInteger(fix.accuracy)) return { kind: 'weak', rule: 'round accuracy' };
  return { kind: 'ok' };
}
