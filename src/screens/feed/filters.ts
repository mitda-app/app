import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import type { Id } from '@convex/_generated/dataModel';
import { feedWindow, nightDay, nightOffset, wallClock, type FeedRange } from '@convex/lib/time';
import type { Region } from '@/hooks/use-city';
import { i18n, t } from '@/i18n';
import { de, type Strings } from '@/i18n/de';
import { queryClock } from '@/utils/clock';

// The day strip, shared by Entdecken and the map. Windows: convex/lib/time.ts ("week" stays valid there, the strip has no use for it).
export type Range = Exclude<FeedRange, 'week'>;
export const RANGES: Range[] = ['tonight', 'tomorrow', 'weekend', 'day2', 'day3', 'day4', 'day5', 'day6'];

// One city for now; every label is in its time, not the device's (same as utils/format.ts).
const TZ = 'Europe/Berlin';
const HOUR = 3600_000;
const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(i18n.locale, { timeZone: TZ, ...options });
const shortDay = fmt({ weekday: 'short' });
const longDay = fmt({ weekday: 'long' });
const dateLine = fmt({ weekday: 'short', day: 'numeric', month: 'short' });

/** Noon of the day a single-night range starts on; null for the weekend. */
const dayOf = (range: Range, now: number) => {
  const n = nightOffset(range);
  return n === null ? null : nightDay(n, now, TZ);
};
/** Before 06:00 "tonight" is the rest of last night, so the names shift by one: Heute Nacht · Heute · Morgen (= day2). */
const lateNight = (now: number) => wallClock(now, TZ).h < 6;
type Name = 'lateNight' | 'tonight' | 'tomorrow' | 'weekend';
const LATE_NAMES: Partial<Record<Range, Name>> = { tonight: 'lateNight', tomorrow: 'tonight', day2: 'tomorrow', weekend: 'weekend' };
/** The range's own name, or null when it is called by its weekday. */
const nameOf = (range: Range, now: number): Name | null =>
  lateNight(now) ? (LATE_NAMES[range] ?? null) : range.startsWith('day') ? null : (range as Name);

/** The strip's entries: Heute · Morgen · Wochenende · Mi · Do … */
export const dayOptions = (now: number) =>
  RANGES.map((range) => {
    const name = nameOf(range, now);
    if (name) return { value: range, label: t(`feed.range.${name}`) };
    const day = dayOf(range, now)!;
    return { value: range, label: shortDay.format(day), accessibilityLabel: longDay.format(day) };
  });

/** "Heute Abend, Felix." / "Samstag." */
export function heroTitle(range: Range, now: number, name: string | undefined) {
  const own = nameOf(range, now);
  return t(`feed.${name ? 'heroNamed' : 'hero'}.${own ?? 'day'}`, { name, day: own ? undefined : longDay.format(dayOf(range, now)!) });
}

/** "Do., 26. Nov." for a single night, "Fr. – So., 29. Nov." for the weekend (from today on once it has begun). */
export function dateLabel(range: Range, now: number) {
  // The rest of last night is all on today's date.
  const day = range === 'tonight' && lateNight(now) ? now : dayOf(range, now);
  if (day !== null) return dateLine.format(day);
  const [from, to] = feedWindow('weekend', now, TZ);
  // A night belongs to the day it starts on; the window ends Monday 06:00.
  const first = from - 6 * HOUR;
  const last = to - 12 * HOUR;
  return shortDay.format(first) === shortDay.format(last) ? dateLine.format(last) : `${shortDay.format(first)} – ${dateLine.format(last)}`;
}

/** The timeline's group of an event: the time of day within one night, the day when the range spans several. */
export function timeGroup(range: Range, startsAt: number) {
  if (range === 'weekend') return longDay.format(startsAt - 6 * HOUR);
  const h = wallClock(startsAt, TZ).h;
  return t(`feed.group.${h < 6 ? 'late' : h < 18 ? 'day' : h < 21 ? 'evening' : 'night'}`);
}

