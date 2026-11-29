import type { GeoJSONSource, Map as MapLibreMap, MapLayerMouseEvent, Marker } from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { IconButton } from '@/components/icon-button';
import { mapArea, mapCamera, mapPin, mapRoads, mapZoom, space, tabBarInset, useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useStaggeredPins } from '@/hooks/use-staggered-pins';
import { t } from '@/i18n';
import { MAP_STYLE, ME_ZOOM } from '@/utils/map-pins';
import { useMapCentre } from '@/hooks/use-city';

import type { EventMapProps } from './event-map';
import { MapChrome, MapControl } from './map-chrome';
import { fitPadding, pinCircle, pinFeatures, pinLabelLayout, pinLabelPaint, usePinBounds } from './map-layers';
import { loadMapLibre, mapLocale } from './maplibre-web';

const none: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const noop = () => () => {};
/** A mouse or trackpad: the map gets zoom buttons (touch pinches). */
const useFinePointer = () => useSyncExternalStore(noop, () => matchMedia('(pointer: fine)').matches, () => false);

/**
 * Web map: MapLibre GL + OpenFreeMap (expo-maps has no web), loaded in an effect, so server rendering never touches it.
 * The pins are the same map layers as on Android (one look, labels that make way for each other); over each lies an
 * invisible focusable button, so the keyboard and screen readers reach them. North up, like Android.
 */
