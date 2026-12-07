// The store page of this very build, for a build made without the store links (`EXPO_PUBLIC_*_STORE_URL`,
// docs/tech/CONVERSION.md): the update screen and "mitda bewerten" must still lead somewhere. Not `storeUrls`: those
// also say whether the app is launched, and a fallback must not flip that.
import { storeUrls, type StorePlatform } from './app-links.ts';

/** Play opens a listing by package id alone. */
export const playUrl = (pkg: string) => `https://play.google.com/store/apps/details?id=${encodeURIComponent(pkg)}`;

/** The App Store page in Apple's answer to a lookup by bundle id; nothing when the app isn't listed. */
export function appStoreUrlIn(answer: unknown) {
  const url = (answer as { results?: { trackViewUrl?: unknown }[] } | null)?.results?.[0]?.trackViewUrl;
  return typeof url === 'string' && url.startsWith('https://apps.apple.com/') ? url : undefined;
}

/** What needs no asking: the link the build was given, else Play by package id. iOS has none: its link carries a number the build doesn't know. */
export const knownStoreUrl = (platform: StorePlatform, appId: string | null, urls: Partial<typeof storeUrls> = storeUrls) =>
  urls[platform] ?? (platform === 'android' && appId ? playUrl(appId) : undefined);

/**
 * Where this build updates, or nothing. iOS without its link asks Apple's public lookup for the page of this bundle id:
 * that finds it once the app is listed, and only then.
 * shortcut: asks the German store, where mitda launches; pass the device's country once it is listed elsewhere only.
 */
export async function ownStoreUrl(platform: StorePlatform, appId: string | null): Promise<string | undefined> {
  const known = knownStoreUrl(platform, appId);
  if (known || !appId) return known;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 5000);
  try {
    const res = await fetch(`https://itunes.apple.com/lookup?bundleId=${encodeURIComponent(appId)}&country=de`, { signal: stop.signal });
    return res.ok ? appStoreUrlIn(await res.json()) : undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
