import { useImage } from 'expo-image';
import { AppleMaps } from 'expo-maps';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';

import { categoryColor, icons, mapArea, mapCluster, mapPalette, mapQuiet, useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useStaggeredPins } from '@/hooks/use-staggered-pins';
import { centreFor, centreOut, clusterPins, ME_ZOOM, zoomAt, type Pin } from '@/utils/map-pins';
import { useMapCentre } from '@/hooks/use-city';
import type { LatLng } from '@/utils/near';

/**
 * `play` false clears the pins (tab in the background), so the day's pins pop in again on the next visit.
 * `topInset`: height of a title pinned over the map; Android and web keep the fitted pins below it.
 * `me`: the viewer's position is known (the locate button, src/components/near.tsx), so the map shows it with its own
 * user-location display. `centre`: where the button last sent the camera; a new object moves it again.
 * `focus`: the selected Place (a tapped pin, or the one "Auf Karte zeigen" came for); its pin is drawn bigger in the
 * `selected` colour, the same for a Place with something on and a quiet one.
 * `cover`: what lies over the map while the selected Place is previewed (the sheet from the bottom, the web's card from
 * the left), in points: the camera moves so the `focus` pin sits in the middle of the room that is left.
 * `onMapPress`: a tap on the map itself, not on a pin or a cluster.
 * A pin with `radiusM` (a big site) gets its area under it: a soft fill in the pin's colour with a thin outline, not tappable.
 * `controls`: round buttons over the map, bottom right (`MapChrome`, Android and web; iOS keeps its locate button in the pinned row).
 * Android and web fit the camera to the day's pins whenever that set of places changes, unless a `focus` came in.
 */
export type EventMapProps = {
  pins: Pin[];
  controls?: ReactNode;
  play?: boolean;
  onPinPress?: (placeId: string) => void;
  onMapPress?: () => void;
  topInset?: number;
  me?: LatLng;
  centre?: LatLng;
  focus?: string;
  cover?: { bottom?: number; left?: number };
  style?: StyleProp<ViewStyle>;
};

// Apple Maps takes a fill as one colour: the pin's hex with the area's opacity as its alpha byte.
const AREA_ALPHA = Math.round(mapArea.fill * 255)
  .toString(16)
  .padStart(2, '0');

const START_ZOOM = 13;
// How far past the screen's edge pins are still handed to the map, in screens: they are there when the map is dragged.
const AROUND = 0.75;

// expo-maps draws an annotation as a picture in a fixed 50 pt frame with a text over it (no shape, size or shadow of
// its own), so the quiet dot and the cluster's disc are pictures, drawn from `mapQuiet`, `mapCluster`, `mapPalette`
// and `mapBase.minorLabel` (assets/images/map; redraw them when those tokens change).
const ART = {
  light: { quiet: require('@/assets/images/map/quiet-light.png'), dim: require('@/assets/images/map/quiet-dim-light.png'), cluster: require('@/assets/images/map/cluster-light.png') },
  dark: { quiet: require('@/assets/images/map/quiet-dark.png'), dim: require('@/assets/images/map/quiet-dim-dark.png'), cluster: require('@/assets/images/map/cluster-dark.png') },
};

/**
 * iOS: Apple Maps (expo-maps). Android: event-map.android.tsx, web: event-map.web.tsx (both MapLibre + OpenFreeMap).
 * Apple's map (as expo-maps exposes it) cannot cluster, so this clusters in JS by the rules MapLibre's source uses
 * (`clusterPins`), from the camera the map last reported: it re-clusters when a pan or pinch ends, not during it.
 * @use The Karte tab's map: every Place of the region as a pin (its category's colour with something on that day, a small grey dot without; the dots gather into numbered discs at city zoom); a tap on a pin is reported through `onPinPress`.
 * @not Setting a coordinate by tapping (`PinPicker`). The way to one place from a page: the address row opens the maps app (`ListRow`).
 * @limit The camera never moves on a prop change, except for a new `centre`, a `focus` with `cover` (the pin moves into the free room), a tap on a cluster (it zooms in) and, on Android and web, the fit to the day's pins. Android and web take their buttons through `controls` (`MapControl`); iOS keeps the locate button in the
 *   pinned row.
 */
