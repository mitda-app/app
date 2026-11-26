// Feed ranking shared by server and client (docs/tech/RANKING.md). Pure: no server imports.
import { fitsAge } from './age.ts';
import type { Proof } from './hype.ts';

export const TIERS = ['highlight', 'normal', 'listed'] as const;
export type Tier = (typeof TIERS)[number];
/** Editorial quality. "listed" is in the app but never recommended. */
export const tierWeight: Record<Tier, number> = { highlight: 1.5, normal: 1, listed: 0.5 };
/** Social proof (docs/tech/HYPE.md). Below an interest match (×1.5): "your thing" beats "everyone's thing". */
export const hypeWeight = (proof: Proof | null | undefined) => (proof === 'angesagt' ? 1.3 : proof === 'beliebt' ? 1.15 : 1);

/** `interests` only when the person chose some: "everything" and guests are undefined (no preference known). */
export type Viewer = { age?: number; interests?: string[] };
export type Rankable = {
  tier: Tier;
  categories: string[];
  ageMin?: number | null; // legal limits (AGE.md)
  ageMax?: number | null;
  fitAgeMin?: number | null; // soft: the ages it suits best
  fitAgeMax?: number | null;
  isFree?: boolean;
  deal?: boolean;
  weather?: 'rain' | 'sun' | 'cold' | null;
  crew?: boolean; // someone from the viewer's crew has it on their radar
  proof?: Proof | null; // the card's social-proof label; only the two hype levels rank
};
export type Reason = { kind: 'interest'; category: string } | { kind: 'hype'; level: 'beliebt' | 'angesagt' } | { kind: 'tier' } | null;

export const PICK_MIN = 1.2; // a pick needs something that speaks for it

/**
 * score = quality × fit × context. Fit is a ladder: a chosen interest beats the age prior, which only counts
 * when the interests say nothing. Outside the legal age the score is 0. Nothing is ever hidden by it.
 */
export function rank(item: Rankable, viewer: Viewer): { score: number; reason: Reason } {
  if (!fitsAge(item, viewer.age)) return { score: 0, reason: null };
  const liked = viewer.interests?.find((c) => item.categories.includes(c));
  const interest = viewer.interests?.length ? (liked ? 1.5 : 0.8) : 1;

  let age = 1;
  const hasFit = item.fitAgeMin != null || item.fitAgeMax != null;
  if (!liked && viewer.age !== undefined && hasFit) {
    const gap = Math.max((item.fitAgeMin ?? 0) - viewer.age, viewer.age - (item.fitAgeMax ?? Infinity), 0);
    age = gap === 0 ? 1.2 : Math.max(0.4, 1 - 0.1 * gap);
  }

  const context =
    (item.deal ? 1.2 : 1) *
    (item.crew ? 1.5 : 1) *
    hypeWeight(item.proof) *
    (item.weather === 'rain' ? 0.6 : item.weather === 'sun' ? 1.2 : item.weather === 'cold' ? 0.9 : 1) *
    // Under 20 the budget is small: free counts more.
    (item.isFree && viewer.age !== undefined && viewer.age < 20 ? 1.2 : 1);

  return {
    score: tierWeight[item.tier] * interest * age * context,
    reason: liked
      ? { kind: 'interest', category: liked }
      : item.proof === 'angesagt' || item.proof === 'beliebt'
        ? { kind: 'hype', level: item.proof }
        : item.tier === 'highlight'
          ? { kind: 'tier' }
          : null,
  };
}

export const isPick = (item: Pick<Rankable, 'tier'>, score: number) => item.tier !== 'listed' && score >= PICK_MIN;
