import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { mapArea, mapFont, mapPalette, mapPin, mapRoads, mapZoom, useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { circleRing, MAP_STYLE } from '@/utils/map-pins';
import { useMapCentre } from '@/hooks/use-city';

import { MapChrome } from './map-chrome';
import { loadMapLibre, mapLocale } from './maplibre-web';
import type { PinPickerProps } from './pin-picker';

/**
 * Web: MapLibre GL + OpenFreeMap, loaded in an effect like event-map.web.tsx. Click sets the pin, the pin can be dragged.
 * The area and the marks are map layers. It sits in a scrolling form, so scrolling over it scrolls the form: the map
 * zooms with Ctrl/⌘ + scroll and pans with two fingers (cooperative gestures).
 */
export function PinPicker({ value, onChange, radiusM, marks, style }: PinPickerProps) {
  const ref = useRef<HTMLElement>(null);
  const [gl, setGl] = useState<{ lib: typeof import('maplibre-gl'); map: MapLibreMap }>();
  const [styled, setStyled] = useState<MapLibreMap>();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const brand = useBrand();
  const centre = useMapCentre();
  // Where the map opens; later pin moves must not recreate it.
  const [start] = useState(() => ({ at: value ?? centre, zoom: value ? mapZoom.pin : mapZoom.city }));
  // With marks a click adds one (the entrances' map), so the pin can't be dragged there: it is moved on its own map.
  const fixed = !!marks;

  useEffect(() => {
    let created: MapLibreMap | undefined;
    let cancelled = false;
    loadMapLibre().then((lib) => {
      if (cancelled || !ref.current) return;
      created = new lib.Map({
        container: ref.current,
        style: MAP_STYLE[scheme],
        center: [start.at.lng, start.at.lat],
        zoom: start.zoom,
        attributionControl: false, // ours: MapChrome
        cooperativeGestures: true,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        locale: mapLocale(),
      });
      created.touchZoomRotate.disableRotation();
      created.keyboard.disableRotation();
      created.getCanvas().style.cursor = 'crosshair';
      setGl({ lib, map: created });
      // Layers need the style: the site's area, and over it the numbered marks. Both lie under the pin (a DOM marker).
      const made = created;
      made.once('style.load', () => {
        for (const [id, color] of Object.entries(mapRoads[scheme])) if (made.getLayer(id)) made.setPaintProperty(id, 'line-color', color);
        const none: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
        made.addSource('area', { type: 'geojson', data: none });
        made.addSource('marks', { type: 'geojson', data: none });
        made.addLayer({ id: 'area', type: 'fill', source: 'area', paint: { 'fill-color': brand.accent, 'fill-opacity': mapArea.fill } });
        made.addLayer({ id: 'area-line', type: 'line', source: 'area', paint: { 'line-color': brand.accent, 'line-width': mapArea.line } });
        made.addLayer({
          id: 'marks',
          type: 'circle',
          source: 'marks',
          paint: { 'circle-radius': mapArea.mark, 'circle-color': brand.selected, 'circle-stroke-width': mapPin.stroke, 'circle-stroke-color': mapPalette[scheme].pinStroke },
        });
        made.addLayer({
          id: 'marks-n',
          type: 'symbol',
          source: 'marks',
          layout: { 'text-field': ['get', 'n'], 'text-font': mapFont, 'text-size': mapArea.markText, 'text-allow-overlap': true },
          paint: { 'text-color': brand.onSelected },
        });
        setStyled(made);
      });
    });
    return () => {
      cancelled = true;
      created?.remove();
      setGl(undefined);
    };
  }, [scheme, start, brand]);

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
    const marker = new gl.lib.Marker({ color: brand.accent, draggable: !fixed }).setLngLat([value.lng, value.lat]).addTo(gl.map);
    marker.on('dragend', () => {
      const at = marker.getLngLat();
      onChange({ lat: at.lat, lng: at.lng });
    });
    return () => {
      marker.remove();
    };
  }, [gl, value, onChange, brand.accent, fixed]);

  // Live as the pin, the radius or the marks change; the camera stays. A removed map (another scheme) has no source left.
  useEffect(() => {
    styled?.getSource<GeoJSONSource>('area')?.setData({
      type: 'FeatureCollection',
      features: value && radiusM ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [circleRing(value, radiusM)] }, properties: {} }] : [],
    });
    styled?.getSource<GeoJSONSource>('marks')?.setData({
      type: 'FeatureCollection',
      features: (marks ?? []).map((m, i) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [m.lng, m.lat] }, properties: { n: String(i + 1) } })),
    });
  }, [styled, value, radiusM, marks]);

  // MapLibre's CSS sets position: relative on its container, so the container is an inner view (see event-map.web.tsx).
  return (
    <View style={style}>
      <View ref={ref as never} style={{ flex: 1 }} />
      <MapChrome />
    </View>
  );
}
