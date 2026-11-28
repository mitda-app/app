import type { CameraRef } from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useRef } from 'react';
import { TurboModuleRegistry, View } from 'react-native';

import { categoryColor, mapArea, mapPalette, mapPin, space, useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useStaggeredPins } from '@/hooks/use-staggered-pins';
import { circleRing, MAP_STYLE, ME_ZOOM } from '@/utils/map-pins';
import { useMapCentre } from '@/hooks/use-city';

import type { EventMapProps } from './event-map';

// Expo Go or a dev build from before MapLibre has no native map code. Importing it there throws and takes every
// screen with a map down, so load it only when present and show an empty surface otherwise.
const MapLibre: typeof import('@maplibre/maplibre-react-native') | null =
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- conditional native import
  TurboModuleRegistry.get('MLRNCameraModule') ? require('@maplibre/maplibre-react-native') : null;
if (!MapLibre) console.warn('MapLibre native code missing: rebuild the Android dev client to see the map.');

/**
 * Android: MapLibre + OpenFreeMap instead of Google Maps, so pins carry their place name (like Apple Maps)
 * and the map has no fixed Google controls. Pins and labels are map layers, drawn and hit-tested natively.
 */
export function EventMap({ pins: all, play, onPinPress, topInset = 0, me, centre, focus, style }: EventMapProps) {
  const pins = useStaggeredPins(all, play);
  const brand = useBrand();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const palette = mapPalette[scheme];
  const { data, areas } = useMemo<{ data: GeoJSON.FeatureCollection; areas: GeoJSON.FeatureCollection }>(() => {
    const tinted = pins.map((p) => ({ p, color: p.id === focus ? brand.selected : categoryColor(p.categories).strong }));
    return {
      data: {
        type: 'FeatureCollection',
        features: tinted.map(({ p, color }) => ({
          type: 'Feature',
          id: p.id,
          geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
          properties: { id: p.id, name: p.name, deal: p.deal, focus: p.id === focus, color },
        })),
      },
      // A big site's area in its pin's colour. From the same staggered pins, so it arrives with its pin.
      areas: {
        type: 'FeatureCollection',
        features: tinted.flatMap(({ p, color }) => (p.radiusM ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [circleRing(p, p.radiusM)] }, properties: { color } }] : [])),
      },
    };
  }, [pins, focus, brand.selected]);

  const camera = useRef<CameraRef>(null);
  const start = useMapCentre();
  useEffect(() => {
    if (centre) camera.current?.flyTo({ center: [centre.lng, centre.lat], zoom: ME_ZOOM });
  }, [centre]);

  if (!MapLibre) return <View style={style} />;
  const { Camera, GeoJSONSource, Layer, Map, NativeUserLocation } = MapLibre;
  return (
    <Map style={style} mapStyle={MAP_STYLE[scheme]} logo={false} compass={false} attributionPosition={{ top: topInset + space.sm, right: space.sm }} tintColor={brand.accent}>
      <Camera ref={camera} initialViewState={{ center: [start.lng, start.lat], zoom: 12.5 }} />
      {/* MapLibre's own puck; only once the location permission is there (`me` is set). */}
      {me ? <NativeUserLocation /> : null}
      {/* Mounted before the pins, so its layers lie under them; a source of its own without onPress, so a tap goes through it. */}
      <GeoJSONSource data={areas}>
        <Layer type="fill" paint={{ 'fill-color': ['get', 'color'], 'fill-opacity': mapArea.fill }} />
        <Layer type="line" paint={{ 'line-color': ['get', 'color'], 'line-width': mapArea.line }} />
      </GeoJSONSource>
      <GeoJSONSource
        data={data}
        onPress={(e) => {
          const id = e.nativeEvent.features[0]?.properties?.id;
          if (typeof id === 'string') onPinPress?.(id);
        }}>
        <Layer
          type="circle"
          paint={{
            // The colour says the category, so a deal is told by size and ring, not by plum.
            'circle-radius': ['case', ['get', 'focus'], mapPin.focusRadius, ['get', 'deal'], mapPin.dealRadius, mapPin.radius],
            'circle-color': ['get', 'color'],
            'circle-stroke-width': ['case', ['get', 'focus'], mapPin.focusStroke, ['get', 'deal'], mapPin.dealStroke, mapPin.stroke],
            'circle-stroke-color': palette.pinStroke,
          }}
        />
        <Layer
          type="symbol"
          layout={{
            'text-field': ['get', 'name'],
            'text-font': ['Noto Sans Bold'], // a font OpenFreeMap's glyph server has
            'text-size': 12,
            'text-anchor': 'top',
            'text-offset': ['case', ['get', 'focus'], ['literal', [0, 1.6]], ['get', 'deal'], ['literal', [0, 1.4]], ['literal', [0, 1]]], // clear of the bigger deal pin
            'text-optional': true,
          }}
          paint={{ 'text-color': palette.label, 'text-halo-color': palette.halo, 'text-halo-width': 1.5 }}
        />
      </GeoJSONSource>
    </Map>
  );
}
