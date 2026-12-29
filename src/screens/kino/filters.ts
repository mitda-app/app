// The Kino page's filters (mock-up kino-3.html, screen 3): one store for the page and its filter page (/kino-filter),
// as Entdecken's filters are one store for the feed and /filter. Filtered on the device: a day has about 15 films.
import { useSyncExternalStore } from 'react';

import { t } from '@/i18n';
import { deviceValue } from '@/utils/device-value';

import type { KinoFilters, Mood, Slot } from './filter-core';

export { applyKinoFilters, MOODS, SLOTS, slotOf } from './filter-core';
export type { KinoFilters, Mood, Slot } from './filter-core';

const NONE: KinoFilters = { moods: [] };

const picked = deviceValue(NONE);
const change = (next: (f: KinoFilters) => KinoFilters) => picked.set(next(picked.get()));

export const useKinoFilters = () => useSyncExternalStore(picked.subscribe, picked.get, picked.get);
export const toggleMood = (mood: Mood) => change((f) => ({ ...f, moods: f.moods.includes(mood) ? f.moods.filter((m) => m !== mood) : [...f.moods, mood] }));
/** One at a time; picking the chosen one again clears it. */
export const toggleSlot = (slot: Slot) => change((f) => ({ ...f, slot: f.slot === slot ? undefined : slot }));
export const toggleShort = () => change((f) => ({ ...f, short: f.short ? undefined : true }));
export const toggleOv = () => change((f) => ({ ...f, ov: f.ov ? undefined : true }));
export const resetKinoFilters = () => picked.set(NONE);

/** What is picked, in words, for the context line under the bar ("Zum Lachen · Ab 20 Uhr"). */
export const kinoFilterLabels = (f: KinoFilters) => [
  ...f.moods.map((m) => t(`kino.moods.${m}`)),
  ...(f.slot ? [t(`kino.slots.${f.slot}`)] : []),
  ...(f.short ? [t('kino.short')] : []),
  ...(f.ov ? [t('kino.ovFilter')] : []),
];
