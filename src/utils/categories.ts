import { CATEGORY_KEYS, EVENT_CATEGORIES as EVENT_KEYS, GROUPS, GROUP_KEYS, groupOf, PLACE_CATEGORIES, type Group } from '@convex/lib/categories';
import { t } from '@/i18n';
import { de, type Strings } from '@/i18n/de';

/**
 * Every category, in the order of its group. The list, the groups and what a place or an event can be are in
 * convex/lib/categories.ts; a new category is added there, gets its label in i18n (de and en) and its icon in
 * components/media.tsx (the types demand both) and shows up everywhere.
 */
export type Category = keyof Strings['category'];
export const CATEGORIES: Category[] = [...CATEGORY_KEYS]; // the types hold: a key without a label in i18n does not compile
de.group satisfies Record<Group, string>;
export { GROUPS, GROUP_KEYS, groupOf, type Group };

/** What a place can be (its kind). */
export const VENUE_KINDS: readonly Category[] = PLACE_CATEGORIES;
/** What an event can be. */
export const EVENT_CATEGORIES: readonly Category[] = EVENT_KEYS;

/** Every category of the picked groups: what an interest in a group means to the ranking and the filters. */
export const categoriesOfGroups = (groups: readonly Group[]): Category[] => groups.flatMap((g) => GROUPS[g]);
/** The groups a list of categories touches: a group counts as picked when one of its categories is. */
export const groupsOf = (categories: readonly string[]) => GROUP_KEYS.filter((g) => GROUPS[g].some((c) => categories.includes(c)));

/** The words of an entry's categories, as the cards say them. */
export const categoryWords = (categories: readonly string[]) => categories.map((c) => t(`category.${c as Category}`, { defaultValue: c }));
