import { AppleMaps } from 'expo-maps';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { categoryColor, icons, mapArea, useBrand } from '@/constants/theme';
import { useStaggeredPins } from '@/hooks/use-staggered-pins';
import { ME_ZOOM, type Pin } from '@/utils/map-pins';
import { useMapCentre } from '@/hooks/use-city';
import type { LatLng } from '@/utils/near';

/**
 * `play` false clears the pins (tab in the background), so they pop in again on the next visit.
 * `topInset`: height of a title pinned over the map; Android and web keep the fitted pins below it.
 * `me`: the viewer's position is known (the locate button, src/components/near.tsx), so the map shows it with its own
 * user-location display. `centre`: where the button last sent the camera; a new object moves it again.
 * `focus`: the place id "Auf Karte zeigen" came for; its pin is drawn bigger in the `selected` colour.
 * A pin with `radiusM` (a big site) gets its area under it: a soft fill in the pin's colour with a thin outline, not tappable.
 * `controls`: round buttons over the map, bottom right (`MapChrome`, Android and web; iOS keeps its locate button in the pinned row).
 * Android and web fit the camera to the pins whenever the set of places changes, unless a `focus` came in.
 */
export type EventMapProps = {
  pins: Pin[];
  controls?: ReactNode;
  play?: boolean;
  onPinPress?: (placeId: string) => void;
  topInset?: number;
  me?: LatLng;
  centre?: LatLng;
  focus?: string;
  style?: StyleProp<ViewStyle>;
};

// Apple Maps takes a fill as one colour: the pin's hex with the area's opacity as its alpha byte.
const AREA_ALPHA = Math.round(mapArea.fill * 255)
  .toString(16)
  .padStart(2, '0');

/**
 * iOS: Apple Maps (expo-maps). Android: event-map.android.tsx, web: event-map.web.tsx (both MapLibre + OpenFreeMap).
 * @use The Karte tab's map: one pin per place with something on, in its category's colour; a tap on a pin is reported through `onPinPress`.
 * @not Setting a coordinate by tapping (`PinPicker`). The way to one place from a page: the address row opens the maps app (`ListRow`).
 * @limit The camera never moves on a prop change, except for a new `centre` and, on Android and web, the fit to the day's pins. Android and web take their buttons through `controls` (`MapControl`); iOS keeps the locate button in the
 *   pinned row.
 */
export function EventMap({ pins: all, play, onPinPress, me, centre, focus, style }: EventMapProps) {
  const pins = useStaggeredPins(all, play);
  const brand = useBrand();
  const onMarkerClick = (m: { id?: string }) => m.id && onPinPress?.(m.id);
  // The colour says the category, so a deal is told by its glyph, not by plum.
  const tint = (p: Pin) => (p.id === focus ? brand.selected : categoryColor(p.categories).strong);
  const map = useRef<AppleMaps.MapView>(null);
  const start = useMapCentre();
  // Fixed per mount (`start` is): a new object would move the camera.
  const [camera] = useState(() => ({ coordinates: { latitude: start.lat, longitude: start.lng }, zoom: 13 }));
  useEffect(() => {
    if (centre) map.current?.setCameraPosition({ coordinates: { latitude: centre.lat, longitude: centre.lng }, zoom: ME_ZOOM });
  }, [centre]);

  return (
    <AppleMaps.View
      ref={map}
      style={style}
      cameraPosition={camera}
      // Only our pins react: a tap on a label, shop or stop of the base map would open Apple's own place card (our
      // sheets only). Apple's own bar and venue icons would compete with our pins; transit stays for orientation.
      properties={{
        isMyLocationEnabled: !!me,
        selectionEnabled: false,
        pointsOfInterest: { including: [AppleMaps.PointOfInterestCategory.PUBLIC_TRANSPORT] },
      }}
      // Our own locate button sits in the pinned row; Apple's would double it, and its 3D toggle sits under that row.
      uiSettings={{ myLocationButtonEnabled: false, togglePitchEnabled: false }}
      onMarkerClick={onMarkerClick}
      markers={pins.map((p) => ({
        id: p.id,
        coordinates: { latitude: p.lat, longitude: p.lng },
        title: p.name,
        tintColor: tint(p),
        systemImage: p.deal ? icons.deal.ios : undefined,
      }))}
      // Overlays lie under the markers and come from the same staggered pins, so an area arrives with its pin. No
      // onCircleClick: a tap on it does nothing, and expo-maps hit-tests the markers first.
      circles={pins.flatMap((p) =>
        p.radiusM ? [{ id: `area-${p.id}`, center: { latitude: p.lat, longitude: p.lng }, radius: p.radiusM, color: tint(p) + AREA_ALPHA, lineColor: tint(p), lineWidth: mapArea.line }] : [],
      )}
    />
  );
}
