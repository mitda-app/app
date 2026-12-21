// Run: node --test scripts/flags-check.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { baselineOf, baselineProblems, readProblems, readsIn, registryProblems, unsavedProblems } from './flags-check.mjs';

const base = { owner: 'felix', about: 'x' };
const kill = { ...base, kind: 'kill', default: true, expires: 'never' };
const release = (expires) => ({ ...base, kind: 'release', default: false, expires });

test('registry fields and kinds', () => {
  const { errors } = registryProblems(
    {
      ok: kill,
      noOwner: { ...kill, owner: '' },
      noAbout: { kind: 'kill', default: true, owner: 'felix', expires: 'never' },
      noExpiry: { ...release('2027-01-01'), expires: undefined },
      badDate: release('2027-02-30'),
      neverRelease: release('never'),
      oneVariant: { ...base, kind: 'experiment', variants: ['a'], default: 'a', expires: '2027-06-01' },
      badDefault: { ...base, kind: 'experiment', variants: ['a', 'b'], default: 'c', expires: '2027-06-01' },
      goodExp: { ...base, kind: 'experiment', variants: ['a', 'b'], default: 'b', expires: '2027-06-01' },
      retiredToo: kill,
    },
    ['retiredToo'],
    '2026-12-02',
  );
  const about = (key) => errors.filter((e) => e.includes(`'${key}'`));
  assert.equal(about('ok').length, 0);
  assert.equal(about('goodExp').length, 0);
  assert.match(about('noOwner')[0], /no owner/);
  assert.match(about('noAbout')[0], /no about/);
  assert.match(about('noExpiry')[0], /no expires/);
  assert.match(about('badDate')[0], /YYYY-MM-DD/);
  assert.match(about('neverRelease')[0], /only kill switches/);
  assert.match(about('oneVariant')[0], /at least 2/);
  assert.match(about('badDefault')[0], /not one of its variants/);
  assert.match(about('retiredToo')[0], /also in RETIRED/);
  assert.equal(errors.length, 8);
});

test('expiry: warn 14 days either side, fail after the grace', () => {
  const at = (expires) => registryProblems({ f: release(expires) }, [], '2026-12-02');
  assert.deepEqual(at('2027-01-01'), { errors: [], warnings: [] });
  assert.equal(at('2026-12-16').warnings.length, 1); // in 14 days
  assert.equal(at('2026-12-02').warnings.length, 1); // today
  assert.equal(at('2026-11-18').warnings.length, 1); // 14 days past: last day of grace
  assert.equal(at('2026-11-18').errors.length, 0);
  assert.equal(at('2026-11-17').errors.length, 1); // 15 days past
  assert.equal(at('2026-11-17').warnings.length, 0);
});

test('reads in source', () => {
  const src = [
    "const on = useFlag('a');",
    'const v = useVariant("b");',
    "if (!(await flagOn(ctx, 'c'))) throw x;",
    'await variantOf({ db: f(1, 2) }, `d`);',
    'useFlag(key);',
    'useFlag(`e${x}`);',
    "// useFlag('commented')",
    "/* flagOn(ctx, 'blocked') */ const url = 'https://x.y'; ",
    'export async function flagOn(ctx: QueryCtx, key: FlagKey) {}',
    'export function useFlag(key: FlagKey) {}',
  ].join('\n');
  assert.deepEqual(readsIn(src), [
    { fn: 'useFlag', key: 'a', line: 1 },
    { fn: 'useVariant', key: 'b', line: 2 },
    { fn: 'flagOn', key: 'c', line: 3 },
    { fn: 'variantOf', key: 'd', line: 4 },
    { fn: 'useFlag', key: null, line: 5 },
    { fn: 'useFlag', key: null, line: 6 },
  ]);
  assert.deepEqual(readsIn("flagOn(\n  ctx,\n  'multi',\n)"), [{ fn: 'flagOn', key: 'multi', line: 1 }]);
});

test('reads against the registry', () => {
  const flags = { live: kill, unread: kill };
  const errors = readProblems(flags, ['old'], [
    { file: 'src/a.tsx', fn: 'useFlag', key: 'live', line: 1 },
    { file: 'src/a.tsx', fn: 'useFlag', key: 'typo', line: 2 },
    { file: 'src/a.tsx', fn: 'useFlag', key: 'old', line: 3 },
    { file: 'src/a.tsx', fn: 'useFlag', key: null, line: 4 },
    { file: 'convex/flags.ts', fn: 'flagOn', key: null, line: 5 }, // the definer forwards its typed key
  ]);
  assert.equal(errors.length, 4);
  assert.match(errors[0], /src\/a\.tsx:2: useFlag\('typo'\).*not in FLAGS/);
  assert.match(errors[1], /retired flag/);
  assert.match(errors[2], /src\/a\.tsx:4.*string literal/);
  assert.match(errors[3], /'unread' is never read/);
});

test('baseline: removed without retiring, kind changed', () => {
  const flags = { kept: kill, changed: release('2027-01-01') };
  const errors = baselineProblems({ kept: 'kill', changed: 'kill', retired: 'release', gone: 'release' }, flags, ['retired']);
  assert.equal(errors.length, 2);
  assert.match(errors[0], /'changed' was a kill flag and is now release/);
  assert.match(errors[1], /'gone' is gone but not in RETIRED/);
  assert.deepEqual(Object.keys(baselineOf({ b: kill, a: kill })), ['a', 'b']);
  assert.deepEqual(baselineOf({ a: kill }), { a: 'kill' });
});

test('baseline drift: a registry key the baseline lacks fails until saved', () => {
  const flags = { saved: kill, fresh: kill };
  const errors = unsavedProblems({ saved: 'kill' }, flags);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /'fresh' is not in the baseline: run npm run flags:save/);
  assert.deepEqual(unsavedProblems(baselineOf(flags), flags), []);
});
