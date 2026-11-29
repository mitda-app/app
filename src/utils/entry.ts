// Small shared helpers for an event, a place or a round: where it opens, its first deal tier, the maps search for it.
import type { Href } from 'expo-router';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { DEFAULT_CITY, savedCity } from '@/hooks/use-city';
import { queryClock } from '@/utils/clock';
import { convex } from '@/utils/convex';
import { openInMaps } from '@/utils/share';

export const eventHref = (id: string) => ({ pathname: '/e/[id]', params: { id } }) as const;
export const placeHref = (id: string) => ({ pathname: '/p/[id]', params: { id } }) as const;
/** The round page (/r/<id>), where every push about a round lands too. */
export const roundHref = (id: string) => `/r/${id}` as Href;
/** The args of `rounds.get`: the hour as `now`, so `canSay` turns on with the night and every screen shares one subscription. */
export const roundArgs = (roundId: string) => ({ roundId, now: queryClock(Date.now(), HOUR) });

/** The launch region's name: where a place without a town is, until the regions have loaded. */
export const DEFAULT_CITY_NAME = 'Chemnitz';

/** A deal's smallest group tier: the one its sticker and its line name. */
export const firstTier = <T extends { minGroupSize: number }>(deal: { tiers: readonly T[] }): T | undefined =>
  [...deal.tiers].sort((x, y) => x.minGroupSize - y.minGroupSize)[0];

/** The maps search for a place: its name and its town, else the region's city. */
export const mapsQuery = (name: string, town: string | null | undefined, city: string | undefined) => `${name}, ${town ?? city ?? DEFAULT_CITY_NAME}`;

/** The region's name, read once when an action needs it (a long-press "Karten"), not subscribed by every card. */
async function cityName() {
  const slug = savedCity();
  const cities = await convex.query(api.cities.list, {}).catch(() => undefined);
  return (cities?.find((c) => c.slug === slug) ?? cities?.find((c) => c.slug === DEFAULT_CITY))?.name;
}

/** Opens a place in the maps app, searched by name and town (else the region's city); `at` keeps the pin exact. */
export async function openPlaceInMaps(name: string, town: string | null | undefined, at?: { lat: number; lng: number }) {
  return openInMaps(mapsQuery(name, town, town ? undefined : await cityName()), at);
}
