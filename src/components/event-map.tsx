import { AppleMaps } from 'expo-maps';
import type { StyleProp, ViewStyle } from 'react-native';

import { useBrand } from '@/constants/theme';
import { CITY_CENTER, useStaggeredPins, type Pin } from '@/utils/map-pins';

/**
 * `play` false clears the pins (tab in the background), so they pop in again on the next visit.
 * `topInset`: height of a title pinned over the map; Android and web move their attribution below it (Apple Maps keeps its own at the bottom).
 */
export type EventMapProps = { pins: Pin[]; play?: boolean; onPinPress?: (placeId: string) => void; topInset?: number; style?: StyleProp<ViewStyle> };

const camera = { coordinates: { latitude: CITY_CENTER.lat, longitude: CITY_CENTER.lng }, zoom: 13 };

/** iOS: Apple Maps (expo-maps). Android: event-map.android.tsx, web: event-map.web.tsx (both MapLibre + OpenFreeMap). */
export function EventMap({ pins: all, play, onPinPress, style }: EventMapProps) {
  const pins = useStaggeredPins(all, play);
  const brand = useBrand();
  const onMarkerClick = (m: { id?: string }) => m.id && onPinPress?.(m.id);

  return (
    <AppleMaps.View
      style={style}
      cameraPosition={camera}
      onMarkerClick={onMarkerClick}
      markers={pins.map((p) => ({
        id: p.id,
        coordinates: { latitude: p.lat, longitude: p.lng },
        title: p.name,
        tintColor: p.deal ? brand.deal : brand.accent,
        systemImage: p.deal ? 'tag.fill' : undefined,
      }))}
    />
  );
}
