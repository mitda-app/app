// Which objection the start page's hero proves with which event (src/screens/site/hero.tsx). Free of React Native, so it is tested.
import { isAllAges } from '../../../convex/lib/age.ts';
import { HOUR } from '../../../convex/lib/time.ts';

/** The objections, in the order the hero runs through them (`site.hero.asks.*`). */
export const ASKS = ['on', 'money', 'solo', 'home'] as const;
type Ask = (typeof ASKS)[number];
type Event = { startsAt: number; isFree: boolean; solo: boolean; categories: readonly string[] };
/** `week`: nothing is left tonight, so `on` is proven by the week's next event (label `whyWeek`). */
export type Proof<T> = { ask: Ask; item: T; week?: true };

// "Nachts": the second half of the night's last day, 18:00 until `tonightEnd` (06:00).
const LATE = 12 * HOUR;

/**
 * The objections that have an event to prove them, from the week in time order. One without a match is left out: the
 * hero never shows an unproven claim. `tonightEnd`: where the feed's "tonight" ends (`feedWindow`).
 */
export function heroProofs<T extends Event>(week: readonly T[], tonightEnd: number): Proof<T>[] {
  // Never a proof unless fit for every age: the start page is public (SITE.md).
  const ok = week.filter(isAllAges);
  const tonight = ok.filter((e) => e.startsAt < tonightEnd);
  const matches: Record<Ask, T[]> = {
    on: tonight.length ? tonight : ok,
    money: ok.filter((e) => e.isFree),
    solo: ok.filter((e) => e.solo),
    home: tonight.filter((e) => e.startsAt >= tonightEnd - LATE).reverse(),
  };
  const asks = ASKS.filter((a) => matches[a].length);
  // Each objection wants its first match, but the same event twice only when there is no other. Trying each one's
  // first few (as many as there are objections) always finds different events when the week has them.
  let best: T[] = [];
  let bestScore = -1;
  const walk = (picked: T[], cost: number) => {
    if (picked.length < asks.length) return matches[asks[picked.length]].slice(0, asks.length).forEach((e, i) => walk([...picked, e], cost + i));
    const score = new Set(picked).size * 100 - cost;
    if (score > bestScore) [best, bestScore] = [picked, score];
  };
  walk([], 0);
  return asks.map((ask, i) => ({ ask, item: best[i], ...(ask === 'on' && !tonight.length ? { week: true as const } : null) }));
}
