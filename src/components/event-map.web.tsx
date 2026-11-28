import 'maplibre-gl/dist/maplibre-gl.css';

import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { categoryColor, duration, mapArea, mapPin, stagger, useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { centreOut, circleRing, MAP_STYLE, ME_ZOOM } from '@/utils/map-pins';
import { useMapCentre } from '@/hooks/use-city';

import type { EventMapProps } from './event-map';

/** Web map: MapLibre GL + OpenFreeMap (expo-maps has no web). Loaded in an effect, so server rendering never touches it. */
export function EventMap({ pins, play = true, onPinPress, topInset = 0, me, centre, focus, style }: EventMapProps) {
  const brand = useBrand();
  const ref = useRef<HTMLElement>(null);
  const [map, setMap] = useState<MapLibreMap>();
  const [styled, setStyled] = useState<MapLibreMap>();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const start = useMapCentre();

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
        center: [start.lng, start.lat],
        zoom: 12.5,
        attributionControl: false,
      });
      created.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-right');
      setMap(created);
      // Layers need the style. The areas' source goes in with it: it tells a styled map from a removed one.
      const made = created;
      made.once('style.load', () => {
        made.addSource('areas', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        setStyled(made);
      });
    });
    return () => {
      cancelled = true;
      created?.remove();
    };
  }, [scheme, start]);

  // A title pinned over the map: MapLibre's top controls (the attribution) start below it.
  useEffect(() => {
    const top = map?.getContainer().querySelector<HTMLElement>('.maplibregl-ctrl-top-right');
    if (top) top.style.top = `${topInset}px`;
  }, [map, topInset]);

  // The viewer's position, as MapLibre draws it (the dot of its geolocate control, from its stylesheet).
  useEffect(() => {
    if (!map || !me) return;
    let dot: { remove(): void } | undefined;
    let cancelled = false;
    import('maplibre-gl').then((maplibregl) => {
      if (cancelled) return;
      const element = document.createElement('div');
      element.className = 'maplibregl-user-location-dot';
      dot = new maplibregl.Marker({ element }).setLngLat([me.lng, me.lat]).addTo(map);
    });
    return () => {
      cancelled = true;
      dot?.remove();
    };
  }, [map, me]);
  useEffect(() => {
    if (map && centre) map.flyTo({ center: [centre.lng, centre.lat], zoom: ME_ZOOM });
  }, [map, centre]);

  useEffect(() => {
    if (!map || !play) return;
    let markers: { remove(): void }[] = [];
    let cancelled = false;
    import('maplibre-gl').then((maplibregl) => {
      if (cancelled) return;
      // Pins pop in from the centre outwards, all within pinSteps × gap. Reduce Motion: they are just there.
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const gap = Math.min(stagger.gap, (stagger.gap * stagger.pinSteps) / pins.length);
      markers = centreOut(pins, start).map((p, i) => {
        // The colour says the category, so a deal is told by size, not by plum.
        const focused = p.id === focus;
        const marker = new maplibregl.Marker({
          color: focused ? brand.selected : categoryColor(p.categories).strong,
          scale: focused ? mapPin.focusScale : p.deal ? mapPin.dealScale : 1,
        })
          .setLngLat([p.lng, p.lat])
          .addTo(map);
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
        if (focused) el.style.zIndex = '1'; // over its neighbours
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
  }, [map, pins, play, onPinPress, focus, brand.selected, start]);

  // The areas of big sites: layers on the map's canvas, so under the pins (DOM markers) and never in the way of a click.
  // Drawn anew with the pins, fading in while those pop. Reduce Motion: they are just there.
  useEffect(() => {
    const source = play ? styled?.getSource<GeoJSONSource>('areas') : undefined;
    if (!styled || !source) return;
    source.setData({
      type: 'FeatureCollection',
      features: pins.flatMap((p) =>
        p.radiusM
          ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [circleRing(p, p.radiusM)] }, properties: { color: p.id === focus ? brand.selected : categoryColor(p.categories).strong } }]
          : [],
      ),
    });
    const from = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;
    const transition = { duration: duration.enter };
    styled.addLayer({ id: 'areas', type: 'fill', source: 'areas', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': from * mapArea.fill, 'fill-opacity-transition': transition } });
    styled.addLayer({ id: 'areas-line', type: 'line', source: 'areas', paint: { 'line-color': ['get', 'color'], 'line-width': mapArea.line, 'line-opacity': from, 'line-opacity-transition': transition } });
    // A layer added at 0 and set right after runs its transition.
    styled.setPaintProperty('areas', 'fill-opacity', mapArea.fill);
    styled.setPaintProperty('areas-line', 'line-opacity', 1);
    return () => {
      // A removed map (another scheme) took its layers with it.
      if (!styled.getSource('areas')) return;
      styled.removeLayer('areas');
      styled.removeLayer('areas-line');
    };
  }, [styled, pins, play, focus, brand.selected]);

  // react-native-web: a View's ref is its DOM node. MapLibre's CSS sets position: relative on its container,
  // so the container is an inner view filling the styled outer one.
  return (
    <View style={style}>
      <View ref={ref as never} style={{ flex: 1 }} />
    </View>
  );
}
