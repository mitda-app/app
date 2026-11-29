import { useQuery } from 'convex/react';

import { api } from '@convex/_generated/api';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNear } from '@/hooks/use-near';

import { kmIn, originOf, townIn, townsWithin, useFilters, useWhen } from './filters';

/** Most cards a rail shows: it is a plain row, not a virtualized list. With "Orte" picked the places become rows and all show. */
export const RAIL_MAX = 12;

/**
 * What Entdecken lists for the chosen day and filters. The feed and the filter sheet both use it (Convex shares the
 * subscription), so the sheet's "23 Sachen zeigen" is exactly what the feed then shows.
 */
export function useFeed() {
  const { range, now } = useWhen();
  const filters = useFilters();
  const { kind } = filters;
  const { slug, city } = useCity();
  const { from } = useNear();
  const km = kmIn(filters, slug);
  const towns = km !== undefined && city ? townsWithin(city, originOf(city, from), km) : undefined;
  const args = { citySlug: slug, category: filters.category, town: townIn(filters, slug), towns, ...filters.flags };
  // A pull or coming back to the app only moves the clock: keep showing the last answer until the new one is there.
  const key = JSON.stringify([range, kind, args]);
  const events = useKept(useQuery(api.feed.list, kind === 'places' ? 'skip' : { ...args, range, now }), key);
  const all = useKept(useQuery(api.feed.places, kind === 'events' ? 'skip' : { ...args, now }), key);
  const loading = (kind !== 'places' && events === undefined) || (kind !== 'events' && all === undefined);
  // A night with nothing on: tomorrow's events, so the page still has somewhere to go.
  const quiet = range === 'tonight' && events?.length === 0;
  const next = useKept(useQuery(api.feed.list, quiet ? { ...args, range: 'tomorrow', now } : 'skip'), key);
  const places = all;
  return { range, now, filters, events, places, next: quiet ? next : undefined, loading, count: loading ? undefined : (events?.length ?? 0) + (places?.length ?? 0) };
}
