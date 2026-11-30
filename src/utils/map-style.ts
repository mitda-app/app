// The MapLibre base map (Android, web) in the Apple Maps look, drawn from OpenFreeMap's OpenMapTiles vector tiles.
// Its colours are `mapBase` (theme.ts); the shapes (road widths by zoom, label sizes) live here, the map's own spec.
// No POI icons: the event pins are the places on this map. Plain types only, so node --test can load it.
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from '@maplibre/maplibre-gl-style-spec';

type Palette = Record<
  | 'ground' | 'built' | 'commercial' | 'industrial' | 'hospital' | 'school' | 'park' | 'wood' | 'sand' | 'water' | 'building' | 'buildingLine'
  | 'road' | 'roadLine' | 'primary' | 'primaryLine' | 'motorway' | 'motorwayLine' | 'path' | 'rail' | 'runway'
  | 'label' | 'minorLabel' | 'roadLabel' | 'waterLabel' | 'halo',
  string
>;

const REGULAR = ['Noto Sans Regular'];
const BOLD = ['Noto Sans Bold'];
const ITALIC = ['Noto Sans Italic'];
const src = { source: 'openmaptiles' } as const;
const cls = ['get', 'class'] as ExpressionSpecification;

/** Street width (px) per class at zoom 6, 10, 13, 16, 19: thin lines in the city view, real streets close up. */
const ZOOMS = [6, 10, 13, 16, 19];
const WIDTH: Record<string, number[]> = {
  motorway: [0.8, 2, 4, 11, 30],
  trunk: [0.6, 1.6, 3.5, 10, 28],
  primary: [0, 1.2, 3, 9, 26],
  secondary: [0, 0.8, 2.4, 8, 22],
  tertiary: [0, 0.5, 2, 7, 20],
  minor: [0, 0, 1, 5, 16],
  service: [0, 0, 0.5, 2.5, 9],
};
const CASING = [0, 0.5, 1, 1.5, 2];
const ROADS = Object.keys(WIDTH);

const width = (extra: number[]): ExpressionSpecification => [
  'interpolate', ['exponential', 1.5], ['zoom'],
  ...ZOOMS.flatMap((z, i) => [z, ['match', cls, ...ROADS.flatMap((c) => [c, WIDTH[c][i] + extra[i]]), 0] as ExpressionSpecification]),
] as ExpressionSpecification;
/** Motorways yellow-orange, trunk and primary pale yellow, the rest white: Apple's road hierarchy. */
const byRank = (motorway: string, primary: string, road: string): ExpressionSpecification => ['match', cls, 'motorway', motorway, ['trunk', 'primary'], primary, road];
/** Bigger roads drawn over smaller ones where they meet. */
const sortKey = ['match', cls, ...ROADS.flatMap((c, i) => [c, ROADS.length - i]), 0] as ExpressionSpecification;

