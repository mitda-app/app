import { useQuery } from 'convex/react';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { api } from '@convex/_generated/api';
import { nearestRegion } from '@convex/lib/town';
import { store } from '@/utils/guest';
import { FALLBACK_CENTER } from '@/utils/map-pins';
import type { LatLng } from '@/utils/near';

import { useNear } from './use-near';

// The viewer's region (docs/tech/DATA_MODEL.md "Regions"): what the feed, search, map and admin screens show.
// Chosen in Account (only offered with 2+ regions); before that the one nearest to where they are or live, once known,
// and remembered so it never flips under them; before that Chemnitz. Stored on this device only.
export const DEFAULT_CITY = 'chemnitz';
const KEY = 'mitda.city';

let slug = store.get(KEY) || '';
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Switch region (Account), or remember the automatic pick. */
export function setCity(next: string) {
  if (next === slug) return;
  slug = next;
  store.set(KEY, next);
  listeners.forEach((l) => l());
}

export type Region = NonNullable<ReturnType<typeof useCities>>[number];

/** Every region with its towns; undefined while loading. */
export const useCities = () => useQuery(api.cities.list, {});

/**
 * `slug` is there at once (never waits on the network, so Chemnitz renders as before); `city` (name, centre, towns) once
 * loaded. `cities` = all regions, for the switch.
 */
export function useCity() {
  const saved = useSyncExternalStore(
    subscribe,
    () => slug,
    () => '',
  );
  const cities = useCities();
  const { from } = useNear();
  // First time a position or home stop is known with more than one region: take the nearest and keep it.
  useEffect(() => {
    if (saved || !from || !cities || cities.length < 2) return;
    const near = nearestRegion(from, cities);
    if (near) setCity(near.slug);
  }, [saved, from, cities]);
  const current = saved && (!cities || cities.some((c) => c.slug === saved)) ? saved : DEFAULT_CITY;
  return { slug: current, city: cities?.find((c) => c.slug === current), cities };
}

/** The current region's centre as the map mounts, then fixed: the camera and the pins' order never jump when it loads. */
export function useMapCentre(): LatLng {
  const { city } = useCity();
  const [at] = useState(() => (city ? { lat: city.lat, lng: city.lng } : FALLBACK_CENTER));
  return at;
}
