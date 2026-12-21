import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import type { Id } from '@convex/_generated/dataModel';
import { CITY_TZ as TZ, EVENING_H, NIGHT_CUT_H, nightDay, nightOffset, wallClock, type FeedRange } from '@convex/lib/time';
import { metersApart, metersToRegion } from '@convex/lib/town';
import type { Region } from '@/hooks/use-city';
import { t } from '@/i18n';
import { CATEGORIES, EVENT_CATEGORIES, GROUP_KEYS, GROUPS, VENUE_KINDS, type Category, type Group } from '@/utils/categories';
import { formatDay } from '@/utils/format';
import { trackUse } from '@/utils/funnel';
import { queryClock } from '@/utils/clock';

// The day strip, shared by Entdecken and the map. Windows: convex/lib/time.ts ("week" stays valid there, the strip has no use for it).
export type Range = Exclude<FeedRange, 'week'>;
export const RANGES: Range[] = ['tonight', 'tomorrow', 'weekend', 'day2', 'day3', 'day4', 'day5', 'day6'];

// Every label is in the region's time, not the device's: `tz` is the region's (`useCity().city?.timezone`), and the
// launch region's until that has loaded. shortcut: weekday names and clock times still come from utils/format.ts,
// which formats in the launch region's zone; give it the zone too with the first region in another one.

/** Noon of the day a single-night range starts on; null for the weekend. */
export const dayOf = (range: Range, now: number, tz = TZ) => {
  const n = nightOffset(range);
  return n === null ? null : nightDay(n, now, tz);
};
/** Before 06:00 "tonight" is the rest of last night, so the names shift by one: Jetzt · Heute · Morgen (= day2). */
const lateNight = (now: number, tz = TZ) => wallClock(now, tz).h < NIGHT_CUT_H;
type Name = 'lateNight' | 'today' | 'tonight' | 'tomorrow' | 'weekend';
const LATE_NAMES: Partial<Record<Range, Name>> = { tonight: 'lateNight', tomorrow: 'tonight', day2: 'tomorrow', weekend: 'weekend' };
// The order shifts with the names, so the weekend never sits between Heute and Morgen.
const LATE_RANGES: Range[] = ['tonight', 'tomorrow', 'day2', 'weekend', 'day3', 'day4', 'day5', 'day6'];
/** The strip's order at `now`. */
export const rangesAt = (now: number, tz = TZ) => (lateNight(now, tz) ? LATE_RANGES : RANGES);
/** Today is "Heute" until the evening, then "Heute Abend". */
export const isEvening = (now: number, tz = TZ) => wallClock(now, tz).h >= EVENING_H;
/** The range's own name, or null when it is called by its weekday. */
const nameOf = (range: Range, now: number, tz = TZ): Name | null =>
  lateNight(now, tz) ? (LATE_NAMES[range] ?? null) : range.startsWith('day') ? null : range === 'tonight' && !isEvening(now, tz) ? 'today' : (range as Name);

/** The strip's entries: Heute · Morgen · Wochenende · Mi · Do … */
export const dayOptions = (now: number, tz = TZ) =>
  rangesAt(now, tz).map((range) => {
    const name = nameOf(range, now, tz);
    if (name) return { value: range, label: t(`feed.range.${name}`) };
    const day = dayOf(range, now, tz)!;
    return { value: range, label: formatDay(day), accessibilityLabel: formatDay(day, 'long') };
  });

/** "Heute Abend, Felix." / "Samstag." */
export function heroTitle(range: Range, now: number, name: string | undefined, tz = TZ) {
  const own = nameOf(range, now, tz);
  return t(`feed.${name ? 'heroNamed' : 'hero'}.${own ?? 'day'}`, { name, day: own ? undefined : formatDay(dayOf(range, now, tz)!, 'long') });
}

