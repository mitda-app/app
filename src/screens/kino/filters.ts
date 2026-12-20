// The Kino page's filters (mock-up kino-3.html, screen 3): one store for the page and its filter page (/kino-filter),
// as Entdecken's filters are one store for the feed and /filter. Filtered on the device: a day has about 15 films.
import { useSyncExternalStore } from 'react';

import { t } from '@/i18n';

import type { KinoFilters, Mood, Slot } from './filter-core';

export { applyKinoFilters, MOODS, SLOTS, slotOf } from './filter-core';
export type { KinoFilters, Mood, Slot } from './filter-core';

const NONE: KinoFilters = { moods: [] };

let filters = NONE;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const get = () => filters;
const set = (next: KinoFilters) => {
  filters = next;
  listeners.forEach((fn) => fn());
};

export const useKinoFilters = () => useSyncExternalStore(subscribe, get, get);
export const toggleMood = (mood: Mood) => set({ ...filters, moods: filters.moods.includes(mood) ? filters.moods.filter((m) => m !== mood) : [...filters.moods, mood] });
/** One at a time; picking the chosen one again clears it. */
export const toggleSlot = (slot: Slot) => set({ ...filters, slot: filters.slot === slot ? undefined : slot });
export const toggleShort = () => set({ ...filters, short: filters.short ? undefined : true });
export const toggleOv = () => set({ ...filters, ov: filters.ov ? undefined : true });
export const resetKinoFilters = () => set(NONE);

/** What is picked, in words, for the context line under the bar ("Zum Lachen · Ab 20 Uhr"). */
export const kinoFilterLabels = (f: KinoFilters) => [
  ...f.moods.map((m) => t(`kino.moods.${m}`)),
  ...(f.slot ? [t(`kino.slots.${f.slot}`)] : []),
  ...(f.short ? [t('kino.short')] : []),
  ...(f.ov ? [t('kino.ovFilter')] : []),
];
