/// <reference types="node" />
// Run: node --test src/utils/flags-core.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { FlagKey } from '../../convex/lib/flags.ts';
import { exposed, goalsReached, parseAnswer, parseJson, parseSeen, readFlag, type Answer, type Read, type Specs } from './flags-core.ts';

const specs: Specs = {
  rel: { kind: 'release', default: false, owner: 't', about: 't', expires: '2099-01-01' },
  kill: { kind: 'kill', default: true, owner: 't', about: 't', expires: 'never' },
  exp: { kind: 'experiment', variants: ['a', 'b'], default: 'a', goals: ['search'], owner: 't', about: 't', expires: '2099-01-01' },
};
const k = (key: string) => key as FlagKey;
const answer = (values: Record<string, unknown>, experiments: string[] = []) => parseAnswer({ values, experiments }, specs)!;

test('a saved answer: unknown keys, wrong types and stray experiments are dropped; broken JSON is nothing', () => {
  assert.deepEqual(parseAnswer({ values: { rel: true, kill: 'no', exp: 'c', gone: true }, experiments: ['rel', 'exp', 'gone'] }, specs), {
    values: { rel: true },
    experiments: [],
  });
  assert.deepEqual(answer({ exp: 'b' }, ['exp']), { values: { exp: 'b' }, experiments: ['exp'] });
  assert.equal(parseAnswer(parseJson('{"values":'), specs), null);
  assert.equal(parseAnswer(parseJson(null), specs), null);
  assert.equal(parseAnswer({ values: [] }, specs), null);
});

test('release flags and experiments stay with the first value read; kill switches follow the live answer', () => {
  const frozen = new Map<FlagKey, Read>();
  const saved = answer({ rel: true, kill: true, exp: 'b' }, ['exp']);
  const live1 = answer({ rel: false, kill: false, exp: 'a' });
  assert.equal(readFlag(k('rel'), { snapshot: saved, live: null, overrides: {}, frozen }, specs).value, true);
  assert.deepEqual(readFlag(k('exp'), { snapshot: saved, live: null, overrides: {}, frozen }, specs), { value: 'b', inExperiment: true });
  const s = { snapshot: saved, live: live1, overrides: {}, frozen };
  assert.equal(readFlag(k('rel'), s, specs).value, true);
  assert.equal(readFlag(k('exp'), s, specs).value, 'b');
  assert.equal(readFlag(k('kill'), s, specs).value, false);
  assert.equal(readFlag(k('kill'), { ...s, live: null }, specs).value, true);
});

test('no saved answer: the live one if it is in, else the default, and then it holds', () => {
  const frozen = new Map<FlagKey, Read>();
  const none = { snapshot: null as Answer | null, overrides: {}, frozen };
  assert.equal(readFlag(k('rel'), { ...none, live: null }, specs).value, false);
  assert.equal(readFlag(k('rel'), { ...none, live: answer({ rel: true }) }, specs).value, false);
  assert.equal(readFlag(k('exp'), { ...none, live: answer({ exp: 'b' }, ['exp']) }, specs).value, 'b');
  assert.equal(readFlag(k('kill'), { ...none, live: null }, specs).value, true);
});

test('an override wins, live, and is never in an experiment', () => {
  const frozen = new Map<FlagKey, Read>();
  const s = { snapshot: answer({ exp: 'a' }, ['exp']), live: null, frozen };
  assert.equal(readFlag(k('exp'), { ...s, overrides: {} }, specs).value, 'a');
  assert.deepEqual(readFlag(k('exp'), { ...s, overrides: { [k('exp')]: 'b' } }, specs), { value: 'b', inExperiment: false, overridden: true });
  assert.equal(readFlag(k('exp'), { ...s, overrides: {} }, specs).value, 'a');
});

test('exposure counts once a UTC day per variant', () => {
  const day1 = exposed({}, k('exp'), 'a', '2026-12-01')!;
  assert.ok(day1);
  assert.equal(exposed(day1, k('exp'), 'a', '2026-12-01'), null);
  assert.ok(exposed(day1, k('exp'), 'a', '2026-12-02'));
  assert.ok(exposed(day1, k('exp'), 'b', '2026-12-01'));
});

test('a goal counts once a day for each experiment it belongs to', () => {
  const seen = parseSeen({ exp: { variant: 'b', day: '2026-12-01' }, rel: { variant: 'a', day: '2026-12-01' }, nope: 1 }, specs);
  assert.deepEqual(Object.keys(seen), ['exp']);
  const first = goalsReached(seen, 'search', '2026-12-02', specs);
  assert.deepEqual(first.steps, ['x:exp:b:search']);
  assert.deepEqual(goalsReached(first.next, 'search', '2026-12-02', specs).steps, []);
  assert.deepEqual(goalsReached(first.next, 'search', '2026-12-03', specs).steps, ['x:exp:b:search']);
  assert.deepEqual(goalsReached(seen, 'filter', '2026-12-02', specs).steps, []);
  // A new variant shown starts its goals afresh.
  const switched = exposed(first.next, k('exp'), 'a', '2026-12-02')!;
  assert.deepEqual(goalsReached(switched, 'search', '2026-12-02', specs).steps, ['x:exp:a:search']);
});
