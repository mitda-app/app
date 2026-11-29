import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { mapArea, mapFont, mapPalette, mapPickPin, mapPin, mapRoads, mapZoom, useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { circleRing, MAP_STYLE } from '@/utils/map-pins';
import { useMapCentre } from '@/hooks/use-city';

import { MapChrome } from './map-chrome';
import { MapLibre } from './maplibre-native';
import type { PinPickerProps } from './pin-picker';

/** Android: MapLibre + OpenFreeMap. A tap sets the pin, drawn as a map layer like the pins of the event map. North up, like the event map. */
export function PinPicker({ value, onChange, radiusM, marks, style }: PinPickerProps) {
  const brand = useBrand();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const centre = useMapCentre();
  // Fixed per mount: the camera must not jump every time the pin moves.
  const [start] = useState(() => ({ center: [(value ?? centre).lng, (value ?? centre).lat] as [number, number], zoom: value ? mapZoom.pin : mapZoom.city }));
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
    <View style={style}>
      {/* Keyed by scheme: the restyled roads belong to one style (see event-map.android.tsx). */}
      <Map
        key={scheme}
        style={{ flex: 1 }}
        mapStyle={MAP_STYLE[scheme]}
        logo={false}
        compass={false}
        attribution={false}
        touchRotate={false}
        touchPitch={false}
        onPress={(e) => {
          const [lng, lat] = e.nativeEvent.lngLat;
          onChange({ lat, lng });
        }}>
        <Camera initialViewState={start} />
        {Object.entries(mapRoads[scheme]).map(([id, color]) => (
          <Layer key={id} id={id} type="line" paint={{ 'line-color': color }} />
        ))}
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
            layout={{ 'text-field': ['get', 'n'], 'text-font': mapFont, 'text-size': mapArea.markText, 'text-allow-overlap': true }}
            paint={{ 'text-color': brand.onSelected }}
          />
        </GeoJSONSource>
        <GeoJSONSource data={data}>
          <Layer
            type="circle"
            paint={{ 'circle-radius': mapPickPin.radius, 'circle-color': brand.accent, 'circle-stroke-width': mapPickPin.stroke, 'circle-stroke-color': mapPalette[scheme].pinStroke }}
          />
        </GeoJSONSource>
      </Map>
      <MapChrome />
    </View>
  );
}
