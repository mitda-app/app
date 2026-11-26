import { AppleMaps } from 'expo-maps';
import { useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { useBrand } from '@/constants/theme';
import { CITY_CENTER } from '@/utils/map-pins';

export type LatLng = { lat: number; lng: number };
export type PinPickerProps = { value: LatLng | null; onChange: (value: LatLng) => void; style?: StyleProp<ViewStyle> };

/**
 * Map to set one pin by tapping (the dashboard's place coordinates). iOS: Apple Maps (expo-maps).
 * Android: pin-picker.android.tsx, web: pin-picker.web.tsx (both MapLibre). Starts at the pin, else the city centre.
 * A map can fail to load, so callers offer typed coordinates next to it (src/screens/manage/admin/pin.tsx).
 */
export function PinPicker({ value, onChange, style }: PinPickerProps) {
  const brand = useBrand();
  // Fixed per mount: the camera must not jump every time the pin moves.
  const [camera] = useState(() => {
    const at = value ?? CITY_CENTER;
    return { coordinates: { latitude: at.lat, longitude: at.lng }, zoom: value ? 16 : 13 };
  });
  return (
    <AppleMaps.View
      style={style}
      cameraPosition={camera}
      onMapClick={({ coordinates: c }) => {
        if (c.latitude != null && c.longitude != null) onChange({ lat: c.latitude, lng: c.longitude });
      }}
      markers={value ? [{ id: 'pin', coordinates: { latitude: value.lat, longitude: value.lng }, tintColor: brand.accent }] : []}
    />
  );
}
