import type { CameraRef } from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { mapArea, mapCamera, mapZoom, useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useStaggeredPins } from '@/hooks/use-staggered-pins';
import { ME_ZOOM } from '@/utils/map-pins';
import { useMapCentre } from '@/hooks/use-city';

import type { EventMapProps } from './event-map';
import { MapChrome } from './map-chrome';
import { fitPadding, MAP_STYLE, pinCircle, pinFeatures, pinLabelLayout, pinLabelPaint, usePinBounds } from './map-layers';
import { MapLibre } from './maplibre-native';

/**
 * Android: MapLibre + OpenFreeMap in the Apple Maps look (`MAP_STYLE`) instead of Google Maps, so pins carry their place name
 * and the map has no fixed Google controls. Pins and labels are map layers, drawn and hit-tested natively.
 * No rotation or tilt: a north-up city map needs no compass to get back.
 */
export function EventMap({ pins: all, play, onPinPress, topInset = 0, me, centre, focus, controls, style }: EventMapProps) {
  const pins = useStaggeredPins(all, play);
  const brand = useBrand();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const reduced = useReducedMotion();
  // From the same staggered pins, so an area arrives with its pin.
  const { data, areas } = useMemo(() => pinFeatures(pins, focus, brand.selected), [pins, focus, brand.selected]);

  const camera = useRef<CameraRef>(null);
  const start = useMapCentre();
  // The scheme whose map has loaded: a new map (another scheme) fits again once it is there.
  const [ready, setReady] = useState<string>();
  useEffect(() => {
    if (centre) camera.current?.flyTo({ center: [centre.lng, centre.lat], zoom: ME_ZOOM });
  }, [centre]);
  // The whole set of places in view, once the map can move: the first pins, then every other day or filter.
  const bounds = usePinBounds(all);
  useEffect(() => {
    if (ready === scheme && bounds && !focus) camera.current?.fitBounds(bounds, { padding: fitPadding(topInset), duration: reduced ? 0 : mapCamera.fit, easing: 'ease' });
  }, [ready, scheme, bounds, focus, topInset, reduced]);

  if (!MapLibre) return <View style={style} />;
  const { Camera, GeoJSONSource, Layer, Map, NativeUserLocation } = MapLibre;
  return (
    <View style={style}>
      {/* Keyed by scheme: another scheme is another style, so another map. */}
      <Map
        key={scheme}
        style={{ flex: 1 }}
        // as never: the same spec, typed by MapLibre native's own older copy of the style-spec package.
        mapStyle={MAP_STYLE[scheme] as never}
        logo={false}
        compass={false}
        attribution={false}
        touchRotate={false}
        touchPitch={false}
        onDidFinishLoadingMap={() => setReady(scheme)}>
        <Camera ref={camera} initialViewState={{ center: [start.lng, start.lat], zoom: mapZoom.city }} />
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
          {/* as never: the same spec again (see mapStyle above); map-layers types these with the newer copy that the web map uses. */}
          <Layer type="circle" paint={pinCircle(scheme) as never} />
          <Layer type="symbol" layout={pinLabelLayout as never} paint={pinLabelPaint(scheme) as never} />
        </GeoJSONSource>
      </Map>
      <MapChrome controls={controls} />
    </View>
  );
}
