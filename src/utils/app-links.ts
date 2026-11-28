// Where the app lives in the stores (docs/tech/CONVERSION.md). Empty until it is listed: everything that offers the app
// reads these two and switches by itself the day they are set.
export const storeUrls = {
  ios: process.env.EXPO_PUBLIC_IOS_STORE_URL || undefined,
  android: process.env.EXPO_PUBLIC_ANDROID_STORE_URL || undefined,
};

export type StorePlatform = keyof typeof storeUrls;

// shortcut: an iPad in desktop mode calls itself a Mac and gets the page with both stores; sniff touch points if tablets matter.
export const platformOf = (userAgent: string): StorePlatform | null => (/iPhone|iPad|iPod/i.test(userAgent) ? 'ios' : /Android/i.test(userAgent) ? 'android' : null);

/** The visitor's platform: the build's own in the app, the browser's user agent on the web (none on a desktop or the server). */
export const visitorPlatform = (): StorePlatform | null =>
  process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android' ? process.env.EXPO_OS : platformOf(typeof navigator === 'undefined' ? '' : navigator.userAgent);

/** Is there a store to send this visitor to? A phone needs its own; a desktop takes either (the /get page lists them). */
export const hasStore = (platform: StorePlatform | null, urls: Partial<typeof storeUrls> = storeUrls) => !!(platform ? urls[platform] : urls.ios || urls.android);

/** Is the app in a store yet? Until then the public site never links into the app nor shows live data (docs/tech/SITE.md "Before launch"). */
export const launched = hasStore(null);

/** The numeric id of an App Store link (…/app/mitda/id1234567890), for the Safari smart banner. */
export const iosAppId = (url: string | undefined) => url?.match(/\/id(\d+)/)?.[1];

/**
 * The store link for a visitor, carrying a plan where the store allows it: Play hands `referrer` to the app after the
 * install (Play Install Referrer; `src/components/install-referrer.tsx` reads it). The App Store has nothing like it.
 */
export function storeUrlFor(platform: StorePlatform, token?: string, urls: Partial<typeof storeUrls> = storeUrls) {
  const url = urls[platform];
  if (!url || platform !== 'android' || !planToken(token)) return url;
  return `${url}${url.includes('?') ? '&' : '?'}referrer=${encodeURIComponent(`v=${token}`)}`;
}

/** A share token as it may travel in a link: nothing else is ever put in one or opened from one. */
export const planToken = (token: string | null | undefined) => (token && /^[\w-]{6,64}$/.test(token) ? token : undefined);

/** The plan in Play's install referrer ("v=<token>", or "utm_source=…" for an install without one). */
export const referrerPlan = (referrer: string | null | undefined) => planToken(new URLSearchParams(referrer ?? '').get('v'));
