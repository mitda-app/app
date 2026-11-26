import 'maplibre-gl/dist/maplibre-gl.css';

import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { CITY_CENTER, MAP_STYLE } from '@/utils/map-pins';

import type { PinPickerProps } from './pin-picker';

/** Web: MapLibre GL + OpenFreeMap, loaded in an effect like event-map.web.tsx. Click sets the pin, the pin can be dragged. */
export function PinPicker({ value, onChange, style }: PinPickerProps) {
  const ref = useRef<HTMLElement>(null);
  const [gl, setGl] = useState<{ lib: typeof import('maplibre-gl'); map: MapLibreMap }>();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const brand = useBrand();
  // Where the map opens; later pin moves must not recreate it.
  const [start] = useState(() => ({ at: value ?? CITY_CENTER, zoom: value ? 15 : 12.5 }));

  useEffect(() => {
    let created: MapLibreMap | undefined;
    let cancelled = false;
    import('maplibre-gl').then((lib) => {
      if (cancelled || !ref.current) return;
      lib.setWorkerUrl(`/maplibre-gl-worker.mjs?v=${lib.getVersion()}`);
      created = new lib.Map({ container: ref.current, style: MAP_STYLE[scheme], center: [start.at.lng, start.at.lat], zoom: start.zoom, attributionControl: false });
      created.addControl(new lib.AttributionControl({ compact: true }), 'top-right');
      created.getCanvas().style.cursor = 'crosshair';
      setGl({ lib, map: created });
    });
    return () => {
      cancelled = true;
      created?.remove();
      setGl(undefined);
    };
  }, [scheme, start]);

  useEffect(() => {
    if (!gl) return;
    const onClick = (e: { lngLat: { lat: number; lng: number } }) => onChange({ lat: e.lngLat.lat, lng: e.lngLat.lng });
    gl.map.on('click', onClick);
    return () => {
      gl.map.off('click', onClick);
    };
  }, [gl, onChange]);

  useEffect(() => {
    if (!gl || !value) return;
    const marker = new gl.lib.Marker({ color: brand.accent, draggable: true }).setLngLat([value.lng, value.lat]).addTo(gl.map);
    marker.on('dragend', () => {
      const at = marker.getLngLat();
      onChange({ lat: at.lat, lng: at.lng });
    });
    return () => {
      marker.remove();
    };
  }, [gl, value, onChange, brand.accent]);

  // MapLibre's CSS sets position: relative on its container, so the container is an inner view (see event-map.web.tsx).
  return (
    <View style={style}>
      <View ref={ref as never} style={{ flex: 1 }} />
    </View>
  );
}
