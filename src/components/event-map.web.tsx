import 'maplibre-gl/dist/maplibre-gl.css';

import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { duration, stagger, useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { centreOut, CITY_CENTER, MAP_STYLE } from '@/utils/map-pins';

import type { EventMapProps } from './event-map';

/** Web map: MapLibre GL + OpenFreeMap (expo-maps has no web). Loaded in an effect, so server rendering never touches it. */
export function EventMap({ pins, play = true, onPinPress, topInset = 0, style }: EventMapProps) {
  const ref = useRef<HTMLElement>(null);
  const [map, setMap] = useState<MapLibreMap>();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const brand = useBrand();

  useEffect(() => {
    let created: MapLibreMap | undefined;
    let cancelled = false;
    import('maplibre-gl').then((maplibregl) => {
      if (cancelled || !ref.current) return;
      // MapLibre v6 looks for its worker next to its own module, which Metro doesn't serve. postinstall copies it to public/.
      maplibregl.setWorkerUrl(`/maplibre-gl-worker.mjs?v=${maplibregl.getVersion()}`);
      created = new maplibregl.Map({
        container: ref.current,
        style: MAP_STYLE[scheme],
        center: [CITY_CENTER.lng, CITY_CENTER.lat],
        zoom: 12.5,
        attributionControl: false,
      });
      created.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-right');
      setMap(created);
    });
    return () => {
      cancelled = true;
      created?.remove();
    };
  }, [scheme]);

  // A title pinned over the map: MapLibre's top controls (the attribution) start below it.
  useEffect(() => {
    const top = map?.getContainer().querySelector<HTMLElement>('.maplibregl-ctrl-top-right');
    if (top) top.style.top = `${topInset}px`;
  }, [map, topInset]);

  useEffect(() => {
    if (!map || !play) return;
    let markers: { remove(): void }[] = [];
    let cancelled = false;
    import('maplibre-gl').then((maplibregl) => {
      if (cancelled) return;
      // Pins pop in from the centre outwards, all within pinSteps × gap. Reduce Motion: they are just there.
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const gap = Math.min(stagger.gap, (stagger.gap * stagger.pinSteps) / pins.length);
      markers = centreOut(pins).map((p, i) => {
        const marker = new maplibregl.Marker({ color: p.deal ? brand.deal : brand.accent }).setLngLat([p.lng, p.lat]).addTo(map);
        const el = marker.getElement();
        // The marker element itself is positioned by transform, so the pop goes on the pin drawing inside it.
        const svg = el.firstElementChild as HTMLElement | null;
        if (svg && !still) {
          svg.style.transformOrigin = 'bottom center';
          svg.animate([{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], {
            duration: duration.enter,
            delay: i * gap,
            easing: 'ease-out',
            fill: 'backwards',
          });
        }
        el.style.cursor = 'pointer';
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        el.setAttribute('aria-label', `${p.name}, ${t('map.events', { count: p.count })}`);
        el.addEventListener('click', () => onPinPress?.(p.id));
        el.addEventListener('keydown', (e: KeyboardEvent) => e.key === 'Enter' && onPinPress?.(p.id));
        return marker;
      });
    });
    return () => {
      cancelled = true;
      markers.forEach((m) => m.remove());
    };
  }, [map, pins, play, onPinPress, brand]);

  // react-native-web: a View's ref is its DOM node. MapLibre's CSS sets position: relative on its container,
  // so the container is an inner view filling the styled outer one.
  return (
    <View style={style}>
      <View ref={ref as never} style={{ flex: 1 }} />
    </View>
  );
}
