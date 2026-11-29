// The caching and compression rules of scripts/web-server.mjs, apart so they can be tested (serve.test.mjs).

/** Worth compressing: text, and fonts (TTF shrinks by half). Pictures are compressed already. */
export const COMPRESSIBLE = new Set(['.js', '.mjs', '.css', '.html', '.json', '.map', '.svg', '.txt', '.xml', '.wasm', '.ttf', '.otf', '.webmanifest']);

/** The encoding to send for this Accept-Encoding header: brotli before gzip, never one the client refused with q=0. */
export function pickEncoding(accept) {
  const offered = new Map();
  for (const part of (accept ?? '').toLowerCase().split(',')) {
    const [name, ...params] = part.trim().split(';');
    const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
    offered.set(name, q ? Number(q.slice(2)) : 1);
  }
  const ok = (name) => (offered.get(name) ?? offered.get('*') ?? 0) > 0;
  return ok('br') ? 'br' : ok('gzip') ? 'gzip' : null;
}

/** Files whose name carries a content hash never change: cache them for a year. Everything else revalidates soon. */
export const cacheControl = (pathname) =>
  pathname.startsWith('/_expo/static/') || pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=300';

/** A weak validator from size and modification time: changes whenever the file does. */
export const etagOf = (size, mtimeMs) => `W/"${size.toString(16)}-${Math.floor(mtimeMs).toString(16)}"`;

/** Can the client's cached copy be used (answer 304)? If-None-Match wins over If-Modified-Since, as in RFC 9110. */
export function notModified(headers, etag, mtimeMs) {
  const match = headers['if-none-match'];
  if (match) return match.split(',').some((tag) => tag.trim() === etag || tag.trim() === '*');
  const since = Date.parse(headers['if-modified-since'] ?? '');
  return !Number.isNaN(since) && Math.floor(mtimeMs / 1000) * 1000 <= since;
}