export function EventMap({ pins: all, play = true, onPinPress, topInset = 0, me, centre, focus, controls, style }: EventMapProps) {
  const pins = useStaggeredPins(all, play);
  const brand = useBrand();
  const ref = useRef<HTMLElement>(null);
  const [map, setMap] = useState<MapLibreMap>();
  const [styled, setStyled] = useState<MapLibreMap>();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const start = useMapCentre();
  const reduced = useReducedMotion();
  const fine = useFinePointer();
  const press = useRef(onPinPress);
  useEffect(() => {
    press.current = onPinPress;
  });

  useEffect(() => {
    let created: MapLibreMap | undefined;
    let cancelled = false;
    loadMapLibre().then((lib) => {
      if (cancelled || !ref.current) return;
      created = new lib.Map({
        container: ref.current,
        style: MAP_STYLE[scheme],
        center: [start.lng, start.lat],
        zoom: mapZoom.city,
        attributionControl: false, // ours: MapChrome
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        locale: mapLocale(),
      });
      created.touchZoomRotate.disableRotation();
      created.keyboard.disableRotation();
      setMap(created);
      // Layers need the style. The pins' source goes in with it: it tells a styled map from a removed one.
      const made = created;
      made.once('style.load', () => {
        for (const [id, color] of Object.entries(mapRoads[scheme])) if (made.getLayer(id)) made.setPaintProperty(id, 'line-color', color);
        made.addSource('areas', { type: 'geojson', data: none });
        made.addSource('pins', { type: 'geojson', data: none });
        made.addLayer({ id: 'areas', type: 'fill', source: 'areas', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': mapArea.fill } });
        made.addLayer({ id: 'areas-line', type: 'line', source: 'areas', paint: { 'line-color': ['get', 'color'], 'line-width': mapArea.line } });
        made.addLayer({ id: 'pins', type: 'circle', source: 'pins', paint: pinCircle(scheme) });
        made.addLayer({ id: 'pins-label', type: 'symbol', source: 'pins', layout: pinLabelLayout, paint: pinLabelPaint(scheme) });
        for (const layer of ['pins', 'pins-label']) {
          made.on('click', layer, (e: MapLayerMouseEvent) => {
            // A click on a pin's button is the button's own (below): not twice.
            if ((e.originalEvent.target as HTMLElement).closest('.maplibregl-marker')) return;
            const id = e.features?.[0]?.properties?.id;
            if (typeof id === 'string') press.current?.(id);
          });
          made.on('mouseenter', layer, () => (made.getCanvas().style.cursor = 'pointer'));
          made.on('mouseleave', layer, () => (made.getCanvas().style.cursor = ''));
        }
        setStyled(made);
      });
    });
    return () => {
      cancelled = true;
      created?.remove();
    };
  }, [scheme, start]);

  // The viewer's position, as MapLibre draws it (the dot of its geolocate control, from its stylesheet).
  useEffect(() => {
    if (!map || !me) return;
    let dot: { remove(): void } | undefined;
    let cancelled = false;
    loadMapLibre().then((lib) => {
      if (cancelled) return;
      const element = document.createElement('div');
      element.className = 'maplibregl-user-location-dot';
      dot = new lib.Marker({ element }).setLngLat([me.lng, me.lat]).addTo(map);
    });
    return () => {
      cancelled = true;
      dot?.remove();
    };
  }, [map, me]);
  useEffect(() => {
    if (map && centre) map.flyTo({ center: [centre.lng, centre.lat], zoom: ME_ZOOM });
  }, [map, centre]);
  // The whole set of places in view: the first pins, then every other day or filter.
  const bounds = usePinBounds(all);
  useEffect(() => {
    // Sides wider than native's: a pin's name hangs half a label past it, and MapLibre clips it at the edge.
    const sides = space.xxxl * 2;
    if (map && bounds && !focus) map.fitBounds(bounds, { padding: { ...fitPadding(topInset), left: sides, right: sides }, maxZoom: ME_ZOOM, duration: reduced ? 0 : mapCamera.fit });
  }, [map, bounds, focus, topInset, reduced]);

  // Pins and areas are data on the map's own layers; a pin arrives when it joins the staggered set, as on Android.
  const { data, areas } = useMemo(() => pinFeatures(pins, focus, brand.selected), [pins, focus, brand.selected]);
  useEffect(() => {
    styled?.getSource<GeoJSONSource>('pins')?.setData(data);
    styled?.getSource<GeoJSONSource>('areas')?.setData(areas);
  }, [styled, data, areas]);

  // One invisible button per drawn pin, as big as its disc: Tab reaches it, Enter and Space open it, a click on it too.
  const buttons = useRef(new Map<string, Marker>());
  // A new map (another scheme) starts empty; the old buttons went with the old map.
  useEffect(() => {
    const shown = buttons.current;
    return () => {
      shown.forEach((m) => m.remove());
      shown.clear();
    };
  }, [map]);
  useEffect(() => {
    if (!map) return;
    let cancelled = false;
    loadMapLibre().then((lib) => {
      if (cancelled) return;
      const shown = buttons.current;
      const want = new Set(pins.map((p) => p.id));
      for (const [id, m] of shown) {
        if (want.has(id)) continue;
        m.remove();
        shown.delete(id);
      }
      for (const p of pins) {
        const r = p.id === focus ? mapPin.focusRadius + mapPin.focusStroke : p.deal ? mapPin.dealRadius + mapPin.dealStroke : mapPin.radius + mapPin.stroke;
        let marker = shown.get(p.id);
        if (!marker) {
          const el = document.createElement('div');
          el.setAttribute('role', 'button');
          el.setAttribute('tabindex', '0');
          el.style.cursor = 'pointer';
          el.style.borderRadius = '50%';
          el.addEventListener('click', () => press.current?.(p.id));
          el.addEventListener('keydown', (e: KeyboardEvent) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            press.current?.(p.id);
          });
          marker = new lib.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map);
          shown.set(p.id, marker);
        }
        const el = marker.getElement();
        el.setAttribute('aria-label', `${p.name}, ${t('map.events', { count: p.count })}`);
        el.style.width = el.style.height = `${2 * r}px`;
      }
    });
    return () => {
      cancelled = true;
    };
  }, [map, pins, focus]);

  // react-native-web: a View's ref is its DOM node. MapLibre's CSS sets position: relative on its container,
  // so the container is an inner view filling the styled outer one.
  return (
    <View style={style}>
      <View ref={ref as never} style={{ flex: 1 }} />
      <MapChrome
        bottom={tabBarInset}
        controls={
          <>
            {controls}
            {fine && map ? (
              <MapControl>
                <IconButton variant="plain" icon="add" label={t('map.zoomIn')} onPress={() => map.zoomIn()} />
                <IconButton variant="plain" icon="minus" label={t('map.zoomOut')} onPress={() => map.zoomOut()} />
              </MapControl>
            ) : null}
          </>
        }
      />
    </View>
  );
}
