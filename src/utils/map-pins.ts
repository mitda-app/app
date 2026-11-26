import type { api } from '@convex/_generated/api';
import type { FunctionReturnType } from 'convex/server';
import { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { stagger } from '@/constants/theme';

type FeedItem = FunctionReturnType<typeof api.feed.list>[number];
export type Pin = { id: string; name: string; lat: number; lng: number; count: number; deal: boolean };

// shortcut: one city, hardcoded like the feed's citySlug; read cities.lat/lng once city #2 exists.
export const CITY_CENTER = { lat: 50.8322, lng: 12.9252 };

// OpenFreeMap: free vector tiles, no key (web + Android). shortcut: no SLA; self-host a Protomaps extract if it gets flaky.
export const MAP_STYLE = { light: 'https://tiles.openfreemap.org/styles/positron', dark: 'https://tiles.openfreemap.org/styles/dark' };

const fromCentre = (p: Pin) => Math.hypot((p.lng - CITY_CENTER.lng) * Math.cos((CITY_CENTER.lat * Math.PI) / 180), p.lat - CITY_CENTER.lat);
/** Nearest to the city centre first: the order pins pop in. */
export const centreOut = (pins: Pin[]) => [...pins].sort((a, b) => fromCentre(a) - fromCentre(b));

/**
 * The pins to draw right now (native maps): they pop in from the centre outwards, a few more every `stagger.gap`.
 * Starts over when the set of places changes or `play` turns true again (the tab is opened); a live update to a
 * place already shown doesn't replay it. Reduce Motion: all at once.
 */
export function useStaggeredPins(pins: Pin[], play = true): Pin[] {
  const reduce = useReducedMotion();
  const ordered = useMemo(() => centreOut(pins), [pins]);
  const ids = useMemo(() => ordered.map((p) => p.id).join(), [ordered]);
  const [run, setRun] = useState({ ids, play, shown: 0 });
  const current = run.ids === ids && run.play === play;
  // Reset during render, so the old pins never show for a frame under the new filter.
  if (!current) setRun({ ids, play, shown: 0 });
  const shown = current ? run.shown : 0;
  const total = ordered.length;
  useEffect(() => {
    if (!play || reduce || shown >= total) return;
    const id = setTimeout(() => setRun((r) => ({ ...r, shown: r.shown + Math.ceil(total / stagger.pinSteps) })), stagger.gap);
    return () => clearTimeout(id);
  }, [play, reduce, shown, total, ids]);
  if (!play) return [];
  return reduce ? ordered : ordered.slice(0, shown);
}

/** One pin per place, counting its events. Events without a place can't be placed on the map. */
export function pinsOf(items: { place: FeedItem['place']; deal: unknown }[]): Pin[] {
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
