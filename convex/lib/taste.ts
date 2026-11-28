// Learned taste: what a person does, per category, as 0..1 for `rank()` (docs/tech/RANKING.md). Pure: no server imports.
import { WEIGHT } from './hype.ts';

/** The actions that say "my thing", weighted like social proof (docs/tech/HYPE.md). */
export type TasteSignal = { signal: 'redeem' | 'plan' | 'save' | 'follow' | 'vote' | 'super' | 'no'; categories: readonly string[] };
// "Nicht meins" (docs/tech/VISITS.md) takes away what a "War super" gives; a category never goes below 0.
const weight = (signal: TasteSignal['signal']) => (signal === 'no' ? -WEIGHT.super : WEIGHT[signal]);

// Weight that makes a category a full 1: one save (2) is a hint (0.17 < rank's "liked" 0.3), two are a like, six are certain.
export const TASTE_FULL = 12;

/** Category → 0..1. Absolute, not relative: doing little gives small values everywhere. An item counts for each of its categories. */
export function tasteOf(signals: readonly TasteSignal[]): Record<string, number> {
  const sums: Record<string, number> = {};
  for (const { signal, categories } of signals) for (const c of new Set(categories)) sums[c] = (sums[c] ?? 0) + weight(signal);
  return Object.fromEntries(Object.entries(sums).map(([c, sum]) => [c, Math.max(0, Math.min(1, sum / TASTE_FULL))]));
}
