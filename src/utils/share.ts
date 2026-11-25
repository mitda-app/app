import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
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

/** Opens the system maps app with the address (Apple Maps on iOS, Google Maps / chooser elsewhere). */
export function openInMaps(query: string) {
  const q = encodeURIComponent(query);
  const url = process.env.EXPO_OS === 'ios' ? `maps://?q=${q}` : process.env.EXPO_OS === 'android' ? `geo:0,0?q=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`;
  return Linking.openURL(url);
}
