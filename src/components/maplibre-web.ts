// Web only. MapLibre GL and its stylesheet, loaded together the first time a map mounts. A static CSS import would
// become a render-blocking <link> on every page (Expo puts every CSS module of the graph into the HTML, async or not),
// so the stylesheet comes from public/ like the worker (both copied there by postinstall).
import { t } from '@/i18n';

let loading: Promise<typeof import('maplibre-gl')> | undefined;

/** MapLibre's own words, in ours (the canvas' label, the pin picker's gesture hint). */
export const mapLocale = () => ({
  'Map.Title': t('map.title'),
  'CooperativeGesturesHandler.WindowsHelpText': t('map.gestureWindows'),
  'CooperativeGesturesHandler.MacHelpText': t('map.gestureMac'),
  'CooperativeGesturesHandler.MobileHelpText': t('map.gestureMobile'),
});

export function loadMapLibre() {
  return (loading ??= import('maplibre-gl').then(
    (lib) =>
      new Promise<typeof import('maplibre-gl')>((resolve) => {
        const v = lib.getVersion();
        // MapLibre v6 looks for its worker next to its own module, which Metro doesn't serve.
        lib.setWorkerUrl(`/maplibre-gl-worker.mjs?v=${v}`);
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = `/maplibre-gl.css?v=${v}`;
        // A missing sheet still shows the map, only unstyled: never hang on it.
        link.onload = link.onerror = () => resolve(lib);
        document.head.append(link);
      }),
    (e) => {
      // A failed chunk load (a blip, a new deploy) is not kept: the next map that mounts tries again.
      loading = undefined;
      throw e;
    },
  ));
}
