// For tests that run backend functions as they are (convex/*.test.ts): the functions as one bundle, and a small database
// in memory. It is no Convex: no transactions, no read limits, and an index only filters, its rows stay as inserted.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { build } from 'esbuild';

/** Who is signed in is the test's word: `ctx.me`. */
const SIGNED_IN = { '@convex-dev/auth/server': 'export const getAuthUserId = async (ctx) => ctx.me ?? null;' };

/** The exports of `contents` (paths as seen from convex/), ready to call with `fn._handler(ctx, args)`. `stubs`: import path → what a file in convex/ gets for it instead. */
export async function bundle(contents, stubs = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'convex-fake-'));
  after(() => rmSync(dir, { recursive: true, force: true }));
  const all = { ...SIGNED_IN, ...stubs };
  const convex = fileURLToPath(new URL('../../convex/', import.meta.url));
  await build({
    stdin: { contents, resolveDir: convex, loader: 'ts' },
    outfile: join(dir, 'fns.mjs'),
    bundle: true,
    format: 'esm',
    platform: 'node',
    logLevel: 'error',
    loader: { '.wasm': 'empty', '.ttf': 'empty' },
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
    plugins: [
      {
        name: 'stubs',
        setup(b) {
          b.onResolve({ filter: /.*/ }, (a) => (Object.hasOwn(all, a.path) && (a.path[0] !== '.' || join(a.resolveDir, '/') === convex) ? { path: a.path, namespace: 'stub' } : undefined));
          b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: all[a.path] }));
        },
      },
    ],
  });
  return import(pathToFileURL(join(dir, 'fns.mjs')).href);
}

// As Convex orders them: a field that is not there comes before every value.
const less = (a, b) => (a === undefined ? b !== undefined : b !== undefined && a < b);
const at = (row, field) => field.split('.').reduce((x, k) => x?.[k], row); // an index may be on a field of an object
const TESTS = { eq: (a, b) => a === b, lt: less, lte: (a, b) => a === b || less(a, b), gt: (a, b) => less(b, a), gte: (a, b) => a === b || less(b, a) };

/**
 * An empty database. `of(table)`: its rows themselves, to look at or change from a test; what `db` hands out are copies.
 * @returns {{ db: Record<string, any>, of: (table: string) => Record<string, any>[] }}
 */
export function world() {
  const tables = {};
  let n = 0;
  const of = (t) => (tables[t] ??= []);
  const tableOf = (id) => of(String(id).split('_')[0]);
  const find = (id) => tableOf(id).find((r) => r._id === id);
  const here = (id) => find(id) ?? assert.fail(`no document ${id}`);
  const copy = (r) => (r ? { ...r } : null);
  const query = (t) => {
    let rows = [...of(t)];
    const q = Object.fromEntries(Object.entries(TESTS).map(([name, ok]) => [name, (field, value) => ((rows = rows.filter((r) => ok(at(r, field), value))), q)]));
    const self = {
      withIndex: (_, f) => (f?.(q), self),
      filter: (f) => ((rows = rows.filter((r) => f({ field: (name) => r[name], eq: (a, b) => a === b, neq: (a, b) => a !== b }))), self),
      order: (o) => (o === 'desc' && rows.reverse(), self),
      take: async (k) => rows.slice(0, k).map(copy),
      collect: async () => rows.map(copy),
      paginate: async ({ cursor, numItems }) => {
        const to = Number(cursor ?? 0) + numItems;
        return { page: rows.slice(to - numItems, to).map(copy), isDone: to >= rows.length, continueCursor: String(to) };
      },
      first: async () => copy(rows[0]),
      unique: async () => (assert.ok(rows.length < 2, `${t}: more than one`), copy(rows[0])),
    };
    return self;
  };
  const db = {
    query,
    get: async (id) => copy(find(id)),
    insert: async (t, doc) => {
      const _id = `${t}_${++n}`;
      of(t).push({ _id, _creationTime: Date.now(), ...doc });
      return _id;
    },
    patch: async (id, p) => void Object.assign(here(id), p),
    delete: async (id) => void tableOf(id).splice(tableOf(id).indexOf(here(id)), 1),
    normalizeId: (t, id) => (id.startsWith(`${t}_`) ? id : null),
  };
  return { db, of };
}
