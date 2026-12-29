import { useEffect, useEffectEvent, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import type { Id } from '@convex/_generated/dataModel';
import { CITY_TZ as TZ, EVENING_H, MIN, NIGHT_CUT_H, nightDay, nightOffset, sameDay, wallClock, type FeedRange } from '@convex/lib/time';
import { metersToRegion } from '@convex/lib/town';
import type { Region } from '@/hooks/use-city';
import { t } from '@/i18n';
import { CATEGORIES, EVENT_CATEGORIES, GROUP_KEYS, GROUPS, VENUE_KINDS, type Category, type Group } from '@/utils/categories';
import { deviceValue } from '@/utils/device-value';
import { formatDay } from '@/utils/format';
import { metersBetween } from '@/utils/near';
import { trackUse } from '@/utils/funnel';
import { queryClock } from '@/utils/clock';

import { onceStill } from './once-still';

// The day strip, shared by Entdecken and the map. Windows: convex/lib/time.ts ("week" stays valid there, the strip has no use for it).
type Range = Exclude<FeedRange, 'week'>;
const RANGES: Range[] = ['tonight', 'tomorrow', 'weekend', 'day2', 'day3', 'day4', 'day5', 'day6'];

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

// One day for the whole app, so Entdecken and the map always show the same one.
// `now` is fixed per pick so the subscriptions aren't recreated every render.
const when = deviceValue<{ range: Range; now: number }>({ range: 'tonight', now: queryClock() });
// Back in the app after a while (the next day, even): the clock moves on. In front all along, too (`useMovingClock`).
const STALE = 10 * MIN;
AppState.addEventListener('change', (state) => {
  if (state === 'active' && Date.now() - when.get().now > STALE) catchUp();
});
/** Returns the new `now`. */
export function pickRange(range: Range) {
  const now = queryClock();
  when.set({ range, now });
  return now;
}
/** The clock moves on and the picked date stays ("Samstag" is still Saturday tomorrow); a day that is over becomes tonight. Returns the new `now`. */
export const catchUp = () => {
  const { range, now } = when.get();
  return pickRange(sameDay(range, now, queryClock(), TZ));
};
export const useWhen = () => useSyncExternalStore(when.subscribe, when.get, when.get);
/**
 * A feed left open in front (a desktop window has no pull, and never comes back to the app) moves the clock every
 * `STALE` too, so its evening does not stand still. `at`: how far the list is scrolled (`onceStill`). In the background
 * nothing runs: coming back does it.
 */
export function useMovingClock(front: boolean, at: () => number) {
  const { now } = useWhen();
  const place = useEffectEvent(at);
  useEffect(() => {
    if (!front) return;
    return onceStill(Math.max(0, now + STALE - Date.now()), () => place(), () => {
      if (AppState.currentState === 'active') catchUp();
    });
  }, [front, now]);
}

type KindFilter = 'all' | 'events' | 'places';
export type Flag = 'deals' | 'indoor' | 'outdoor' | 'alcoholFree' | 'awareness' | 'student' | 'openNow' | 'solo' | 'following';
// Extras has two groups: facts about the place, and "Für dich" (docs/tech/SOCIAL.md).
export const FACT_FLAGS: Flag[] = ['openNow', 'deals', 'indoor', 'outdoor', 'alcoholFree', 'awareness', 'student'];
export const SOCIAL_FLAGS: Flag[] = ['solo', 'following'];
export const FLAGS: Flag[] = [...FACT_FLAGS, ...SOCIAL_FLAGS];
export const KINDS: KindFilter[] = ['all', 'events', 'places'];
/** One price step, a single pick: free or up to an amount (events), or a Place's price level (with "Places" picked). */
type Price = 'free' | 'max10' | 'max20' | 'level1' | 'level2' | 'level3';
const EVENT_PRICES: Price[] = ['free', 'max10', 'max20'];
const PLACE_PRICES: Price[] = ['level1', 'level2', 'level3'];
/** The steps the "Preis" group offers for a kind, and the categories of its "Kategorie" group. */
export const pricesOf = (kind: KindFilter) => (kind === 'places' ? PLACE_PRICES : EVENT_PRICES);
const categoriesOf = (kind: KindFilter) => (kind === 'places' ? VENUE_KINDS : kind === 'events' ? EVENT_CATEGORIES : CATEGORIES);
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
type Filters = { kind: KindFilter; groups: Group[]; categories: Category[]; price?: Price; flags: Partial<Record<Flag, true>>; town?: Where };
/** The categories asked for: of each picked group its own picks, else all of it. */
const wantedCategories = ({ kind, groups, categories }: Pick<Filters, 'kind' | 'groups' | 'categories'>) =>
  groups.flatMap((g) => {
    const all = groupCategories(g, kind);
    const own = all.filter((c) => categories.includes(c));
    return own.length ? own : all;
  });
/** Where (its own button, `WhereSheet`): one town of a region (null = its city), or every town within `km` of the viewer. */
export type Where = { slug: string; id: Id<'towns'> | null } | { slug: string; km: number };
/** The distance steps the sheet offers. */
export const STEPS_KM = [10, 25];
const NO_FILTERS: Filters = { kind: 'all', groups: [], categories: [], flags: {} };
// One store too, so the filter sheet (its own route) can change what the feed shows.
const picked = deviceValue(NO_FILTERS);
const setFilters = (change: (f: Filters) => Filters) => {
  trackUse('filter');
  picked.set(change(picked.get()));
};
export const useFilters = () => useSyncExternalStore(picked.subscribe, picked.get, picked.get);
/** Another kind keeps only the picks it has: its categories, and the price when its steps stay the same. */
export const setKind = (kind: KindFilter) =>
  setFilters((f) => ({ ...f, kind, groups: f.groups.filter((g) => groupsOf(kind).includes(g)), categories: f.categories.filter((c) => categoriesOf(kind).includes(c)), price: f.price && pricesOf(kind).includes(f.price) ? f.price : undefined }));
/** Several can be picked; picking one again takes it out, with its own picks. */
export const toggleGroup = (group: Group) =>
  setFilters((f) => (f.groups.includes(group) ? { ...f, groups: f.groups.filter((g) => g !== group), categories: f.categories.filter((c) => !(GROUPS[group] as readonly string[]).includes(c)) } : { ...f, groups: [...f.groups, group] }));
/** Inside a picked group: several, picking one again takes it out. */
export const toggleCategory = (category: Category) =>
  setFilters((f) => ({ ...f, categories: f.categories.includes(category) ? f.categories.filter((c) => c !== category) : [...f.categories, category] }));
/** One at a time; picking the chosen step again clears it. */
export const togglePrice = (price: Price) => setFilters((f) => ({ ...f, price: f.price === price ? undefined : price }));
// Picking one clears the other.
const OPPOSITE: Partial<Record<Flag, Flag>> = { indoor: 'outdoor', outdoor: 'indoor' };
export const toggleFlag = (flag: Flag) =>
  setFilters((f) => {
    const { [flag]: on, ...kept } = f.flags;
    const rest: Filters['flags'] = kept;
    const other = OPPOSITE[flag];
    if (other) delete rest[other];
    return { ...f, flags: on ? rest : { ...rest, [flag]: true } };
  });
/** The filters as the feed queries take them. `priceLevel` is the places' alone (`feed.placePage`). */
export function filterArgs(f: Filters) {
  const { price, flags } = f;
  const categories = wantedCategories(f);
  return {
    ...flags,
    categories: categories.length ? categories : undefined,
    free: price === 'free' ? true : undefined,
    priceMax: price?.startsWith('max') ? Number(price.slice(3)) * 100 : undefined,
    priceLevel: price?.startsWith('level') ? Number(price.slice(5)) : undefined,
  };
}
/** Where is the region's: kept with its slug, so another region starts on all. Undefined = the whole region. */
export const setWhere = (town: Where | undefined) => setFilters((f) => ({ ...f, town }));
/** This region's "where", if one is picked. */
export const whereIn = (f: Filters, slug: string) => (f.town?.slug === slug ? f.town : undefined);
/** The filter sheet's reset: where has its own button, so it stays. */
export const resetFilters = () => setFilters((f) => ({ ...NO_FILTERS, town: f.town }));
/** Everything, where too (the feed's "nothing found"). */
export const resetAll = () => setFilters(() => NO_FILTERS);

/** Where distances are measured from: the viewer when they are in or near the region, else its city centre. */
export function originOf(region: Region, from: { lat: number; lng: number } | undefined) {
  // shortcut: town centres stand in for their area, so "bis 10 km" is by town hall; fine for small towns, a big city counts whole
  return from && metersToRegion(from, region) < NEAR_REGION_M ? from : region;
}
const NEAR_REGION_M = 30_000;
/** The towns (null = the city) within `km` of the origin. */
const townsWithin = (region: Region, origin: { lat: number; lng: number }, km: number) =>
  [{ _id: null, lat: region.lat, lng: region.lng }, ...region.towns].filter((x) => metersBetween(origin, x) <= km * 1000).map((x) => x._id);
/**
 * What the feed, the search and the map send for "where", so their queries share one answer. `town`: undefined = the
 * whole region (or a distance), null = the city itself, an id = that town. `towns`: those within the distance step.
 */
export function scopeOf(f: Filters, slug: string, city: Region | undefined, from: { lat: number; lng: number } | undefined) {
  const where = whereIn(f, slug);
  return {
    citySlug: slug,
    town: where && 'id' in where ? where.id : undefined,
    towns: where && 'km' in where && city ? townsWithin(city, originOf(city, from), where.km) : undefined,
  };
}

/** The point the map flies to: the town or the distance's origin. None for the whole region: the camera flies in at street level, too close for all of it. */
export function whereCentre(where: Where | undefined, region: Region, from: { lat: number; lng: number } | undefined) {
  const at = !where ? undefined : 'km' in where ? originOf(region, from) : where.id === null ? region : region.towns.find((x) => x._id === where.id);
  return at && { lat: at.lat, lng: at.lng };
}

/** Where in words, for the button: "Flöha", "Chemnitz", "bis 10 km". Undefined = the whole region. */
export function whereLabel(f: Filters, { slug, city }: { slug: string; city?: Region }) {
  const where = whereIn(f, slug);
  if (!where) return undefined;
  if ('km' in where) return t('filter.within', { km: where.km });
  return (where.id === null ? city?.name : city?.towns.find((x) => x._id === where.id)?.name) ?? t('filter.where');
}

/** The filter page's picks in words, in its order: "Events", "Bar", "bis 10 €", "Drinnen"; the day bar's disc counts them. Empty when nothing is filtered. Where: `whereLabel`. */
export const filterLabels = (f: Filters): string[] => [
  ...(f.kind === 'all' ? [] : [t(`filter.${f.kind}`)]),
  ...f.groups.flatMap((g) => {
    const own = groupCategories(g, f.kind).filter((c) => f.categories.includes(c));
    return own.length ? own.map((c) => t(`category.${c}`)) : [t(`group.${g}`)];
  }),
  ...(f.price ? [priceLabel(f.price)] : []),
  ...FLAGS.filter((x) => f.flags[x]).map((x) => t(`filter.${x}`)),
];
