// What the MapLibre maps (Android, web) share: the pins' layers and data, and where the camera fits them.
import type { CircleLayerSpecification, SymbolLayerSpecification } from 'maplibre-gl';
import { useState } from 'react';

import { categoryColor, mapBase, mapFont, mapPalette, mapPin, space, tabBarInset, touchTarget } from '@/constants/theme';
import { circleRing, pinBounds, type Pin } from '@/utils/map-pins';
import { buildMapStyle } from '@/utils/map-style';

type Scheme = keyof typeof mapPalette;

// OpenFreeMap tiles: free, no key. shortcut: no SLA; self-host a Protomaps extract if it gets flaky.
/** The base map in the Apple Maps look, per scheme (`src/utils/map-style.ts`). */
export const MAP_STYLE = { light: buildMapStyle(mapBase.light), dark: buildMapStyle(mapBase.dark) };

/**
 * The box the camera fits: a new one only when the set of places changes (another day or filter, the first pins),
 * never on a live update to a place already shown, so it doesn't pull the map from under the viewer.
 */
export function usePinBounds(pins: Pin[]) {
  const ids = pins
    .map((p) => p.id)
    .sort()
    .join();
  const [fit, setFit] = useState<{ ids: string; bounds?: ReturnType<typeof pinBounds> }>({ ids: '' });
  // Set during render (as in useStaggeredPins): the effect that moves the camera sees the new box at once.
  if (fit.ids !== ids) setFit({ ids, bounds: pinBounds(pins) });
  return fit.bounds;
}

/** Room around the fitted pins: under the pinned bar (`top`), over the credit and controls at the bottom, a label's half-width at the sides. */
export const fitPadding = (top: number) => ({ top: top + space.lg, bottom: tabBarInset + touchTarget + space.lg, left: space.xxxl, right: space.xxxl });

/** The pins as GeoJSON for `pinCircle` / `pinLabel*`, and the areas of big sites (a ring in their pin's colour) to lie under them. */
export function pinFeatures(pins: Pin[], focus: string | undefined, selected: string) {
  const tinted = pins.map((p) => ({ p, color: p.id === focus ? selected : categoryColor(p.categories).strong }));
  const data: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: tinted.map(({ p, color }) => ({
      type: 'Feature',
      id: p.id,
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: { id: p.id, name: p.name, deal: p.deal, focus: p.id === focus, color },
    })),
  };
  const areas: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: tinted.flatMap(({ p, color }) => (p.radiusM ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [circleRing(p, p.radiusM)] }, properties: { color } }] : [])),
  };
  return { data, areas };
}

/**
 * The event map's pins as MapLibre layers, one look on Android and web: a disc in the feature's `color` (its category,
 * or `selected` when `focus`), the place `name` under it. A deal is told by size and ring, not by plum.
 */
export const pinCircle = (scheme: Scheme): CircleLayerSpecification['paint'] => ({
  'circle-radius': ['case', ['get', 'focus'], mapPin.focusRadius, ['get', 'deal'], mapPin.dealRadius, mapPin.radius],
  'circle-color': ['get', 'color'],
  'circle-stroke-width': ['case', ['get', 'focus'], mapPin.focusStroke, ['get', 'deal'], mapPin.dealStroke, mapPin.stroke],
  'circle-stroke-color': mapPalette[scheme].pinStroke,
});

export const pinLabelLayout: SymbolLayerSpecification['layout'] = {
  'text-field': ['get', 'name'],
  'text-font': mapFont,
  'text-size': 12,
  'text-anchor': 'top',
  // Clear of the bigger deal and focus pins. Optional: a label that would collide is left out, its pin stays.
  'text-offset': ['case', ['get', 'focus'], ['literal', [0, 1.6]], ['get', 'deal'], ['literal', [0, 1.4]], ['literal', [0, 1]]],
  'text-optional': true,
};

export const pinLabelPaint = (scheme: Scheme): SymbolLayerSpecification['paint'] => ({
  'text-color': mapPalette[scheme].label,
  'text-halo-color': mapPalette[scheme].halo,
  'text-halo-width': 1.5,
});
