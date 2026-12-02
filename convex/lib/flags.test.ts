/// <reference types="node" />
// Run: node --test convex/lib/flags.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  bucketOf,
  compare,
  experimentResults,
  FLAGS,
  inAudience,
  isExperimentStep,
  RETIRED,
  resolve,
  resolveWith,
  ruleProblem,
  versionNumber,
  type FlagRule,
  type FlagSpec,
  type Who,
} from './flags.ts';

const guest: Who = { account: false, admin: false, surface: 'ios', version: '1.40.0', city: 'chemnitz', unit: 'install-1' };
const rel: FlagSpec = { kind: 'release', default: false, owner: 't', about: 't', expires: '2099-01-01' };
const exp: FlagSpec = { kind: 'experiment', variants: ['a', 'b'], default: 'a', goals: ['search'], owner: 't', about: 't', expires: '2099-01-01' };
const rule = (r: Partial<FlagRule>): FlagRule => ({ state: 'targeted', value: true, audience: {}, percent: 100, ...r });
const units = Array.from({ length: 4000 }, (_, i) => `u${i}`);

test('no rule, a default rule or a broken rule: the build default', () => {
  assert.deepEqual(resolveWith('k', rel, null, guest), { value: false, inExperiment: false });
  assert.equal(resolveWith('k', rel, rule({ state: 'default' }), guest).value, false);
  assert.equal(resolveWith('k', rel, rule({ value: 'yes' }), guest).value, false);
  assert.equal(resolveWith('k', rel, rule({ percent: 140 }), guest).value, false);
  assert.equal(resolveWith('k', rel, rule({ audience: { minVersion: '1.x' } }), guest).value, false);
});

test('everyone ignores the audience', () => {
  assert.equal(resolveWith('k', rel, rule({ state: 'everyone', audience: { admins: true }, percent: 0 }), guest).value, true);
});

test('audience: account, admins, surface, city, version', () => {
  assert.equal(inAudience('k', rule({ audience: { account: 'yes' } }), guest), false);
  assert.equal(inAudience('k', rule({ audience: { account: 'no' } }), guest), true);
  assert.equal(inAudience('k', rule({ audience: { admins: true } }), guest), false);
  assert.equal(inAudience('k', rule({ audience: { surfaces: ['android', 'web'] } }), guest), false);
  assert.equal(inAudience('k', rule({ audience: { surfaces: ['ios'] } }), guest), true);
  assert.equal(inAudience('k', rule({ audience: { cities: ['leipzig'] } }), guest), false);
  assert.equal(inAudience('k', rule({ audience: { minVersion: '1.40.0' } }), guest), true);
  assert.equal(inAudience('k', rule({ audience: { minVersion: '1.40.1' } }), guest), false);
  assert.equal(inAudience('k', rule({ audience: { maxVersion: '1.9.99' } }), guest), false);
  assert.equal(inAudience('k', rule({ audience: { minVersion: '1.0.0' } }), { ...guest, version: 'unknown' }), false);
});

test('lenient: unknown facts pass, known ones still count', () => {
  const server: Who = { account: true, admin: false, unit: 'user-1' };
  const r = rule({ audience: { surfaces: ['android'], cities: ['leipzig'], minVersion: '9.0.0' } });
  assert.equal(inAudience('k', r, server), false);
  assert.equal(inAudience('k', r, server, true), true);
  assert.equal(inAudience('k', rule({ audience: { account: 'no' } }), server, true), false);
  assert.equal(inAudience('k', rule({ percent: 10 }), { account: false, admin: false }, true), true);
});

test('versions compare as numbers', () => {
  assert.ok(versionNumber('1.10.0')! > versionNumber('1.9.9')!);
  assert.equal(versionNumber('1.2'), null);
});

test('buckets are stable and spread', () => {
  assert.equal(bucketOf('dealClaims:u1'), bucketOf('dealClaims:u1'));
  const low = units.filter((u) => bucketOf('k:' + u) < 2500).length;
  assert.ok(low > 900 && low < 1100, `25 % bucket got ${low} of 4000`);
});

test('raising the percent only adds people', () => {
  const inAt = (p: number) => new Set(units.filter((u) => inAudience('k', rule({ percent: p }), { ...guest, unit: u })));
  const ten = inAt(10);
  const fifty = inAt(50);
  for (const u of ten) assert.ok(fifty.has(u));
  assert.equal(inAt(0).size, 0);
  assert.equal(inAt(100).size, units.length);
});

