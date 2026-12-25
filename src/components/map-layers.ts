// What the MapLibre maps (Android, web) share: the pins' layers and data, and where the camera fits them.
import type { CircleLayerSpecification, ExpressionSpecification, FilterSpecification, SymbolLayerSpecification } from 'maplibre-gl';
import { useState } from 'react';

import { brandSurface, categoryColor, mapBase, mapCluster, mapFont, mapPalette, mapPin, mapQuiet, space, tabBarInset, touchTarget } from '@/constants/theme';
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
export function usePinBounds(all: Pin[]) {
  // The day's pins only: the quiet Places are everywhere, and fitting them would always show the whole region.
  const pins = all.filter((p) => !p.quiet);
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

/**
 * The pins as GeoJSON for `pinLayers`: the day's pins (`data`, source `pins`), the quiet Places (`quiet`, the clustered
 * source `quiet`), and the areas of big sites (a ring in their pin's colour) to lie under them.
 * The selected Place (`focus`) is never quiet or dimmed: one selected shape for both kinds of Place.
 */
export function pinFeatures(pins: Pin[], focus: string | undefined, selected: string) {
  const tinted = pins.map((p) => ({ p, on: p.id === focus, color: p.id === focus ? selected : categoryColor(p.categories).strong }));
  const points = (quiet: boolean): GeoJSON.FeatureCollection => ({
    type: 'FeatureCollection',
    features: tinted
      .filter(({ p, on }) => (!!p.quiet && !on) === quiet)
      .map(({ p, on, color }) => ({
        type: 'Feature',
        id: p.id,
        geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
        properties: { id: p.id, name: p.name, count: p.count, deal: p.deal, win: !!p.giveaway && !on, focus: on, color, quiet, closed: quiet && !!p.closed },
      })),
  });
  const areas: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    // A quiet Place keeps its dot: an area in the map's grey would read as a park.
    features: tinted.flatMap(({ p, on, color }) => (p.radiusM && (on || !p.quiet) ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [circleRing(p, p.radiusM)] }, properties: { color } }] : [])),
  };
  return { data: points(false), quiet: points(true), areas };
}

/**
 * The quiet Places' source clusters by itself (MapLibre): below `mapQuiet.zoom`, those closer than `mapCluster.reach`
 * become one feature with `point_count`. The day's pins have a source of their own without clustering: what is on
 * always keeps its named pin. `src/utils/map-pins.ts` `clusterPins` does the same for Apple Maps.
 */
export const quietSource = { cluster: true, clusterRadius: mapCluster.reach, clusterMaxZoom: mapQuiet.zoom - 1 } as const;

const single: FilterSpecification = ['!', ['has', 'point_count']];
const is = (key: 'closed' | 'focus' | 'deal' | 'win'): ExpressionSpecification => ['==', ['get', key], true];
const dimmed: ExpressionSpecification = ['case', is('closed'), mapQuiet.dim, 1];
// Not `mapFont` (bold): a quiet Place's name is set like the base map's own minor labels.
const quietFont = ['Noto Sans Regular'];

type PinLayer = { id: string; source: 'pins' | 'quiet'; filter?: FilterSpecification; minzoom?: number } & (
  | { type: 'circle'; paint: CircleLayerSpecification['paint'] }
  | { type: 'symbol'; layout: SymbolLayerSpecification['layout']; paint: SymbolLayerSpecification['paint'] }
);

/** The picture of a pin with an open giveaway, added to the map under this name (assets/images/map/win.png, redrawn when flamingo or ink change). */
export const WIN_IMAGE = 'win';
/** Pixels per point of that file. */
const WIN_SCALE = 3;

/** The layers of `pinLayers` a tap on opens a Place, and the one a tap on zooms in. */
export const PIN_LAYERS = ['quiet', 'quiet-label', 'pins', 'pins-win', 'pins-label'];
export const CLUSTER_LAYER = 'clusters';

/**
 * The event map's pins as MapLibre layers, one look on Android and web, in drawing order: the quiet Places and their
 * clusters (source `quiet`, `quietSource`) under the day's pins (source `pins`). A Place with something on: a disc in the feature's `color` (its category, or `selected` when `focus`)
 * with its `name` under it; a deal is told by size and ring, not by plum; an open giveaway (`win`) is the flamingo disc with the ticket. A quiet Place, from `mapQuiet.zoom`: a small
 * dot and name in the base map's label grey with a neutral ring, dimmed while closed. A cluster: a raised neutral disc
 * with the number of Places in the label colour (ink and flamingo stay the selected pin's).
 */
