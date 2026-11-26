import { useSyncExternalStore } from 'react';

import { t } from '@/i18n';
import { de, type Strings } from '@/i18n/de';

// The "Wann" menu, shared by Entdecken and the map. Windows: convex/lib/time.ts.
export type Range = 'tonight' | 'tomorrow' | 'weekend' | 'week';
export const RANGES: Range[] = ['tonight', 'tomorrow', 'weekend', 'week'];
export const WHEN_SECTIONS = [{ options: RANGES.map((r) => ({ value: r, label: t(`feed.range.${r}`) })) }];

// One "Wann" for the whole app, so Entdecken and the map always show the same day (same store shape as utils/plan-tray).
// `now` is fixed per pick so the subscriptions aren't recreated every render.
let when: { range: Range; now: number } = { range: 'tonight', now: Date.now() };
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const getWhen = () => when;
export function pickRange(range: Range) {
  when = { range, now: Date.now() };
  listeners.forEach((l) => l());
}
export const useWhen = () => useSyncExternalStore(subscribe, getWhen, getWhen);

export type KindFilter = 'all' | 'events' | 'places';
export type Flag = 'free' | 'deals' | 'indoor' | 'alcoholFree';
export const FLAGS: Flag[] = ['free', 'deals', 'indoor', 'alcoholFree'];
export const KINDS: KindFilter[] = ['all', 'events', 'places'];
/**
 * Every category, for the feed filter, setup and the account card. One source: the label map in i18n/de.ts. A new
 * category is added there (plus its icon in components/media.tsx, which the type demands) and shows up everywhere.
 */
export type Category = keyof Strings['category'];
export const CATEGORIES = Object.keys(de.category) as Category[];
