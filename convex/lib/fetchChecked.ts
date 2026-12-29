// Server-side fetch of a user-given URL (link previews, image copies): every redirect hop's host is checked before we
// connect to it, so a link can't point us at an internal address.
import { fetchableUrl } from './images.ts';

// Pages are asked the way a browser asks (owner, 2026-11-29): many sites, the city's among them, refuse any other
// client outright. Nothing beyond that: no cookies, no solving of challenges; a site that still says no is a failed read.
export const BROWSER = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,text/calendar;q=0.9,*/*;q=0.8',
  'Accept-Language': 'de-DE,de;q=0.9,en;q=0.7',
};
const MAX_PAGE_BYTES = 2 * 1024 * 1024;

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

/** Reads at most `max` bytes; null when the body is longer, unless `cut` (then the first `max` bytes). */
export async function readCapped(res: Response, max: number, cut = false) {
  if ((!cut && Number(res.headers.get('content-length') ?? 0) > max) || !res.body) return null;
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return parts;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return cut ? parts : null;
    }
    parts.push(value);
  }
}

/** The page's HTML (its first `max` bytes), or null when the body cannot be read. */
export async function htmlOf(res: Response, max = MAX_PAGE_BYTES) {
  const parts = await readCapped(res, max, true).catch(() => null);
  if (!parts) return null;
  const decoder = new TextDecoder(); // no Buffer in the Convex runtime
  return parts.map((p) => decoder.decode(p, { stream: true })).join('') + decoder.decode();
}

/** A page asked as a browser asks and where it ended up; null when it does not answer, says no or is no HTML. */
export async function pageHtml(url: string) {
  const got = await fetchChecked(url, BROWSER).catch(() => null);
  const html = got?.res.ok && (got.res.headers.get('content-type') ?? '').includes('html') ? await htmlOf(got.res) : null;
  return got && html ? { url: got.url, html } : null;
}
