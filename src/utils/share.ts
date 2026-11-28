import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { Share } from 'react-native';

import { haptic } from '@/utils/haptics';

// Public web origin for shared links (no domain yet). Falls back to the app/dev URL.
const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL;
export const publicUrl = (path: string) => (WEB_URL ? WEB_URL.replace(/\/$/, '') + path : Linking.createURL(path));

/**
 * Native share sheet (iOS share sheet / Android sharesheet); web uses the Web Share API, else copies.
 * Returns 'copied' so the caller can show an inline confirmation (haptics are never the only feedback).
 */
export async function shareLink(path: string, title: string): Promise<'shared' | 'copied'> {
  const url = publicUrl(path);
  if (process.env.EXPO_OS === 'web' && !navigator.share) {
    await copyLink(path);
    return 'copied';
  }
  try {
    if (process.env.EXPO_OS === 'web') await navigator.share({ title, url });
    // iOS shows `url` as a rich link; Android only reads `message`.
    else await Share.share(process.env.EXPO_OS === 'ios' ? { url, message: title } : { message: `${title}\n${url}`, title });
  } catch {
    // User dismissed the sheet: nothing to do.
  }
  return 'shared';
}

export async function copyLink(path: string) {
  await Clipboard.setStringAsync(publicUrl(path));
  haptic.success();
}

/** Public transport from `from` to `to` in Apple Maps or Google Maps: their live times and alternatives (docs/tech/TRANSIT.md). */
export function openTransitRoute(app: 'apple' | 'google', from: { lat: number; lng: number }, to: { lat: number; lng: number }) {
  const a = `${from.lat},${from.lng}`;
  const b = `${to.lat},${to.lng}`;
  // Google's universal link opens the app when it's installed, else the website.
  const url = app === 'apple' ? `maps://?saddr=${a}&daddr=${b}&dirflg=r` : `https://www.google.com/maps/dir/?api=1&origin=${a}&destination=${b}&travelmode=transit`;
  return Linking.openURL(url);
}

/** From one stop of an evening to the next in that travel mode: Apple Maps on iOS, Google Maps elsewhere (docs/tech/SURPRISE_ME.md). */
// `_toName`: neither maps URL labels a directions target given as coordinates; kept so a later label needs no caller change.
export function openRoute(from: { lat: number; lng: number }, to: { lat: number; lng: number }, mode: 'walk' | 'transit' | 'car', _toName: string) {
  const a = `${from.lat},${from.lng}`;
  const b = `${to.lat},${to.lng}`;
  const url =
    process.env.EXPO_OS === 'ios'
      ? `maps://?saddr=${a}&daddr=${b}&dirflg=${{ walk: 'w', transit: 'r', car: 'd' }[mode]}`
      : `https://www.google.com/maps/dir/?api=1&origin=${a}&destination=${b}&travelmode=${{ walk: 'walking', transit: 'transit', car: 'driving' }[mode]}`;
  return Linking.openURL(url);
}

/**
 * Opens the system maps app with the address (Apple Maps on iOS, Google Maps / chooser elsewhere).
 * `at`: a point the address doesn't say, e.g. an entrance of a big site; `query` is then only the label of its pin.
 */
export function openInMaps(query: string, at?: { lat: number; lng: number }) {
  const q = encodeURIComponent(query);
  const ll = at && `${at.lat},${at.lng}`;
  const url =
    process.env.EXPO_OS === 'ios'
      ? `maps://?q=${q}${ll ? `&ll=${ll}` : ''}`
      : process.env.EXPO_OS === 'android'
        ? ll
          ? `geo:0,0?q=${ll}(${q})`
          : `geo:0,0?q=${q}`
        : `https://www.google.com/maps/search/?api=1&query=${ll ?? q}`;
  return Linking.openURL(url);
}

/** Searches `query` around `at` in the maps app, e.g. taxis near the venue (Apple Maps on iOS, Google Maps elsewhere). */
export function openNearby(query: string, at: { lat: number; lng: number }) {
  const q = encodeURIComponent(query);
  const url = process.env.EXPO_OS === 'ios' ? `maps://?q=${q}&sll=${at.lat},${at.lng}&z=15` : `https://www.google.com/maps/search/${q}/@${at.lat},${at.lng},15z`;
  return Linking.openURL(url);
}

/** "Auf Karte zeigen": the map tab, flown to this place with its pin highlighted (src/screens/map/index.tsx). */
export function showOnMap(place: { _id: string; name: string; lat: number; lng: number; radiusM?: number | null }) {
  router.navigate({
    pathname: '/map',
    params: { focus: place._id, name: place.name, lat: String(place.lat), lng: String(place.lng), ...(place.radiusM && { radius: String(place.radiusM) }) },
  });
}
