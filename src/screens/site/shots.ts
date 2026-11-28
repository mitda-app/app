// Which events the phone's screens draw (src/screens/site/screens.tsx). Pure, so it is tested.
import { shown } from './picks-filter.ts';

/** The categories of an event the page may name (it is public to every age): asked of the picks' filter, the one place that knows. */
export const dry = (categories: readonly string[]) => categories.filter((c) => shown([{ categories: [c] }]).length > 0);

/**
 * The first `count` events the page may show, in the week's order. None at all with fewer than two: a plan needs two
 * options, and a screen never mixes real events with stand-ins.
 */
export const realShots = <T extends { categories: readonly string[] }>(items: readonly T[], count: number) => {
  const real = shown(items).slice(0, count);
  return real.length < 2 ? [] : real;
};
