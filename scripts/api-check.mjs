// Warns before a Convex deploy breaks older app builds: compares the public functions (queries, mutations, actions)
// and HTTP routes of the local convex/ code with convex/api-baseline.json, without deploying.
//   node scripts/api-check.mjs          compare, exit 1 on breaking changes (unless MIN_API_LEVEL was raised)
//   node scripts/api-check.mjs --save   write the baseline from the current code
// shortcut: return validators are not compared; add them when clients start relying on `returns`.
import { build } from 'esbuild';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

import { diffApi, diffRoutes } from './api-diff.mjs';

const root = join(import.meta.dirname, '..', 'convex');
const sourceUrl = pathToFileURL(join(root, 'index.js')).href;
const baselinePath = join(root, 'api-baseline.json');
// System vars the Convex runtime always sets; some modules read them at import.
process.env.CONVEX_CLOUD_URL ||= 'http://127.0.0.1:3210';
process.env.CONVEX_SITE_URL ||= 'http://127.0.0.1:3211';

// The modules Convex pushes, same filter as its CLI (convex/dist/esm/bundler): skips _generated, dotfiles,
// schema and any name with more than one dot (tests, *.config.ts, *.generated.ts).
const entries = readdirSync(root, { recursive: true })
  .map((f) => f.replaceAll('\\', '/'))
  .filter((f) => {
    const base = f.split('/').pop();
    return /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(f) && !f.startsWith('_generated/') && !base.startsWith('.') &&
      !/^schema\.(ts|js)$/.test(base) && base.split('.').length === 2;
  });

async function currentApi() {
  const out = mkdtempSync(join(tmpdir(), 'api-check-'));
  try {
    await build({
      absWorkingDir: root,
      entryPoints: entries,
      outdir: out,
      outbase: root,
      bundle: true,
      splitting: true,
      format: 'esm',
      platform: 'node',
      outExtension: { '.js': '.mjs' },
      jsx: 'automatic',
      logLevel: 'error',
      // The bundle runs from tmp: resolve require() and import.meta.url lookups (card.tsx's wasm) from convex/ instead.
      define: { 'import.meta.url': JSON.stringify(sourceUrl) },
      banner: { js: `import { createRequire as __cr } from 'node:module'; const require = __cr(${JSON.stringify(sourceUrl)});` },
    });
    const functions = {};
    const routes = [];
    let minApiLevel;
    for (const entry of entries) {
      const name = entry.replace(/\.(ts|tsx|js)$/, '');
      const file = pathToFileURL(join(out, `${name}.mjs`)).href;
      let mod;
      try {
        mod = await import(file);
      } catch (e) {
        throw new Error(`cannot load convex/${entry}: ${e.message}`);
      }
      if (name === 'lib/compat') minApiLevel = mod.MIN_API_LEVEL;
      // convex/http.ts: released builds and links out there call these paths (a prefix route ends in '/').
      if (name === 'http' && mod.default?.isRouter) routes.push(...mod.default.getRoutes().map(([path, method]) => `${method} ${path}`));
      for (const [exp, fn] of Object.entries(mod)) {
        if (typeof fn !== 'function' || !fn.isPublic || fn.isHttp) continue;
        const type = fn.isQuery ? 'query' : fn.isMutation ? 'mutation' : 'action';
        functions[`${name}:${exp}`] = { type, args: JSON.parse(fn.exportArgs()) };
      }
    }
    if (!Number.isInteger(minApiLevel)) throw new Error('convex/lib/compat.ts must export an integer MIN_API_LEVEL');
    if (!routes.length) throw new Error('convex/http.ts must export its httpRouter as default');
    return { minApiLevel, functions, routes: routes.sort() };
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

const sorted = (o) =>
  Array.isArray(o) ? o.map(sorted)
  : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sorted(o[k])]))
  : o;

// Sorted so --save writes stable diffs and comparisons ignore key order.
const current = sorted(await currentApi());
const count = Object.keys(current.functions).length;

if (process.argv.includes('--save')) {
  writeFileSync(baselinePath, JSON.stringify(current, null, 2) + '\n');
  console.log(`api-check: saved ${count} public functions at minApiLevel ${current.minApiLevel} to ${relative(process.cwd(), baselinePath)}`);
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
const { breaking, info } = diffApi(baseline.functions, current.functions);
const routes = diffRoutes(baseline.routes ?? [], current.routes);
breaking.push(...routes.breaking);
info.push(...routes.info);
for (const line of info) console.log(`  info: ${line}`);
const allowed = current.minApiLevel > baseline.minApiLevel;
for (const line of breaking) console.log(`  ${allowed ? 'allowed' : 'BREAKING'}: ${line}`);
if (breaking.length && !allowed) {
  console.error(
    `api-check: ${breaking.length} breaking change(s) for older app builds. Keep the old shape, or bump API_LEVEL and ` +
      `raise MIN_API_LEVEL in convex/lib/compat.ts (older builds then show the update screen), then run npm run api:save.`,
  );
  process.exit(1);
}
console.log(
  `api-check: ok, ${count} public functions` +
    (breaking.length ? ` (${breaking.length} breaking change(s) allowed by MIN_API_LEVEL ${current.minApiLevel}; run npm run api:save after deploying)` : ''),
);
