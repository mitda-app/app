// Serves the web app (`npx expo export -p web` → dist/) in production: docs/tech/ARCHITECTURE.md → "Web hosting".
// Files in dist/client are sent as they are; every other request (pages, the start-page middleware) goes to expo-server.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

// The package's ESM build has extensionless imports that plain Node cannot resolve; its CommonJS build works.
const { createRequestHandler } = createRequire(import.meta.url)('expo-server/adapter/http');

const dist = path.resolve(process.argv[2] ?? 'dist');
const client = path.join(dist, 'client');
const port = Number(process.env.PORT ?? 3000);

const TYPES = {
  '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8',
  '.json': 'application/json', '.map': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml',
};

const expo = createRequestHandler({ build: path.join(dist, 'server') });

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
  return info?.isFile() ? { file, size: info.size } : null;
}

http
  .createServer(async (req, res) => {
    const found = (req.method === 'GET' || req.method === 'HEAD') && (await staticFile(req.url));
    if (!found) {
      return expo(req, res, (error) => {
        console.error(error);
        res.statusCode = 500;
        res.end();
      });
    }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(found.file).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': found.size,
      // Bundles under _expo/static carry a content hash in their name; everything else may change between deploys.
      'Cache-Control': req.url.startsWith('/_expo/static/') ? 'public, max-age=31536000, immutable' : 'public, max-age=300',
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(found.file).pipe(res);
  })
  .listen(port, () => console.log(`web on :${port}`));
