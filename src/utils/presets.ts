import type { Strings } from '@/i18n/de';

import type { Category } from './categories';

type Tag = keyof Strings['facts']['tag'];
type Setting = 'indoor' | 'outdoor' | 'mixed';

/**
 * Templates for the category chips of the event, series and quick forms: one tap sets what usually goes together.
 * Labels: `manage.content.eventPreset.<key>`. The types keep every key a real category.
 */
export const EVENT_PRESETS: Record<string, { categories: Category[]; ageMin?: number; setting?: Setting; isFree?: boolean }> = {
  party: { categories: ['party', 'music'], ageMin: 18 },
  concert: { categories: ['music', 'culture'] },
  quiz: { categories: ['quiz', 'games'] },
  comedy: { categories: ['comedy', 'culture'] },
  film: { categories: ['film', 'culture'] },
  sport: { categories: ['sport'] },
  games: { categories: ['games', 'activity'] },
  market: { categories: ['market', 'food'], setting: 'outdoor', isFree: true },
};

/** The same for both place forms: kind, tags, setting and price level. Labels: `manage.shell.preset.<key>`. */
export const PLACE_PRESETS: Record<string, { categories: Category[]; tags?: Tag[]; setting?: Setting; priceLevel?: number }> = {
  bar: { categories: ['bar'], priceLevel: 2 },
  studentBar: { categories: ['bar'], tags: ['student', 'solo'], priceLevel: 1 },
  club: { categories: ['club', 'party', 'music'], priceLevel: 2 },
  beergarden: { categories: ['beergarden', 'bar'], setting: 'outdoor', priceLevel: 2 },
  cafe: { categories: ['cafe'], tags: ['alcohol_free_friendly'], priceLevel: 1 },
  culture: { categories: ['culture', 'music'], setting: 'mixed' },
};

/** The template the chosen categories are, if any: the one chip shown as picked. */
export const presetOf = (presets: Record<string, { categories: readonly string[] }>, categories: readonly string[]) =>
  Object.keys(presets).find((k) => presets[k].categories.length === categories.length && presets[k].categories.every((c) => categories.includes(c)));
