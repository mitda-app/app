import { useMemo, useState } from 'react';
import { TurboModuleRegistry, View } from 'react-native';

import { mapArea, mapPalette, mapPin, space, useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { circleRing, MAP_STYLE } from '@/utils/map-pins';
import { useMapCentre } from '@/hooks/use-city';

import type { PinPickerProps } from './pin-picker';

// Same guard as event-map.android.tsx: without the native map code the import throws.
const MapLibre: typeof import('@maplibre/maplibre-react-native') | null =
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- conditional native import
  TurboModuleRegistry.get('MLRNCameraModule') ? require('@maplibre/maplibre-react-native') : null;

/** Android: MapLibre + OpenFreeMap. A tap sets the pin, drawn as a map layer like the pins of the event map. */
export function PinPicker({ value, onChange, radiusM, marks, style }: PinPickerProps) {
  const brand = useBrand();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const centre = useMapCentre();
  // Fixed per mount: the camera must not jump every time the pin moves.
  const [start] = useState(() => ({ center: [(value ?? centre).lng, (value ?? centre).lat] as [number, number], zoom: value ? 15 : 12.5 }));
  const data = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: value ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [value.lng, value.lat] }, properties: {} }] : [],
    }),
    [value],
  );
  const area = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: value && radiusM ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [circleRing(value, radiusM)] }, properties: {} }] : [],
    }),
    [value, radiusM],
  );
  const dots = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: (marks ?? []).map((m, i) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [m.lng, m.lat] }, properties: { n: String(i + 1) } })),
    }),
    [marks],
  );

  if (!MapLibre) return <View style={style} />;
  const { Camera, GeoJSONSource, Layer, Map } = MapLibre;
  return (
    <Map
      style={style}
      mapStyle={MAP_STYLE[scheme]}
      logo={false}
      compass={false}
      attributionPosition={{ top: space.sm, right: space.sm }}
      tintColor={brand.accent}
      onPress={(e) => {
        const [lng, lat] = e.nativeEvent.lngLat;
        onChange({ lat, lng });
      }}>
      <Camera initialViewState={start} />
      {/* In this order, so the area lies under the marks and those under the pin. No onPress on a source: every tap is the map's. */}
      <GeoJSONSource data={area}>
        <Layer type="fill" paint={{ 'fill-color': brand.accent, 'fill-opacity': mapArea.fill }} />
        <Layer type="line" paint={{ 'line-color': brand.accent, 'line-width': mapArea.line }} />
      </GeoJSONSource>
      <GeoJSONSource data={dots}>
        <Layer
          type="circle"
          paint={{ 'circle-radius': mapArea.mark, 'circle-color': brand.selected, 'circle-stroke-width': mapPin.stroke, 'circle-stroke-color': mapPalette[scheme].pinStroke }}
        />
        <Layer
          type="symbol"
          layout={{ 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Bold'], 'text-size': mapArea.markText, 'text-allow-overlap': true }} // the font: see event-map.android.tsx
          paint={{ 'text-color': brand.onSelected }}
        />
      </GeoJSONSource>
      <GeoJSONSource data={data}>
        <Layer
          type="circle"
          paint={{ 'circle-radius': 10, 'circle-color': brand.accent, 'circle-stroke-width': 3, 'circle-stroke-color': mapPalette[scheme].pinStroke }}
        />
      </GeoJSONSource>
    </Map>
  );
}
