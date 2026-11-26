import { useMemo } from 'react';
import { TurboModuleRegistry, View } from 'react-native';

import { mapPalette, space, useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { CITY_CENTER, MAP_STYLE, useStaggeredPins } from '@/utils/map-pins';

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
export function EventMap({ pins: all, play, onPinPress, topInset = 0, style }: EventMapProps) {
  const pins = useStaggeredPins(all, play);
  const brand = useBrand();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const palette = mapPalette[scheme];
  const data = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: pins.map((p) => ({
        type: 'Feature',
        id: p.id,
        geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
        properties: { id: p.id, name: p.name, deal: p.deal },
      })),
    }),
    [pins],
  );

  if (!MapLibre) return <View style={style} />;
  const { Camera, GeoJSONSource, Layer, Map } = MapLibre;
  return (
    <Map style={style} mapStyle={MAP_STYLE[scheme]} logo={false} compass={false} attributionPosition={{ top: topInset + space.sm, right: space.sm }} tintColor={brand.accent}>
      <Camera initialViewState={{ center: [CITY_CENTER.lng, CITY_CENTER.lat], zoom: 12.5 }} />
      <GeoJSONSource
        data={data}
        onPress={(e) => {
          const id = e.nativeEvent.features[0]?.properties?.id;
          if (typeof id === 'string') onPinPress?.(id);
        }}>
        <Layer
          type="circle"
          paint={{
            'circle-radius': 8,
            'circle-color': ['case', ['get', 'deal'], brand.deal, brand.accent],
            'circle-stroke-width': 2,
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
            'text-offset': [0, 1],
            'text-optional': true,
          }}
          paint={{ 'text-color': palette.label, 'text-halo-color': palette.halo, 'text-halo-width': 1.5 }}
        />
      </GeoJSONSource>
    </Map>
  );
}