/** The timeline's group of an event: the time of day within one night, the day when the range spans several. */
export function timeGroup(range: Range, startsAt: number, tz = TZ) {
  if (range === 'weekend') return formatDay(nightDay(0, startsAt, tz), 'long');
  const h = wallClock(startsAt, tz).h;
  return t(`feed.group.${h < NIGHT_CUT_H ? 'late' : h < 18 ? 'day' : h < 21 ? 'evening' : 'night'}`);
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
export type Flag = 'deals' | 'indoor' | 'outdoor' | 'alcoholFree' | 'awareness' | 'student' | 'openNow' | 'solo' | 'following';
// Extras has two groups: facts about the place, and "Für dich" (docs/tech/SOCIAL.md).
export const FACT_FLAGS: Flag[] = ['openNow', 'deals', 'indoor', 'outdoor', 'alcoholFree', 'awareness', 'student'];
export const SOCIAL_FLAGS: Flag[] = ['solo', 'following'];
export const FLAGS: Flag[] = [...FACT_FLAGS, ...SOCIAL_FLAGS];
export const KINDS: KindFilter[] = ['all', 'events', 'places'];
/** One price step, a single pick: free or up to an amount (events), or a Place's price level (with "Places" picked). */
export type Price = 'free' | 'max10' | 'max20' | 'level1' | 'level2' | 'level3';
const EVENT_PRICES: Price[] = ['free', 'max10', 'max20'];
const PLACE_PRICES: Price[] = ['level1', 'level2', 'level3'];
/** The steps the "Preis" group offers for a kind, and the categories of its "Kategorie" group. */
export const pricesOf = (kind: KindFilter) => (kind === 'places' ? PLACE_PRICES : EVENT_PRICES);
export const categoriesOf = (kind: KindFilter) => (kind === 'places' ? VENUE_KINDS : kind === 'events' ? EVENT_CATEGORIES : CATEGORIES);
/** "Kostenlos", "bis 10 €", "€€" (every level is said here; a card leaves the usual one out). */
export const priceLabel = (price: Price) =>
  price === 'free' ? t('filter.free') : price.startsWith('max') ? t('filter.priceMax', { euro: Number(price.slice(3)) }) : '€'.repeat(Number(price.slice(5)));

/** A group's categories of a kind ("Bars & Kneipen" has none for events), and the groups a kind has at all. */
export const groupCategories = (group: Group, kind: KindFilter): Category[] => GROUPS[group].filter((c) => categoriesOf(kind).includes(c));
export const groupsOf = (kind: KindFilter) => GROUP_KEYS.filter((g) => groupCategories(g, kind).length > 0);
/**
 * What the feed is narrowed to. `groups`: the picked groups, none = all. `categories`: the picks inside them; a group
 * with none of its own counts whole. `flags` holds only the ones that are on, so equal filters are equal query arguments.
 */
export type Filters = { kind: KindFilter; groups: Group[]; categories: Category[]; price?: Price; flags: Partial<Record<Flag, true>>; town?: Place };
/** The categories asked for: of each picked group its own picks, else all of it. */
export const wantedCategories = ({ kind, groups, categories }: Pick<Filters, 'kind' | 'groups' | 'categories'>) =>
  groups.flatMap((g) => {
    const all = groupCategories(g, kind);
    const own = all.filter((c) => categories.includes(c));
    return own.length ? own : all;
  });
/** Where (its own button, `PlaceSheet`): one town of a region (null = its city), or every town within `km` of the viewer. */
export type Place = { slug: string; id: Id<'towns'> | null } | { slug: string; km: number };
/** The distance steps the place sheet offers. */
export const STEPS_KM = [10, 25];
const NO_FILTERS: Filters = { kind: 'all', groups: [], categories: [], flags: {} };
let filters = NO_FILTERS;
const getFilters = () => filters;
const setFilters = (next: Filters) => {
  trackUse('filter');
  filters = next;
  emit();
};
export const useFilters = () => useSyncExternalStore(subscribe, getFilters, getFilters);
/** Another kind keeps only the picks it has: its categories, and the price when its steps stay the same. */
export const setKind = (kind: KindFilter) =>
  setFilters({ ...filters, kind, groups: filters.groups.filter((g) => groupsOf(kind).includes(g)), categories: filters.categories.filter((c) => categoriesOf(kind).includes(c)), price: filters.price && pricesOf(kind).includes(filters.price) ? filters.price : undefined });
/** Several can be picked; picking one again takes it out, with its own picks. */
export const toggleGroup = (group: Group) =>
  setFilters(filters.groups.includes(group) ? { ...filters, groups: filters.groups.filter((g) => g !== group), categories: filters.categories.filter((c) => !(GROUPS[group] as readonly string[]).includes(c)) } : { ...filters, groups: [...filters.groups, group] });
/** Inside a picked group: several, picking one again takes it out. */
export const toggleCategory = (category: Category) =>
  setFilters({ ...filters, categories: filters.categories.includes(category) ? filters.categories.filter((c) => c !== category) : [...filters.categories, category] });
/** One at a time; picking the chosen step again clears it. */
export const togglePrice = (price: Price) => setFilters({ ...filters, price: filters.price === price ? undefined : price });
// Picking one clears the other.
const OPPOSITE: Partial<Record<Flag, Flag>> = { indoor: 'outdoor', outdoor: 'indoor' };
export function toggleFlag(flag: Flag) {
  const { [flag]: on, ...kept } = filters.flags;
  const rest: Filters['flags'] = kept;
  const other = OPPOSITE[flag];
  if (other) delete rest[other];
  setFilters({ ...filters, flags: on ? rest : { ...rest, [flag]: true } });
}
/** The filters as the feed queries take them. `priceLevel` is the places' alone (`feed.placePage`). */
export const filterArgs = (f: Filters) => filterArgsOf(f, wantedCategories(f));
const filterArgsOf = ({ price, flags }: Filters, categories: Category[]) => ({
  ...flags,
  categories: categories.length ? categories : undefined,
  free: price === 'free' ? true : undefined,
  priceMax: price?.startsWith('max') ? Number(price.slice(3)) * 100 : undefined,
  priceLevel: price?.startsWith('level') ? Number(price.slice(5)) : undefined,
});
/** A place is the region's: kept with its slug, so another region starts on all. Undefined = the whole region. */
export const setPlace = (town: Place | undefined) => setFilters({ ...filters, town });
/** This region's place filter, if any. */
export const placeIn = (f: Filters, slug: string) => (f.town?.slug === slug ? f.town : undefined);
/** The town filter for this region: undefined = the whole region (or a distance), null = the city itself, an id = that town. */
export const townIn = (f: Filters, slug: string) => {
  const place = placeIn(f, slug);
  return place && 'id' in place ? place.id : undefined;
};
/** The distance step for this region, if one is picked. */
export const kmIn = (f: Filters, slug: string) => {
  const place = placeIn(f, slug);
  return place && 'km' in place ? place.km : undefined;
};
/** The filter sheet's reset: the place has its own button, so it stays. */
export const resetFilters = () => setFilters({ ...NO_FILTERS, town: filters.town });
/** Everything, the place too (the feed's "nothing found"). */
export const resetAll = () => setFilters(NO_FILTERS);

/** Where distances are measured from: the viewer when they are in or near the region, else its city centre. */
export function originOf(region: Region, from: { lat: number; lng: number } | undefined) {
  // shortcut: town centres stand in for their area, so "bis 10 km" is by town hall; fine for small towns, a big city counts whole
  return from && metersToRegion(from, region) < NEAR_REGION_M ? from : region;
}
const NEAR_REGION_M = 30_000;
/** The towns (null = the city) within `km` of the origin. */
export const townsWithin = (region: Region, origin: { lat: number; lng: number }, km: number) =>
  [{ _id: null, lat: region.lat, lng: region.lng }, ...region.towns].filter((x) => metersApart(origin, x) <= km * 1000).map((x) => x._id);

/** Where the map goes for a place: the town or the distance's origin. None for the whole region: the camera flies in at street level, too close for all of it. */
export function placeCentre(place: Place | undefined, region: Region, from: { lat: number; lng: number } | undefined) {
  const at = !place ? undefined : 'km' in place ? originOf(region, from) : place.id === null ? region : region.towns.find((x) => x._id === place.id);
  return at && { lat: at.lat, lng: at.lng };
}

/** The place in words, for the button: "Flöha", "Chemnitz", "bis 10 km". Undefined = the whole region. */
export function placeLabel(f: Filters, { slug, city }: { slug: string; city?: Region }) {
  const place = placeIn(f, slug);
  if (!place) return undefined;
  if ('km' in place) return t('filter.within', { km: place.km });
  return (place.id === null ? city?.name : city?.towns.find((x) => x._id === place.id)?.name) ?? t('filter.where');
}

/** The filter page's picks in words, in its order: "Events", "Bar", "bis 10 €", "Drinnen"; the day bar's disc counts them. Empty when nothing is filtered. The place: `placeLabel`. */
export const filterLabels = (f: Filters): string[] => [
  ...(f.kind === 'all' ? [] : [t(`filter.${f.kind}`)]),
  ...f.groups.flatMap((g) => {
    const own = groupCategories(g, f.kind).filter((c) => f.categories.includes(c));
    return own.length ? own.map((c) => t(`category.${c}`)) : [t(`group.${g}`)];
  }),
  ...(f.price ? [priceLabel(f.price)] : []),
  ...FLAGS.filter((x) => f.flags[x]).map((x) => t(`filter.${x}`)),
];