// One store for the whole app (same shape as utils/plan-tray): the day, so Entdecken and the map always show the same
// one, and the filters, so the filter sheet (its own route) can change what the feed shows.
// `now` is fixed per pick so the subscriptions aren't recreated every render.
let when: { range: Range; now: number } = { range: 'tonight', now: queryClock() };
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const emit = () => listeners.forEach((l) => l());
const getWhen = () => when;
// Back in the app after a while (the next day, even): the clock moves on, so "Heute" is today again.
const STALE = 10 * 60_000;
AppState.addEventListener('change', (state) => {
  if (state === 'active' && Date.now() - when.now > STALE) pickRange(when.range);
});
/** Returns the new `now`. */
export function pickRange(range: Range) {
  when = { range, now: queryClock() };
  emit();
  return when.now;
}
export const useWhen = () => useSyncExternalStore(subscribe, getWhen, getWhen);

export type KindFilter = 'all' | 'events' | 'places';
export type Flag = 'free' | 'deals' | 'indoor' | 'alcoholFree' | 'awareness' | 'openNow' | 'solo' | 'following';
// Extras has two groups: facts about the place, and "Für dich" (docs/tech/SOCIAL.md).
export const FACT_FLAGS: Flag[] = ['openNow', 'free', 'deals', 'indoor', 'alcoholFree', 'awareness'];
export const SOCIAL_FLAGS: Flag[] = ['solo', 'following'];
export const FLAGS: Flag[] = [...FACT_FLAGS, ...SOCIAL_FLAGS];
export const KINDS: KindFilter[] = ['all', 'events', 'places'];
/**
 * Every category, for the feed filter, setup and the account card. One source: the label map in i18n/de.ts. A new
 * category is added there (plus its icon in components/media.tsx, which the type demands) and shows up everywhere.
 */
export type Category = keyof Strings['category'];
export const CATEGORIES = Object.keys(de.category) as Category[];

/** What the feed is narrowed to. `flags` holds only the ones that are on, so equal filters are equal query arguments. */
export type Filters = { kind: KindFilter; category?: Category; flags: Partial<Record<Flag, true>>; town?: { slug: string; id: Id<'towns'> | null } };
const NO_FILTERS: Filters = { kind: 'all', flags: {} };
let filters = NO_FILTERS;
const getFilters = () => filters;
const setFilters = (next: Filters) => {
  filters = next;
  emit();
};
export const useFilters = () => useSyncExternalStore(subscribe, getFilters, getFilters);
export const setKind = (kind: KindFilter) => setFilters({ ...filters, kind });
/** Picking the chosen category again clears it. */
export const toggleCategory = (category: Category) => setFilters({ ...filters, category: filters.category === category ? undefined : category });
export function toggleFlag(flag: Flag) {
  const { [flag]: on, ...rest } = filters.flags;
  setFilters({ ...filters, flags: on ? rest : { ...rest, [flag]: true } });
}
/** Picking the chosen place again clears it. A town is the region's: kept with its slug, so another region starts on all. */
export const toggleTown = (slug: string, id: Id<'towns'> | null) =>
  setFilters({ ...filters, town: filters.town?.slug === slug && filters.town.id === id ? undefined : { slug, id } });
/** The town filter for this region: undefined = the whole region, null = the city itself, an id = that town. */
export const townIn = (f: Filters, slug: string) => (f.town?.slug === slug ? f.town.id : undefined);
export const resetFilters = () => setFilters(NO_FILTERS);

/** The active filters in words, in the sheet's order: "Events", "Bars", "Flöha", "Kostenlos". Empty when nothing is filtered. */
export const filterLabels = (f: Filters, { slug, city }: { slug: string; city?: Region }): string[] => {
  const town = townIn(f, slug);
  const where: string = (town === null ? city?.name : city?.towns.find((x) => x._id === town)?.name) ?? t('filter.where');
  return [
    ...(f.kind === 'all' ? [] : [t(`filter.${f.kind}`)]),
    ...(f.category ? [t(`category.${f.category}`)] : []),
    ...(town === undefined ? [] : [where]),
    ...FLAGS.filter((x) => f.flags[x]).map((x) => t(`filter.${x}`)),
  ];
};
