import { useMemo, useState } from 'react';
import { TurboModuleRegistry, View } from 'react-native';

import { mapPalette, space, useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { CITY_CENTER, MAP_STYLE } from '@/utils/map-pins';

import type { PinPickerProps } from './pin-picker';

// Same guard as event-map.android.tsx: without the native map code the import throws.
const MapLibre: typeof import('@maplibre/maplibre-react-native') | null =
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- conditional native import
  TurboModuleRegistry.get('MLRNCameraModule') ? require('@maplibre/maplibre-react-native') : null;

/** Android: MapLibre + OpenFreeMap. A tap sets the pin, drawn as a map layer like the pins of the event map. */
export function PinPicker({ value, onChange, style }: PinPickerProps) {
  const brand = useBrand();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  // Fixed per mount: the camera must not jump every time the pin moves.
  const [start] = useState(() => ({ center: [(value ?? CITY_CENTER).lng, (value ?? CITY_CENTER).lat] as [number, number], zoom: value ? 15 : 12.5 }));
  const data = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: value ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [value.lng, value.lat] }, properties: {} }] : [],
    }),
    [value],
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
      <GeoJSONSource data={data}>
        <Layer
          type="circle"
          paint={{ 'circle-radius': 10, 'circle-color': brand.accent, 'circle-stroke-width': 3, 'circle-stroke-color': mapPalette[scheme].pinStroke }}
        />
      </GeoJSONSource>
    </Map>
  );
}
