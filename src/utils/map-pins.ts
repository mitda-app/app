import type { api } from '@convex/_generated/api';
import type { FunctionReturnType } from 'convex/server';

type FeedItem = FunctionReturnType<typeof api.feed.list>[number];
export type Pin = { id: string; name: string; lat: number; lng: number; count: number; deal: boolean };

// shortcut: one city, hardcoded like the feed's citySlug; read cities.lat/lng once city #2 exists.
export const CITY_CENTER = { lat: 50.8322, lng: 12.9252 };

// OpenFreeMap: free vector tiles, no key (web + Android). shortcut: no SLA; self-host a Protomaps extract if it gets flaky.
export const MAP_STYLE = { light: 'https://tiles.openfreemap.org/styles/positron', dark: 'https://tiles.openfreemap.org/styles/dark' };

/** One pin per place, counting its events. Events without a place can't be placed on the map. */
export function pinsOf(items: Pick<FeedItem, 'place' | 'deal'>[]): Pin[] {
  const pins = new Map<string, Pin>();
  for (const { place, deal } of items) {
    if (!place) continue;
    const pin = pins.get(place._id) ?? { id: place._id, name: place.name, lat: place.lat, lng: place.lng, count: 0, deal: false };
    pin.count++;
    pin.deal ||= !!deal;
    pins.set(place._id, pin);
  }
  return [...pins.values()];
}
