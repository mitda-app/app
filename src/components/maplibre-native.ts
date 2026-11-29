// Expo Go or a dev build from before MapLibre has no native map code. Importing it there throws and takes every
// screen with a map down, so load it only when present (callers show an empty surface otherwise). Android only.
import { TurboModuleRegistry } from 'react-native';

export const MapLibre: typeof import('@maplibre/maplibre-react-native') | null =
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- conditional native import
  TurboModuleRegistry.get('MLRNCameraModule') ? require('@maplibre/maplibre-react-native') : null;
if (!MapLibre) console.warn('MapLibre native code missing: rebuild the Android dev client to see the map.');
