// Server-side fetch of a user-given URL (link previews, image copies): every redirect hop's host is checked before we
// connect to it, so a link can't point us at an internal address.
import { fetchableUrl } from './images.ts';

/** The final response and its URL, or null when a hop is not fetchable, the fetch fails or there are too many redirects. */
export async function fetchChecked(url: string, headers: Record<string, string>, hops = 4) {
  let at = url;
  for (let hop = 0; hop < hops; hop++) {
    if (!fetchableUrl(at)) return null;
    const res = await fetch(at, { redirect: 'manual', headers, signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (!res) return null;
    const next = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && next) {
      at = new URL(next, at).toString();
      continue;
    }
    if (res.url && !fetchableUrl(res.url)) return null; // in case the runtime followed a redirect itself
    return { res, url: at };
  }
  return null;
}
