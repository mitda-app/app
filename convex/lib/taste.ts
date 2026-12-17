// Learned taste: what a person does, per category, as 0..1 for `rank()` (docs/tech/RANKING.md). Pure: no server imports.
import { WEIGHT } from './hype.ts';
import { DAY } from './time.ts';

/** The actions that say "my thing", weighted like social proof (docs/tech/HYPE.md). */
/** `at`: when they did it. Unset (a save, a follow) = it holds for as long as it stands. */
export type TasteSignal = { signal: 'redeem' | 'plan' | 'save' | 'follow' | 'vote' | 'super' | 'no'; categories: readonly string[]; at?: number };
// "Nicht meins" (docs/tech/VISITS.md) takes away what a "War super" gives; a category never goes below 0.
const weight = (signal: TasteSignal['signal']) => (signal === 'no' ? -WEIGHT.super : WEIGHT[signal]);

// Weight that makes a category a full 1: one save (2) is a hint (0.17 < rank's "liked" 0.3), two are a like, six are certain.
export const TASTE_FULL = 12;
/** Taste moves: what they did four months ago counts half (with `now`). A save or a follow has no date and no decay. */
export const TASTE_HALF_LIFE = 120 * DAY;

/**
 * What a place is like beyond its categories, as keys `tasteOf` can count: the price level, in- or outdoors (never
 * "mixed": it says nothing), its tags and its town. `Viewer.traits` of rank() is `tasteOf` over these.
 */
export const traitsOf = (item: { priceLevel?: number | null; setting?: string | null; tags?: readonly string[] | null; townId?: string | null }): string[] => [
  ...(item.priceLevel ? [`price:${item.priceLevel}`] : []),
  ...(item.setting === 'indoor' || item.setting === 'outdoor' ? [`setting:${item.setting}`] : []),
  ...(item.tags ?? []).map((tag) => `tag:${tag}`),
  ...(item.townId ? [`town:${item.townId}`] : []),
];

/** Category → 0..1. Absolute, not relative: doing little gives small values everywhere. An item counts for each of its categories. */
export function tasteOf(signals: readonly TasteSignal[], now?: number): Record<string, number> {
  const sums: Record<string, number> = {};
  for (const { signal, categories, at } of signals) {
    const fresh = now === undefined || at === undefined ? 1 : 0.5 ** (Math.max(0, now - at) / TASTE_HALF_LIFE);
    for (const c of new Set(categories)) sums[c] = (sums[c] ?? 0) + weight(signal) * fresh;
  }
  return Object.fromEntries(Object.entries(sums).map(([c, sum]) => [c, Math.max(0, Math.min(1, sum / TASTE_FULL))]));
}