test('two flags at 10 % pick different people', () => {
  const a = units.filter((u) => bucketOf('a:' + u) < 1000);
  const both = a.filter((u) => bucketOf('b:' + u) < 1000).length;
  assert.ok(both < 100, `overlap ${both}`); // independent: about 1 % of 4000
});

test('no unit: outside a percent below 100', () => {
  assert.equal(inAudience('k', rule({ percent: 99 }), { ...guest, unit: undefined }), false);
});

test('experiment: weights split, outside the audience the default and no exposure', () => {
  const r = rule({ value: undefined, weights: { a: 50, b: 50 } });
  const got = units.map((u) => resolveWith('k', exp, r, { ...guest, unit: u }));
  const b = got.filter((x) => x.value === 'b').length;
  assert.ok(b > 1800 && b < 2200, `b got ${b}`);
  assert.ok(got.every((x) => x.inExperiment));
  // The split does not follow the percent's bucket: inside 20 % it is still about half and half.
  const r20 = { ...r, percent: 20 };
  const inside = units.map((u) => resolveWith('k', exp, r20, { ...guest, unit: u })).filter((x) => x.inExperiment);
  const b20 = inside.filter((x) => x.value === 'b').length / inside.length;
  assert.ok(b20 > 0.4 && b20 < 0.6, `b share ${b20}`);
  assert.deepEqual(resolveWith('k', exp, { ...r, audience: { admins: true } }, guest), { value: 'a', inExperiment: false });
});

test('experiment rules: weights must name its variants and sum to 100; everyone needs a variant', () => {
  assert.equal(ruleProblem(exp, rule({ weights: { a: 50, b: 40 } })), 'weights');
  assert.equal(ruleProblem(exp, rule({ weights: { a: 50, c: 50 } })), 'weights');
  assert.equal(ruleProblem(exp, rule({ weights: { a: 100 } })), 'weights');
  assert.equal(ruleProblem(exp, rule({ weights: { a: 30, b: 70 } })), null);
  assert.equal(ruleProblem(exp, rule({ state: 'everyone', value: 'b' })), null);
  assert.equal(ruleProblem(exp, rule({ state: 'everyone', value: 'z' })), 'value');
});

test('results and the z-test', () => {
  const rows = [
    { step: 'x:k:a:seen', count: 300 },
    { step: 'x:k:a:seen', count: 200 },
    { step: 'x:k:a:search', count: 50 },
    { step: 'x:k:b:seen', count: 500 },
    { step: 'x:k:b:search', count: 80 },
    { step: 'x:k:b:other', count: 999 },
  ];
  const [a, b] = experimentResults('k', exp, rows);
  assert.deepEqual(a, { variant: 'a', seen: 500, goals: 50, rate: 0.1 });
  assert.equal(b.goals, 80);
  assert.equal(compare(a, b, 600), null);
  const c = compare(a, b, 300)!;
  assert.ok(Math.abs(c.diff - 0.06) < 1e-9);
  assert.equal(c.significant, true); // z ≈ 3.4
  assert.equal(compare(a, { ...a, variant: 'b' }, 300)!.significant, false);
});

test('experiment steps: only real experiments, variants and goals', () => {
  assert.equal(isExperimentStep('x:dealClaims:a:seen'), false); // a kill switch
  assert.equal(isExperimentStep('x:nope:a:seen'), false);
  assert.equal(isExperimentStep('use_search'), false);
});

test('registry: every flag is valid, kill switches only may never expire, no retired key is back', () => {
  for (const [key, spec] of Object.entries(FLAGS) as [string, FlagSpec][]) {
    assert.ok(spec.owner && spec.about, key);
    assert.ok(spec.expires === 'never' ? spec.kind === 'kill' : /^\d{4}-\d{2}-\d{2}$/.test(spec.expires), key);
    assert.ok(!RETIRED.includes(key), key);
    if (spec.kind === 'experiment') assert.ok(spec.variants.includes(spec.default), key);
  }
});

test('resolve on the real registry', () => {
  assert.equal(resolve('dealClaims', null, guest).value, true);
  assert.equal(resolve('dealClaims', rule({ state: 'everyone', value: false }), guest).value, false);
});
