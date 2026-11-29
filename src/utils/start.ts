// Which page mitda.de/ shows (docs/tech/SITE.md): the start page (/hallo) to a browser that has never been in the
// feed, the feed to everyone else. One cookie, no identifier in it; the server reads it in src/app/+middleware.ts.
const SEEN_COOKIE = 'mitda_seen';
export const START_PATH = '/hallo';

/** Has this browser been in the feed before? `cookie`: the request's Cookie header. */
export const seenBefore = (cookie: string | null | undefined) => !!cookie && cookie.split(/;\s*/).includes(`${SEEN_COOKIE}=1`);

/** Where a request for `url` is sent instead, if anywhere: only the bare `/` of a new visitor (a `/?…` link means the feed). */
export function startRedirect(url: string, cookie: string | null | undefined) {
  const { pathname, search } = new URL(url);
  return pathname === '/' && !search && !seenBefore(cookie) ? START_PATH : null;
}

/** Called when the feed is on screen (web): from now on `/` is the feed for this browser. */
export function markSeen() {
  if (typeof document !== 'undefined') document.cookie = `${SEEN_COOKIE}=1; Max-Age=31536000; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
}