export function EventMap({ pins: all, play = true, onPinPress, onMapPress, topInset = 0, me, centre, focus, cover, style }: EventMapProps) {
  const pins = useStaggeredPins(all, play);
  const brand = useBrand();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const win = useImage(require('@/assets/images/map/win.png'));
  const art = { quiet: useImage(ART[scheme].quiet), dim: useImage(ART[scheme].dim), cluster: useImage(ART[scheme].cluster) };
  // The colour says the category, so a deal is told by its glyph, not by plum.
  const tint = (p: Pin) => (p.id === focus ? brand.selected : categoryColor(p.categories).strong);
  const map = useRef<AppleMaps.MapView>(null);
  const start = useMapCentre();
  // Fixed per mount (`start` is): a new object would move the camera.
  const [camera] = useState(() => ({ coordinates: { latitude: start.lat, longitude: start.lng }, zoom: START_ZOOM }));
  // Where the camera came to rest last (Apple reports it when a move ends).
  const [view, setView] = useState({ lat: start.lat, lng: start.lng, zoom: START_ZOOM });
  const { width, height } = useWindowDimensions();
  // Apple's zoom: the map's width shows 360 / 2^zoom degrees. `zoom` is the same view as a MapLibre zoom, which the shared rules speak.
  const lngSpan = 360 / 2 ** view.zoom;
  const zoom = zoomAt(lngSpan / width);
  useEffect(() => {
    if (centre) map.current?.setCameraPosition({ coordinates: { latitude: centre.lat, longitude: centre.lng }, zoom: ME_ZOOM });
  }, [centre]);

  // The selected pin into the room the preview leaves free, at the zoom the map has (`view` read at that moment only).
  const at = useRef({ view, zoom, pins: all });
  useEffect(() => {
    at.current = { view, zoom, pins: all };
  });
  const [bottom, left] = [cover?.bottom ?? 0, cover?.left ?? 0];
  useEffect(() => {
    const pin = focus && (bottom || left) ? at.current.pins.find((p) => p.id === focus) : undefined;
    if (!pin) return;
    const to = centreFor(pin, at.current.zoom, { x: left / 2, y: (bottom - topInset) / 2 });
    map.current?.setCameraPosition({ coordinates: { latitude: to.lat, longitude: to.lng }, zoom: at.current.view.zoom });
  }, [focus, bottom, left, topInset]);
  // Apple selects what is tapped and draws it bigger: that is the selected look. Its selection has to follow ours:
  // a pin whose preview was closed is let go (a marker Apple still holds selected reports no second tap), and a tapped
  // quiet dot, which is a marker once selected, is selected again as that marker, so both kinds stand out alike.
  // Only ever the tapped pin: selecting reports a tap, and "Auf Karte zeigen" must not open a preview by itself.
  const tapped = useRef<{ id: string; dot: boolean }>(undefined);
  useEffect(() => {
    const last = tapped.current;
    if (last && last.id === focus) {
      if (last.dot) map.current?.selectMarker(focus, { moveCamera: false });
      tapped.current = { id: last.id, dot: false };
    } else if (last) {
      map.current?.selectMarker(undefined);
      tapped.current = undefined;
    }
  }, [focus]);
  const press = (id: string | undefined, dot: boolean) => {
    if (!id) return;
    if (id !== focus) tapped.current = { id, dot };
    onPinPress?.(id);
  };

  // All quiet pins are clustered, then only what is near the screen is drawn: the clusters hold still while the map is dragged.
  const level = Math.floor(zoom);
  // The quiet ones by themselves: the day's pins arrive in steps, and the clusters must not be worked out again for each.
  const quiet = useMemo(() => clusterPins(centreOut(all.filter((p) => p.quiet), start), level, mapQuiet.zoom, mapCluster.reach, focus), [all, start, level, focus]);
  const drawn = play ? { pins: [...quiet.pins, ...pins.filter((p) => !p.quiet)], clusters: quiet.clusters } : { pins: [], clusters: [] };
  const latSpan = lngSpan * (height / width) * Math.cos((view.lat * Math.PI) / 180);
  const near = (p: LatLng) => Math.abs(p.lng - view.lng) <= lngSpan * (0.5 + AROUND) && Math.abs(p.lat - view.lat) <= latSpan * (0.5 + AROUND);
  const shown = drawn.pins.filter((p) => p.id === focus || near(p));
  // An open giveaway is a picture too: Apple's marker has a white glyph, which nobody could read on flamingo. Selected, it
  // becomes the marker every selected Place is, as a quiet dot does.
  const isWin = (p: Pin) => !!p.giveaway && !!win && p.id !== focus;
  const full = shown.filter((p) => (!p.quiet && !isWin(p)) || p.id === focus);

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
      onCameraMove={(e) => {
        const { latitude, longitude } = e.coordinates;
        if (typeof latitude === 'number' && typeof longitude === 'number') setView({ lat: latitude, lng: longitude, zoom: e.zoom });
      }}
      onMapClick={onMapPress}
      onMarkerClick={(m) => press(m.id, false)}
      onAnnotationClick={(a) => {
        const cluster = drawn.clusters.find((c) => c.id === a.id);
        if (!cluster) return press(a.id, true);
        // Apple holds the tapped disc selected; it is gone after the zoom, so let go of it.
        map.current?.selectAnnotation(undefined);
        // Animated by the system (expo-maps moves the camera in SwiftUI's default animation, a spring).
        map.current?.setCameraPosition({ coordinates: { latitude: cluster.lat, longitude: cluster.lng }, zoom: view.zoom + mapCluster.step });
      }}
      markers={full.map((p) => ({
        id: p.id,
        coordinates: { latitude: p.lat, longitude: p.lng },
        title: p.name,
        tintColor: tint(p),
        systemImage: p.giveaway ? icons.tickets.ios : p.deal ? icons.deal.ios : undefined,
      }))}
      annotations={[
        ...shown.flatMap((p) => {
          const icon = p.closed ? art.dim : art.quiet;
          if (isWin(p) && win) return [{ id: p.id, coordinates: { latitude: p.lat, longitude: p.lng }, title: p.name, icon: win }];
          return p.quiet && p.id !== focus && icon ? [{ id: p.id, coordinates: { latitude: p.lat, longitude: p.lng }, title: p.name, icon }] : [];
        }),
        ...drawn.clusters.flatMap((c) =>
          art.cluster && near(c) ? [{ id: c.id, coordinates: { latitude: c.lat, longitude: c.lng }, icon: art.cluster, text: String(c.count), textColor: mapPalette[scheme].onRaised }] : [],
        ),
      ]}
      // Overlays lie under the markers and come from the same staggered pins, so an area arrives with its pin. No
      // onCircleClick: a tap on it does nothing, and expo-maps hit-tests the markers first.
      circles={shown.filter((p) => !p.quiet || p.id === focus).flatMap((p) =>
        p.radiusM ? [{ id: `area-${p.id}`, center: { latitude: p.lat, longitude: p.lng }, radius: p.radiusM, color: tint(p) + AREA_ALPHA, lineColor: tint(p), lineWidth: mapArea.line }] : [],
      )}
    />
  );
}
