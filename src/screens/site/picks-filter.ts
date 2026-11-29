// Which stickers the start page shows and which events a sticker gets (src/screens/site/picks.tsx). Pure, so it is tested.
import { isAllAges } from '../../../convex/lib/age.ts';

/** The stickers, in this order. Never bars, clubs or beer gardens: the start page is public to every age (SITE.md). */
export const PICKS = ['music', 'quiz', 'party', 'culture', 'market', 'sport', 'games', 'cafe', 'activity'] as const;
export type Pick = (typeof PICKS)[number] | 'all';

/** The most cards a sticker puts on the shelf. */
export const SHELF = 8;

type Categorised = { categories: readonly string[] };

/** The events the page may show at all: fit for every age, so none in a bar, a club or a beer garden. */
export const shown = <T extends Categorised>(week: readonly T[]) => week.filter(isAllAges);

/** The stickers of a week: the categories that have something to show, so no sticker ever gives an empty shelf. */
export const stickersOf = (week: readonly Categorised[]) => {
  const has = new Set(shown(week).flatMap((e) => e.categories));
  return PICKS.filter((c) => has.has(c));
};

/** A sticker's shelf: its events in the week's (time) order, `all` = whatever comes next. */
export const shelfOf = <T extends Categorised>(week: readonly T[], pick: Pick) =>
  shown(week)
    .filter((e) => pick === 'all' || e.categories.includes(pick))
    .slice(0, SHELF);
