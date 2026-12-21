// What an entry is (27 categories) and how a person asks for it (8 groups). Owner, 2026-12-21: the 15 categories that
// did both jobs "don't work for everything". An entry stores its exact categories; a group is only a way to ask
// (setup stickers, the first row of filter chips). Labels: src/i18n → `category` and `group`. Pure, shared with the app.

/** The groups, in the order they are shown, each with its categories in order. */
export const GROUPS = {
  eat: ['restaurant', 'snack', 'cafe', 'food'],
  bars: ['bar', 'pub', 'shisha', 'beergarden'],
  night: ['club', 'party', 'festival'],
  live: ['music', 'venue'],
  stage: ['theater', 'comedy', 'show', 'talk'],
  cinema: ['film'],
  art: ['museum', 'culture'],
  todo: ['play', 'sport', 'park', 'quiz', 'games', 'workshop', 'market'],
} as const;
export type Group = keyof typeof GROUPS;
export const GROUP_KEYS = Object.keys(GROUPS) as Group[];
export type CategoryKey = (typeof GROUPS)[Group][number];
export const CATEGORY_KEYS: readonly CategoryKey[] = GROUP_KEYS.flatMap((g) => GROUPS[g]);

/** What a place can be (its kind). `culture` is an arts centre, `venue` a hall or stage, `play` bowling, laser tag, an escape room. */
export const PLACE_CATEGORIES: readonly CategoryKey[] = ['restaurant', 'snack', 'cafe', 'bar', 'pub', 'shisha', 'beergarden', 'club', 'venue', 'theater', 'film', 'museum', 'culture', 'play', 'sport', 'park'];
/** What an event can be. `food` is a brunch, a buffet, a tasting; `museum` an exhibition; `play` and `park` an outing. */
export const EVENT_CATEGORIES: readonly CategoryKey[] = ['food', 'party', 'festival', 'music', 'theater', 'comedy', 'show', 'talk', 'film', 'museum', 'play', 'sport', 'park', 'quiz', 'games', 'workshop', 'market'];

/** The group a category belongs to. */
export const groupOf = (category: string) => GROUP_KEYS.find((g) => (GROUPS[g] as readonly string[]).includes(category));

/** Places about drinking: a stop of a Kneipentour, from 16 (lib/age.ts, lib/surprise.ts). A club and a café are neither. */
export const PUBS: readonly string[] = ['bar', 'pub', 'shisha', 'beergarden'];
/** Places to eat. */
export const EATS: readonly string[] = ['restaurant', 'snack'];
