import { Asset } from 'expo-asset';
import type { GeoJSONSource, Map as MapLibreMap, MapLayerMouseEvent, Marker } from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { IconButton } from '@/components/icon-button';
import { brandPalette } from '@/constants/palette';
import { mapArea, mapCamera, mapCluster, mapPin, mapZoom, space, tabBarInset, touchTarget } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useStaggeredPins } from '@/hooks/use-staggered-pins';
import { t } from '@/i18n';
import { ME_ZOOM } from '@/utils/map-pins';
import { useMapCentre } from '@/hooks/use-city';

import type { EventMapProps } from './event-map';
import { MapChrome, MapControl } from './map-chrome';
import { CLUSTER_LAYER, fitPadding, MAP_STYLE, pinFeatures, pinLayers, PIN_LAYERS, quietSource, usePinBounds, WIN_IMAGE } from './map-layers';
import { loadMapLibre, mapLocale } from './maplibre-web';

const none: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const noop = () => () => {};
/** A mouse or trackpad: the map gets zoom buttons (touch pinches). */
const useFinePointer = () => useSyncExternalStore(noop, () => matchMedia('(pointer: fine)').matches, () => false);

/** A tap on a cluster: in to where it opens, on the camera's ease (MapLibre has no spring); at once under Reduce Motion. */
async function openCluster(map: MapLibreMap, cluster: number, at: [number, number], still: boolean) {
  const zoom = await map.getSource<GeoJSONSource>('quiet')?.getClusterExpansionZoom(cluster);
  if (zoom !== undefined) map.easeTo({ center: at, zoom, duration: still ? 0 : mapCamera.fit });
}

/**
 * Web map: MapLibre GL + OpenFreeMap (expo-maps has no web), loaded in an effect, so server rendering never touches it.
 * The pins and clusters are the same map layers as on Android (one look, labels that make way for each other); over
 * each one drawn lies an invisible focusable button, so the keyboard and screen readers reach them. North up, like Android.
 */
