// Which page mitda.de/ shows (docs/tech/SITE.md): the start page (/hello) to a browser that has never been in the
// feed, the feed to everyone else. One cookie, no identifier in it; the server reads it in src/app/+middleware.ts.
const SEEN_COOKIE = 'mitda_seen';
export const START_PATH = '/hello';

/** Has this browser been in the feed before? `cookie`: the request's Cookie header. */
export const seenBefore = (cookie: string | null | undefined) => !!cookie && cookie.split(/;\s*/).includes(`${SEEN_COOKIE}=1`);

/** Where a request for `url` is sent instead, if anywhere: only the bare `/` of a new visitor (a `/?…` link means the feed). */
export function startRedirect(url: string, cookie: string | null | undefined) {
  const { pathname, search } = new URL(url);
  return pathname === '/' && !search && !seenBefore(cookie) ? START_PATH : null;
}

// The path this browser load began on, and whether anything has been opened inside the app since. The router cannot
// say it: a page opened cold gets the tabs put under it (`anchor`), so there is always something to go back to.
let landed: string | undefined;
let moved = false;
/**
 * Is `path` still the page this browser load began on, with nothing opened inside the app since (`useLinkFrame`)?
 * Asked on every render with the current path. On the server every request is a page load, and nothing is kept.
 */
export function coldAt(path: string, browser = typeof window !== 'undefined') {
  if (!browser) return true;
  landed ??= path;
  // The first visit's language sheet (src/screens/account/language.tsx) opens by itself: nobody has gone anywhere.
  if (path === landed || path === '/language' || moved) return !moved;
  // A door sign (/s/<code>) and a Place's handle (/@name) pass on to the place's page: still the same arrival.
  if (/^\/(s\/|@)/.test(landed) && path.startsWith('/p/')) landed = path;
  else moved = true;
  return !moved;
}

/** Called when the feed is on screen (web): from now on `/` is the feed for this browser. */
export function markSeen() {
  if (typeof document !== 'undefined') document.cookie = `${SEEN_COOKIE}=1; Max-Age=31536000; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
}
