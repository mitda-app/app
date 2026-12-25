import type { CameraRef, GeoJSONSourceRef } from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { mapArea, mapCamera, mapZoom, useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useStaggeredPins } from '@/hooks/use-staggered-pins';
import { ME_ZOOM, nearestFeature } from '@/utils/map-pins';
import { useMapCentre } from '@/hooks/use-city';

import type { EventMapProps } from './event-map';
import { MapChrome } from './map-chrome';
import { fitPadding, MAP_STYLE, pinFeatures, pinLayers, quietSource, usePinBounds, WIN_IMAGE } from './map-layers';
import { MapLibre } from './maplibre-native';

const images = { [WIN_IMAGE]: require('@/assets/images/map/win.png') };

/**
 * Android: MapLibre + OpenFreeMap in the Apple Maps look (`MAP_STYLE`) instead of Google Maps, so pins carry their place name
 * and the map has no fixed Google controls. Pins, labels and clusters are map layers over one clustered source
 * (`pinLayers`: the quiet Places in a clustered source, the day's pins in their own on top), drawn and hit-tested natively. No rotation or tilt: a north-up city map needs no compass to get back.
 */
export function EventMap({ pins: all, play, onPinPress, onMapPress, topInset = 0, me, centre, focus, cover, controls, style }: EventMapProps) {
  const pins = useStaggeredPins(all, play);
  const brand = useBrand();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const reduced = useReducedMotion();
  // From the same staggered pins, so an area arrives with its pin.
  const { data, quiet, areas } = useMemo(() => pinFeatures(pins, focus, brand.selected), [pins, focus, brand.selected]);

  const camera = useRef<CameraRef>(null);
  const source = useRef<GeoJSONSourceRef>(null);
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

  // The selected pin into the room the preview leaves free, at the zoom the map has.
  const pinsNow = useRef(all);
  useEffect(() => {
    pinsNow.current = all;
  });
  const [bottom, left] = [cover?.bottom ?? 0, cover?.left ?? 0];
  useEffect(() => {
    const pin = focus && (bottom || left) ? pinsNow.current.find((p) => p.id === focus) : undefined;
    if (pin) camera.current?.easeTo({ center: [pin.lng, pin.lat], padding: { top: topInset, bottom, left, right: 0 }, duration: reduced ? 0 : mapCamera.fit, easing: 'ease' });
  }, [focus, bottom, left, topInset, reduced]);

  if (!MapLibre) return <View style={style} />;
  const { Camera, GeoJSONSource, Images, Layer, Map, NativeUserLocation } = MapLibre;
  // A source's layers are its children here, so the spec's `source` is left out. The cast: the same spec, typed by
  // MapLibre native's own older copy of the style-spec package (map-layers types it with the web map's newer one).
  const layers = (of: 'pins' | 'quiet') =>
    pinLayers(scheme)
      .filter((layer) => layer.source === of)
      .map(({ source: _, ...layer }) => <Layer key={layer.id} {...(layer as unknown as Parameters<typeof Layer>[0])} />);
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
        // A tap a source took (a pin, a cluster) bubbles up to the map too, unless the source stops it (below).
        onPress={onMapPress}
        onDidFinishLoadingMap={() => setReady(scheme)}>
        <Images images={images} />
        <Camera ref={camera} initialViewState={{ center: [start.lng, start.lat], zoom: mapZoom.city }} />
        {/* MapLibre's own puck; only once the location permission is there (`me` is set). */}
        {me ? <NativeUserLocation /> : null}
        {/* Mounted before the pins, so its layers lie under them; a source of its own without onPress, so a tap goes through it. */}
        <GeoJSONSource data={areas}>
          <Layer type="fill" paint={{ 'fill-color': ['get', 'color'], 'fill-opacity': mapArea.fill }} />
          <Layer type="line" paint={{ 'line-color': ['get', 'color'], 'line-width': mapArea.line }} />
        </GeoJSONSource>
        {/* The quiet Places first, so their dots and clusters lie under the day's pins. */}
        <GeoJSONSource
          ref={source}
          data={quiet}
          {...quietSource}
          onPress={async (e) => {
            e.stopPropagation();
            const feature = nearestFeature(e.nativeEvent);
            const id = feature?.properties?.id;
            if (typeof id === 'string') return onPinPress?.(id);
            // A cluster: in to where it opens, on the camera's ease (MapLibre has no spring); at once under Reduce Motion.
            const cluster = feature?.properties?.cluster_id;
            if (typeof cluster !== 'number' || feature?.geometry.type !== 'Point') return;
            const zoom = await source.current?.getClusterExpansionZoom(cluster);
            const [lng, lat] = feature.geometry.coordinates;
            if (zoom !== undefined) camera.current?.easeTo({ center: [lng, lat], zoom, duration: reduced ? 0 : mapCamera.fit, easing: 'ease' });
          }}>
          {layers('quiet')}
        </GeoJSONSource>
        <GeoJSONSource
          data={data}
          onPress={(e) => {
            e.stopPropagation();
            const id = nearestFeature(e.nativeEvent)?.properties?.id;
            if (typeof id === 'string') onPinPress?.(id);
          }}>
          {layers('pins')}
        </GeoJSONSource>
      </Map>
      <MapChrome controls={controls} />
    </View>
  );
}
