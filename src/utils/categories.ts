import { t } from '@/i18n';
import { de, type Strings } from '@/i18n/de';

/**
 * Every category, for the feed filter, setup and the account card. One source: the label map in i18n/de.ts. A new
 * category is added there (plus its icon in components/media.tsx, which the type demands) and shows up everywhere.
 */
export type Category = keyof Strings['category'];
export const CATEGORIES = Object.keys(de.category) as Category[];

/** The categories only a place has (its kind); an event takes the rest. */
export const VENUE_KINDS: Category[] = ['bar', 'club', 'beergarden', 'cafe', 'food'];
/** What an event can be: every category but the venue kinds, except food (a tasting, a street-food night). */
export const EVENT_CATEGORIES = CATEGORIES.filter((c) => c === 'food' || !VENUE_KINDS.includes(c));

/** The words of an entry's categories, as the cards say them. */
export const categoryWords = (categories: readonly string[]) => categories.map((c) => t(`category.${c as Category}`, { defaultValue: c }));