export function EventMap({ pins: all, play = true, onPinPress, onMapPress, topInset = 0, me, centre, focus, cover, controls, style }: EventMapProps) {
  const pins = useStaggeredPins(all, play);
  const ref = useRef<HTMLElement>(null);
  const [map, setMap] = useState<MapLibreMap>();
  const [styled, setStyled] = useState<MapLibreMap>();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const brand = brandPalette[scheme]; // the values: a map layer cannot read a CSS variable
  const start = useMapCentre();
  const reduced = useReducedMotion();
  const fine = useFinePointer();
  const press = useRef(onPinPress);
  const pressMap = useRef(onMapPress);
  const still = useRef(reduced);
  useEffect(() => {
    press.current = onPinPress;
    pressMap.current = onMapPress;
    still.current = reduced;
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
        made.addSource('areas', { type: 'geojson', data: none });
        made.addSource('quiet', { type: 'geojson', data: none, ...quietSource });
        made.addSource('pins', { type: 'geojson', data: none });
        made.addLayer({ id: 'areas', type: 'fill', source: 'areas', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': mapArea.fill } });
        made.addLayer({ id: 'areas-line', type: 'line', source: 'areas', paint: { 'line-color': ['get', 'color'], 'line-width': mapArea.line } });
        for (const layer of pinLayers(scheme)) made.addLayer(layer);
        // Until it is there (or if it never comes) the pin is its flamingo disc without the ticket.
        made.loadImage(Asset.fromModule(require('@/assets/images/map/win.png')).uri).then(({ data }) => made.addImage(WIN_IMAGE, data)).catch(() => {});
        // A click on a pin's or cluster's button is the button's own (below): not twice.
        const onButton = (e: MapLayerMouseEvent) => !!(e.originalEvent.target as HTMLElement).closest('.maplibregl-marker');
        for (const layer of [...PIN_LAYERS, CLUSTER_LAYER]) {
          made.on('mouseenter', layer, () => (made.getCanvas().style.cursor = 'pointer'));
          made.on('mouseleave', layer, () => (made.getCanvas().style.cursor = ''));
        }
        // One handler for every click: a pin opens its Place, a cluster zooms in, the map itself closes the preview.
        made.on('click', (e: MapLayerMouseEvent) => {
          if (onButton(e)) return;
          const hit = made.queryRenderedFeatures(e.point, { layers: [...PIN_LAYERS, CLUSTER_LAYER] })[0];
          if (!hit) return pressMap.current?.();
          if (typeof hit.properties.id === 'string') return press.current?.(hit.properties.id);
          if (hit.geometry.type === 'Point') void openCluster(made, hit.properties.cluster_id, hit.geometry.coordinates as [number, number], still.current);
        });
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
  const { data, quiet, areas } = useMemo(() => pinFeatures(pins, focus, brand.selected), [pins, focus, brand.selected]);
  useEffect(() => {
    styled?.getSource<GeoJSONSource>('pins')?.setData(data);
    styled?.getSource<GeoJSONSource>('quiet')?.setData(quiet);
    styled?.getSource<GeoJSONSource>('areas')?.setData(areas);
  }, [styled, data, quiet, areas]);

  // The selected pin into the room the preview leaves free (a sheet from the bottom, the wide window's card from the left), at the zoom the map has.
  const pinsNow = useRef(all);
  useEffect(() => {
    pinsNow.current = all;
  });
  const [bottom, left] = [cover?.bottom ?? 0, cover?.left ?? 0];
  useEffect(() => {
    const pin = focus && (bottom || left) ? pinsNow.current.find((p) => p.id === focus) : undefined;
    if (map && pin) map.easeTo({ center: [pin.lng, pin.lat], offset: [left / 2, (topInset - bottom) / 2], duration: reduced ? 0 : mapCamera.fit });
  }, [map, focus, bottom, left, topInset, reduced]);

  // One invisible button per pin or cluster the map draws right now, as big as its disc (a quiet dot: a touch target):
  // Tab reaches it, Enter and Space open it, a click on it too.
  const buttons = useRef(new Map<string, Marker>());
  const acts = useRef(new Map<string, () => void>());
  // A new map (another scheme) starts empty; the old buttons went with the old map.
  useEffect(() => {
    const shown = buttons.current;
    return () => {
      shown.forEach((m) => m.remove());
      shown.clear();
    };
  }, [map]);
  useEffect(() => {
    if (!styled) return;
    let cancelled = false;
    // What is drawn changes with the data and with the camera (clusters open, quiet dots appear): after each, once the map rests.
    const sync = () =>
      loadMapLibre().then((lib) => {
        if (cancelled) return;
        const shown = buttons.current;
        const want = new Map<string, { at: [number, number]; label: string; size: number; act: () => void }>();
        for (const f of styled.queryRenderedFeatures({ layers: ['quiet', 'pins', CLUSTER_LAYER] })) {
          if (f.geometry.type !== 'Point') continue;
          const at = f.geometry.coordinates as [number, number];
          const { id, name, count, quiet, deal, win, cluster_id, point_count } = f.properties;
          if (typeof id === 'string') {
            const r = id === focus ? mapPin.focusRadius + mapPin.focusStroke : quiet ? touchTarget / 2 : win ? mapPin.winRadius + mapPin.winStroke : deal ? mapPin.dealRadius + mapPin.dealStroke : mapPin.radius + mapPin.stroke;
            want.set(id, { at, label: [name, count ? t('map.events', { count }) : null, win ? t('giveaway.title') : null].filter(Boolean).join(', '), size: 2 * r, act: () => press.current?.(id) });
          } else {
            want.set(`cluster-${cluster_id}`, { at, label: t('map.cluster', { count: point_count }), size: 2 * mapCluster.radius, act: () => void openCluster(styled, cluster_id, at, still.current) });
          }
        }
        for (const [key, m] of shown) {
          if (want.has(key)) continue;
          m.remove();
          shown.delete(key);
        }
        for (const [key, { at, label, size, act }] of want) {
          let marker = shown.get(key);
          if (!marker) {
            const el = document.createElement('div');
            el.setAttribute('role', 'button');
            el.setAttribute('tabindex', '0');
            el.style.cursor = 'pointer';
            el.style.borderRadius = '50%';
            el.addEventListener('click', () => acts.current.get(key)?.());
            el.addEventListener('keydown', (e: KeyboardEvent) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              acts.current.get(key)?.();
            });
            marker = new lib.Marker({ element: el }).setLngLat(at).addTo(styled);
            shown.set(key, marker);
          }
          marker.setLngLat(at);
          acts.current.set(key, act);
          const el = marker.getElement();
          el.setAttribute('aria-label', label);
          el.style.width = el.style.height = `${size}px`;
        }
        for (const key of acts.current.keys()) if (!want.has(key)) acts.current.delete(key);
      });
    styled.on('idle', sync);
    sync();
    return () => {
      cancelled = true;
      styled.off('idle', sync);
    };
  }, [styled, data, quiet, focus]);

  // react-native-web: a View's ref is its DOM node. MapLibre's CSS sets position: relative on its container,
  // so the container is an inner view filling the styled outer one.
  return (
    <View style={style}>
      <View ref={ref as never} style={{ flex: 1 }} />
      <MapChrome
        // Over the tab bar, and over a preview docked there (a phone-width window): the credit and the controls stay in reach.
        bottom={Math.max(tabBarInset, cover?.bottom ?? 0)}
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
