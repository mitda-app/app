import { useQuery } from 'convex/react';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { api } from '@convex/_generated/api';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNear } from '@/hooks/use-near';
import { deviceValue } from '@/utils/device-value';

import { filterArgs, scopeOf, useFilters, useWhen } from './filters';

/** Most cards a rail shows: it is a plain row, not a virtualized list. With "Orte" picked the places become rows and all show. */
export const RAIL_MAX = 12;
/** How many places one step of the list loads: the rails and a quiet day's rows need the first, "Alle Places" asks for more as it is scrolled. */
export const PLACE_PAGE = 30;
/** How long the filters rest before a covered screen follows them (ms): about the time the filter page's chips take to settle. */
const REST = 400;

// How far "Alle Places" is loaded, for one set of filters (`key`): another filter or day starts at the first page again.
// One store, so the feed, the map and the filter sheet keep sharing one subscription.
const loaded = deviceValue({ key: '', pages: 1 });

/**
 * What Entdecken lists for the chosen day and filters. The feed and the filter sheet both use it (Convex shares the
 * subscription), so the sheet's "23 Sachen zeigen" is exactly what the feed then shows.
 * `places` are the best ones as far as loaded, `morePlaces` loads the next page while there is one (the list's end calls it).
 * `args` and `key`: the events' filters as query arguments and what they are kept under, for the "Bald" rail (`feed.soon`).
 * `covered`: this screen lies under the filter page (or is a tab in the back). It follows the filters only once they
 * have rested for `REST`, so a whole page of rows is not rebuilt in the frames in which the filter page's chips move.
 */
export function useFeed(covered = false) {
  const { range, now } = useWhen();
  const live = useFilters();
  const [rested, setRested] = useState(live);
  useEffect(() => {
    const id = setTimeout(() => setRested(live), REST);
    return () => clearTimeout(id);
  }, [live]);
  const filters = covered ? rested : live;
  const { kind } = filters;
  const { slug, city } = useCity();
  const { from } = useNear();
  // The price level is a Place's: only their query takes it.
  const { priceLevel, ...picked } = filterArgs(filters);
  const args = { ...scopeOf(filters, slug, city, from), ...picked };
  // `long`: exhibitions as rows of the days they are open (convex/feed.ts); `everyDay` and `inRail` (event-card.tsx) keep them out of the rails.
  // A pull or coming back to the app only moves the clock: keep showing the last answer until the new one is there.
  const key = JSON.stringify([range, kind, args, priceLevel]);
  const events = useKept(useQuery(api.feed.list, kind === 'places' ? 'skip' : { ...args, range, now, long: true }), key);
  const more = useSyncExternalStore(loaded.subscribe, loaded.get, loaded.get);
  const limit = (more.key === key ? more.pages : 1) * PLACE_PAGE;
  // The longer answer replaces the shorter one when it is there (`useKept`), so the list grows without a blink.
  const page = useKept(useQuery(api.feed.placePage, kind === 'events' ? 'skip' : { ...args, priceLevel, range, now, limit }), key);
  const loading = (kind !== 'places' && events === undefined) || (kind !== 'events' && page === undefined);
  // A night with nothing on: tomorrow's events, so the page still has somewhere to go.
  const quiet = range === 'tonight' && events?.length === 0;
  const next = useKept(useQuery(api.feed.list, quiet ? { ...args, range: 'tomorrow', now, long: true } : 'skip'), key);
  // A day with nothing on: when the next thing is (`feed.nextDay`).
  const nextUp = useKept(useQuery(api.feed.nextDay, events?.length === 0 && !args.deals ? { ...args, range, now } : 'skip'), key);
  const places = page?.rows;
  const morePlaces =
    page && page.rows.length < page.total && page.rows.length >= limit
      ? () => loaded.set({ key, pages: limit / PLACE_PAGE + 1 })
      : undefined;
  return { range, now, filters, args, key, events, places, morePlaces, next: quiet ? next : undefined, nextUp: events?.length === 0 ? nextUp : undefined, loading, count: loading ? undefined : (events?.length ?? 0) + (page?.total ?? 0) };
}