export const pinLayers = (scheme: Scheme): PinLayer[] => [
  {
    id: 'quiet',
    source: 'quiet',
    type: 'circle',
    filter: single,
    minzoom: mapQuiet.zoom,
    paint: {
      'circle-radius': mapQuiet.radius,
      'circle-color': mapBase[scheme].minorLabel,
      'circle-opacity': dimmed,
      'circle-stroke-width': mapQuiet.stroke,
      'circle-stroke-color': mapPalette[scheme].raised,
      'circle-stroke-opacity': dimmed,
    },
  },
  {
    id: 'quiet-label',
    source: 'quiet',
    type: 'symbol',
    filter: single,
    minzoom: mapQuiet.zoom,
    // Optional: a name that would collide is left out, its dot stays.
    layout: { 'text-field': ['get', 'name'], 'text-font': quietFont, 'text-size': mapQuiet.text, 'text-anchor': 'top', 'text-offset': [0, 0.8], 'text-optional': true },
    paint: { 'text-color': mapBase[scheme].minorLabel, 'text-halo-color': mapBase[scheme].halo, 'text-halo-width': 1.5, 'text-opacity': dimmed },
  },
  {
    // A circle layer has no shadow: a blurred disc under the cluster lifts it off the map.
    id: 'clusters-shadow',
    source: 'quiet',
    type: 'circle',
    filter: ['has', 'point_count'],
    paint: { 'circle-radius': mapCluster.radius + mapCluster.shadowGrow, 'circle-color': mapCluster.shadowColor, 'circle-opacity': mapCluster.shadow, 'circle-blur': 0.6, 'circle-translate': [0, 1] },
  },
  {
    id: CLUSTER_LAYER,
    source: 'quiet',
    type: 'circle',
    filter: ['has', 'point_count'],
    paint: { 'circle-radius': mapCluster.radius, 'circle-color': mapPalette[scheme].raised, 'circle-stroke-width': mapCluster.stroke, 'circle-stroke-color': mapPalette[scheme].raisedLine },
  },
  {
    id: 'clusters-count',
    source: 'quiet',
    type: 'symbol',
    filter: ['has', 'point_count'],
    layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': mapFont, 'text-size': mapCluster.text, 'text-allow-overlap': true, 'text-ignore-placement': true },
    paint: { 'text-color': mapPalette[scheme].onRaised },
  },
  {
    id: 'pins',
    source: 'pins',
    type: 'circle',
    paint: {
      'circle-radius': ['case', is('focus'), mapPin.focusRadius, is('win'), mapPin.winRadius, is('deal'), mapPin.dealRadius, mapPin.radius],
      'circle-color': ['case', is('win'), brandSurface.flamingo, ['get', 'color']],
      'circle-stroke-width': ['case', is('focus'), mapPin.focusStroke, is('win'), mapPin.winStroke, is('deal'), mapPin.dealStroke, mapPin.stroke],
      'circle-stroke-color': ['case', is('win'), brandSurface.ink, mapPalette[scheme].pinStroke],
    },
  },
  {
    // An open giveaway: the ticket on its flamingo disc, always drawn.
    id: 'pins-win',
    source: 'pins',
    type: 'symbol',
    filter: is('win'),
    layout: { 'icon-image': WIN_IMAGE, 'icon-size': 1 / WIN_SCALE, 'icon-allow-overlap': true, 'icon-ignore-placement': true },
    paint: {},
  },
  {
    id: 'pins-label',
    source: 'pins',
    type: 'symbol',
    layout: {
      'text-field': ['get', 'name'],
      'text-font': mapFont,
      'text-size': 12,
      'text-anchor': 'top',
      // Clear of the bigger deal and focus pins. Optional: a label that would collide is left out, its pin stays.
      'text-offset': ['case', is('focus'), ['literal', [0, 1.6]], is('win'), ['literal', [0, 1.8]], is('deal'), ['literal', [0, 1.4]], ['literal', [0, 1]]],
      'text-optional': true,
    },
    paint: { 'text-color': mapPalette[scheme].label, 'text-halo-color': mapPalette[scheme].halo, 'text-halo-width': 1.5 },
  },
];