function roads(c: Palette, brunnel: 'tunnel' | 'ground' | 'bridge'): LayerSpecification[] {
  const filter: ExpressionSpecification = [
    'all',
    ['match', cls, ROADS, true, false],
    brunnel === 'ground' ? ['!', ['match', ['get', 'brunnel'], ['tunnel', 'bridge'], true, false]] : ['==', ['get', 'brunnel'], brunnel],
  ];
  const opacity = brunnel === 'tunnel' ? 0.5 : 1;
  const line = { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': sortKey } as const;
  return [
    { id: `road-${brunnel}-casing`, type: 'line', ...src, 'source-layer': 'transportation', minzoom: 12, filter, layout: line, paint: { 'line-color': byRank(c.motorwayLine, c.primaryLine, c.roadLine), 'line-width': width(CASING), 'line-opacity': opacity } },
    { id: `road-${brunnel}`, type: 'line', ...src, 'source-layer': 'transportation', filter, layout: line, paint: { 'line-color': byRank(c.motorway, c.primary, c.road), 'line-width': width([0, 0, 0, 0, 0]), 'line-opacity': opacity } },
  ];
}

const fill = (id: string, layer: string, classes: string[], color: string, minzoom = 0): LayerSpecification => ({
  id, type: 'fill', ...src, 'source-layer': layer, minzoom, filter: ['match', cls, classes, true, false], paint: { 'fill-color': color },
});
const text = (c: Palette, color: string) => ({ 'text-color': color, 'text-halo-color': c.halo, 'text-halo-width': 1.2 });

export function buildMapStyle(c: Palette): StyleSpecification {
  return {
    version: 8,
    sources: { openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': c.ground } },
      fill('built', 'landuse', ['residential', 'suburb', 'neighbourhood', 'quarter'], c.built),
      fill('commercial', 'landuse', ['commercial', 'retail'], c.commercial),
      fill('industrial', 'landuse', ['industrial', 'railway', 'garages'], c.industrial),
      fill('hospital', 'landuse', ['hospital'], c.hospital),
      fill('school', 'landuse', ['school', 'university', 'college', 'kindergarten'], c.school),
      fill('green', 'landuse', ['cemetery', 'stadium', 'pitch', 'playground'], c.park),
      fill('wood', 'landcover', ['wood', 'forest'], c.wood),
      fill('grass', 'landcover', ['grass', 'farmland', 'wetland'], c.park),
      fill('sand', 'landcover', ['sand', 'beach'], c.sand),
      { id: 'park', type: 'fill', ...src, 'source-layer': 'park', paint: { 'fill-color': c.park } },
      { id: 'water', type: 'fill', ...src, 'source-layer': 'water', filter: ['!=', ['get', 'brunnel'], 'tunnel'], paint: { 'fill-color': c.water } },
      {
        id: 'waterway', type: 'line', ...src, 'source-layer': 'waterway', filter: ['!=', ['get', 'brunnel'], 'tunnel'],
        layout: { 'line-cap': 'round' },
        paint: { 'line-color': c.water, 'line-width': ['interpolate', ['exponential', 1.4], ['zoom'], 10, ['match', cls, 'river', 1.5, 0.5], 18, ['match', cls, 'river', 14, 4]] },
      },
      { id: 'runway', type: 'line', ...src, 'source-layer': 'aeroway', minzoom: 11, filter: ['match', cls, ['runway', 'taxiway'], true, false], paint: { 'line-color': c.runway, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 11, 2, 17, 40] } },
      {
        id: 'building', type: 'fill', ...src, 'source-layer': 'building', minzoom: 14,
        paint: { 'fill-color': c.building, 'fill-outline-color': c.buildingLine, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, 1] },
      },
      ...roads(c, 'tunnel'),
      {
        id: 'path', type: 'line', ...src, 'source-layer': 'transportation', minzoom: 14, filter: ['match', cls, ['path', 'track'], true, false],
        paint: { 'line-color': c.path, 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.75, 18, 2], 'line-dasharray': [2, 1.5] },
      },
      ...roads(c, 'ground'),
      {
        id: 'rail', type: 'line', ...src, 'source-layer': 'transportation', minzoom: 11, filter: ['all', ['match', cls, ['rail', 'transit'], true, false], ['!=', ['get', 'brunnel'], 'tunnel']],
        paint: { 'line-color': c.rail, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.75, 18, 2.5] },
      },
      ...roads(c, 'bridge'),
      {
        id: 'waterway-label', type: 'symbol', ...src, 'source-layer': 'waterway', minzoom: 13, filter: ['has', 'name'],
        layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': ITALIC, 'text-size': 12, 'text-letter-spacing': 0.1 },
        paint: text(c, c.waterLabel),
      },
      {
        id: 'water-label', type: 'symbol', ...src, 'source-layer': 'water_name', filter: ['==', ['geometry-type'], 'Point'],
        layout: { 'text-field': ['get', 'name'], 'text-font': ITALIC, 'text-size': 13, 'text-max-width': 6 },
        paint: text(c, c.waterLabel),
      },
      {
        id: 'road-label', type: 'symbol', ...src, 'source-layer': 'transportation_name', minzoom: 13, filter: ['match', cls, ROADS, true, false],
        layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': REGULAR, 'text-size': ['interpolate', ['linear'], ['zoom'], 13, 10, 18, 13] },
        paint: text(c, c.roadLabel),
      },
      // Districts small, spaced and in capitals, towns and the city bold: Apple's place labels.
      {
        id: 'district-label', type: 'symbol', ...src, 'source-layer': 'place', minzoom: 11, filter: ['match', cls, ['suburb', 'quarter', 'neighbourhood', 'village', 'hamlet'], true, false],
        layout: { 'text-field': ['get', 'name'], 'text-font': BOLD, 'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10, 16, 12], 'text-transform': 'uppercase', 'text-letter-spacing': 0.12, 'text-max-width': 8 },
        paint: text(c, c.minorLabel),
      },
      {
        id: 'city-label', type: 'symbol', ...src, 'source-layer': 'place', maxzoom: 14, filter: ['match', cls, ['city', 'town'], true, false],
        layout: { 'text-field': ['get', 'name'], 'text-font': BOLD, 'text-size': ['match', cls, 'city', 17, 14], 'text-max-width': 8 },
        paint: text(c, c.label),
      },
    ],
  };
}
