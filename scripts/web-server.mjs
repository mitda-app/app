// Serves the web app (`npx expo export -p web` → dist/) in production: docs/tech/ARCHITECTURE.md → "Web hosting".
// Files in dist/client are sent by this server, compressed and cached (rules in lib/serve.mjs); every other request
// (pages, the start-page middleware) goes to expo-server.
import { createReadStream } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pipeline } from 'node:stream';
import { promisify } from 'node:util';
import zlib from 'node:zlib';

import { cacheControl, COMPRESSIBLE, crossOrigin, etagOf, notModified, pickEncoding, SECURITY_HEADERS } from './lib/serve.mjs';

// The package's ESM build has extensionless imports that plain Node cannot resolve; its CommonJS build works.
const { createRequestHandler } = createRequire(import.meta.url)('expo-server/adapter/http');

const dist = path.resolve(process.argv[2] ?? 'dist');
const client = path.join(dist, 'client');
const port = Number(process.env.PORT ?? 3000);

const TYPES = {
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.map': 'application/json', '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json',
  '.apk': 'application/vnd.android.package-archive',
};

// When a page fails to render: a page instead of an empty answer. Plain on purpose: nothing in it can fail.
const ERROR_PAGE = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Kurz weg · mitda</title><style>body{font-family:system-ui,sans-serif;max-width:32rem;margin:20vh auto;padding:0 1.5rem;color:#2a0a1e;background:#fffcfd}@media(prefers-color-scheme:dark){body{color:#fff5fa;background:#0d090b}a{color:#fac7e1}}</style></head><body><h1>Da hat was nicht geklappt.</h1><p>Versuch es gleich noch mal. <a href="/">Zur Startseite</a></p></body></html>`;

const expo = createRequestHandler({ build: path.join(dist, 'server') });

/** Compressed copies of dist/client's text files, built once after start (until then a file goes out as it is). */
const packed = new Map();
const brotli = promisify(zlib.brotliCompress);
const gzip = promisify(zlib.gzip);
async function pack(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await pack(file);
    else if (COMPRESSIBLE.has(path.extname(file).toLowerCase())) {
      const data = await readFile(file);
      if (data.length < 1024) continue;
      const br = await brotli(data, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: data.length } });
      packed.set(file, { br, gzip: await gzip(data, { level: 9 }) });
    }
  }
}
// The link verification files (scripts/well-known.mjs): without one, links open the site also with the app installed.
for (const name of ['apple-app-site-association', 'assetlinks.json'])
  stat(path.join(client, '.well-known', name)).catch(() => console.error(`MISSING /.well-known/${name}: mitda.de links will not open the app. docs/LAUNCH.md §5`));

pack(client).then(() => console.log(`compressed ${packed.size} files`), (error) => console.error('compression failed', error));

/** The file in dist/client this request names, or null. Never a path outside it. */
async function staticFile(url) {
  let name;
  try {
    name = decodeURIComponent(new URL(url, 'http://x').pathname);
  } catch {
    return null;
  }
  const file = path.join(client, name);
  if (!file.startsWith(client + path.sep)) return null;
  const info = await stat(file).catch(() => null);
  return info?.isFile() ? { file, name, size: info.size, mtimeMs: info.mtimeMs } : null;
}

const server = http
  .createServer(async (req, res) => {
    // Before anything answers: files, pages and the error page all carry them (writeHead keeps headers set here).
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value);
    const found = (req.method === 'GET' || req.method === 'HEAD') && (await staticFile(req.url));
    if (!found) {
      // Pages: revalidated on every visit, as they carry live data. A route or the middleware may set its own.
      res.setHeader('Cache-Control', 'no-cache');
      // expo-server says only "text/html"; the charset is also in the page's first <meta>.
      const setHeader = res.setHeader.bind(res);
      res.setHeader = (key, value) => setHeader(key, key.toLowerCase() === 'content-type' && value === 'text/html' ? 'text/html; charset=utf-8' : value);
      return expo(req, res, (error) => {
        console.error(error);
        if (res.headersSent) return res.end();
        res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(ERROR_PAGE);
      });
    }
    const etag = etagOf(found.size, found.mtimeMs);
    const copies = packed.get(found.file);
    const encoding = copies && pickEncoding(req.headers['accept-encoding']);
    const body = encoding ? copies[encoding] : null;
    const headers = {
      // The Apple verification file has no extension but must be JSON.
      'Content-Type': path.basename(found.file) === 'apple-app-site-association' ? 'application/json' : TYPES[path.extname(found.file).toLowerCase()] ?? 'application/octet-stream',
      'Cache-Control': cacheControl(found.name),
      ETag: etag,
      ...crossOrigin(found.name),
      'Last-Modified': new Date(found.mtimeMs).toUTCString(),
      ...(COMPRESSIBLE.has(path.extname(found.file).toLowerCase()) && { Vary: 'Accept-Encoding' }),
    };
    if (notModified(req.headers, etag, found.mtimeMs)) {
      res.writeHead(304, headers);
      return res.end();
    }
    res.writeHead(200, { ...headers, 'Content-Length': body ? body.length : found.size, ...(encoding && { 'Content-Encoding': encoding }) });
    if (req.method === 'HEAD') return res.end();
    if (body) return res.end(body);
    // pipeline closes the file when the client goes away or the read fails; pipe() would leak it.
    pipeline(createReadStream(found.file), res, (error) => error && error.code !== 'ERR_STREAM_PREMATURE_CLOSE' && console.error(error));
  })
  .listen(port, () => console.log(`web on :${port}`));

// As PID 1 in the container Node ignores SIGTERM by default: finish open requests, then exit, instead of being killed.
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(() => process.exit(0)).closeIdleConnections());
