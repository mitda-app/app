import { AppleMaps } from 'expo-maps';
import { useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { mapArea, useBrand } from '@/constants/theme';
import { circleRing } from '@/utils/map-pins';
import { useMapCentre } from '@/hooks/use-city';

export type LatLng = { lat: number; lng: number };
/**
 * `radiusM`: the area of a big site around the pin, drawn live. `marks`: numbered dots next to the pin (a site's
 * entrances, 1 for the first), clearly not the pin itself.
 */
export type PinPickerProps = { value: LatLng | null; onChange: (value: LatLng) => void; radiusM?: number; marks?: LatLng[]; style?: StyleProp<ViewStyle> };

/**
 * Map to set one pin by tapping (the dashboard's place coordinates). iOS: Apple Maps (expo-maps).
 * Android: pin-picker.android.tsx, web: pin-picker.web.tsx (both MapLibre). Starts at the pin, else the region's centre.
 * A map can fail to load, so callers offer typed coordinates next to it (src/screens/manage/admin/pin.tsx).
 * @use A map to set one coordinate by tapping, in the dashboard's place form (`PinField`, `EntrancesSection`).
 * @not Showing places to guests (`EventMap`). Picking a town or a distance (`PlaceSheet`).
 * @limit A map can fail to load: offer typed coordinates next to it. The camera stays where it is when the pin moves. iOS draws the area as an outline only.
 */
export function PinPicker({ value, onChange, radiusM, marks, style }: PinPickerProps) {
  const brand = useBrand();
  const centre = useMapCentre();
  // Fixed per mount: the camera must not jump every time the pin moves.
  const [camera] = useState(() => {
    const at = value ?? centre;
    return { coordinates: { latitude: at.lat, longitude: at.lng }, zoom: value ? 16 : 13 };
  });
  return (
    <AppleMaps.View
      style={style}
      cameraPosition={camera}
      // 0: a tap on the area's outline still sets the pin.
      properties={{ polylineTapThreshold: 0 }}
      onMapClick={({ coordinates: c }) => {
        if (c.latitude != null && c.longitude != null) onChange({ lat: c.latitude, lng: c.longitude });
      }}
      markers={value ? [{ id: 'pin', coordinates: { latitude: value.lat, longitude: value.lng }, tintColor: brand.accent }] : []}
      // Only the outline here: expo-maps keeps every tap inside a circle or polygon for itself, and a tap in the area must
      // still set the pin (Android and web fill it).
      polylines={
        value && radiusM
          ? [{ id: 'area', coordinates: circleRing(value, radiusM).map(([longitude, latitude]) => ({ latitude, longitude })), color: brand.accent, width: mapArea.line }]
          : []
      }
      annotations={marks?.map((m, i) => ({
        id: `mark-${i}`,
        coordinates: { latitude: m.lat, longitude: m.lng },
        text: String(i + 1),
        backgroundColor: brand.selected,
        textColor: brand.onSelected,
      }))}
    />
  );
}
