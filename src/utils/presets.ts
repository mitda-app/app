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
  concert: { categories: ['music'] },
  quiz: { categories: ['quiz'] },
  comedy: { categories: ['comedy'] },
  film: { categories: ['film'] },
  sport: { categories: ['sport'] },
  games: { categories: ['games'] },
  market: { categories: ['market'], setting: 'outdoor', isFree: true },
};

/** The same for both place forms: kind, tags, setting and price level. Labels: `manage.shell.preset.<key>`. */
export const PLACE_PRESETS: Record<string, { categories: Category[]; tags?: Tag[]; setting?: Setting; priceLevel?: number }> = {
  bar: { categories: ['bar'], priceLevel: 2 },
  studentBar: { categories: ['pub'], tags: ['student', 'solo'], priceLevel: 1 },
  club: { categories: ['club'], priceLevel: 2 },
  beergarden: { categories: ['beergarden'], setting: 'outdoor', priceLevel: 2 },
  cafe: { categories: ['cafe'], tags: ['alcohol_free_friendly'], priceLevel: 1 },
  culture: { categories: ['culture'], setting: 'mixed' },
};

/** The answer to "is there alcohol in it?": none, beer, wine and sparkling wine, spirits (docs/tech/AGE.md). */
export type Alcohol = 0 | 16 | 18;
export type DealPreset = { key: string; sizes: number[]; alcohol?: Alcohol; weekdays?: number[]; free?: boolean };
/**
 * Starter templates of the deal form, one perk per group size. The texts: `manage.content.preset.<key>`. `alcohol` unset
 * = the venue answers the question (the keyword guess preselects). `free` = comes with an alcohol-free variant.
 */
export const DEAL_PRESETS: readonly DealPreset[] = [
  // First the two that fit any place, then the ones for bars.
  { key: 'stairs', sizes: [4, 8] },
  { key: 'entry', sizes: [4], alcohol: 0 },
  { key: 'shots', sizes: [4], alcohol: 18, free: true },
  { key: 'pitcher', sizes: [6], alcohol: 16, free: true },
  { key: 'tuesday', sizes: [4], weekdays: [2] },
  { key: 'snack', sizes: [5], alcohol: 0 },
  { key: 'sekt', sizes: [8], alcohol: 16, free: true },
];

/** The template the chosen categories are, if any: the one chip shown as picked. */
export const presetOf = (presets: Record<string, { categories: readonly string[] }>, categories: readonly string[]) =>
  Object.keys(presets).find((k) => presets[k].categories.length === categories.length && presets[k].categories.every((c) => categories.includes(c)));
