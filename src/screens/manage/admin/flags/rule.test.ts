/// <reference types="node" />
// Run: node --test src/screens/manage/admin/flags/rule.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ruleProblem, type FlagRule, type FlagSpec } from '../../../../../convex/lib/flags.ts';
import { clean, draftOf, evenWeights, isOff, keyTitle, killRule, same } from './rule.ts';

const rel: FlagSpec = { kind: 'release', default: false, owner: 't', about: 't', expires: '2099-01-01' };
const kill: FlagSpec = { kind: 'kill', default: true, owner: 't', about: 't', expires: 'never' };
const exp = (variants: string[]): FlagSpec => ({ kind: 'experiment', variants, default: variants[0], goals: ['search'], owner: 't', about: 't', expires: '2099-01-01' });
const rule = (r: Partial<FlagRule>): FlagRule => ({ state: 'targeted', value: true, audience: {}, percent: 100, ...r });

test('even weights are whole numbers that sum to 100', () => {
  assert.deepEqual(evenWeights(exp(['a', 'b'])), { a: 50, b: 50 });
  assert.deepEqual(evenWeights(exp(['a', 'b', 'c'])), { a: 34, b: 33, c: 33 });
  assert.deepEqual(evenWeights(rel), {});
});

test('clean: no rule and the default state are both the build default', () => {
  assert.equal(clean(rel, null), null);
  assert.equal(clean(rel, rule({ state: 'default', audience: { cities: ['chemnitz'] }, percent: 20 })), null);
});

test('clean: "everyone" drops the audience it no longer uses', () => {
  assert.deepEqual(clean(rel, rule({ state: 'everyone', audience: { cities: ['chemnitz'] }, percent: 20 })), { state: 'everyone', value: true, audience: {}, percent: 100 });
});

test('same: order and empty lists do not make two rules differ', () => {
  const a = rule({ audience: { surfaces: ['web', 'ios'], cities: ['leipzig', 'chemnitz'] }, percent: 20 });
  const b = rule({ audience: { cities: ['chemnitz', 'leipzig'], surfaces: ['ios', 'web'], admins: false }, percent: 20 });
  assert.ok(same(rel, a, b));
  assert.ok(same(rel, rule({ audience: { cities: [] } }), rule({})));
  assert.ok(!same(rel, a, rule({ ...a, percent: 21 })));
  assert.ok(same(rel, null, rule({ state: 'default' })));
});

test('a draft of no rule is unchanged, and every mode of it is a valid rule', () => {
  for (const spec of [rel, kill, exp(['a', 'b'])]) {
    const draft = draftOf(spec, null);
    assert.ok(same(spec, null, draft));
    for (const state of ['targeted', 'everyone'] as const) {
      const next = clean(spec, { ...draft, state });
      assert.ok(next);
      assert.equal(ruleProblem(spec, next), null);
    }
  }
});

test('a release draft turns the flag on, a kill switch draft turns it off', () => {
  assert.equal(draftOf(rel, null).value, true);
  assert.equal(draftOf(kill, null).value, false);
});

test('kill switch: off only when everyone gets false', () => {
  assert.equal(isOff(kill, null), false);
  assert.equal(isOff(kill, killRule(kill, false)), true);
  assert.equal(isOff(kill, rule({ value: false, percent: 50 })), false);
  assert.equal(killRule(kill, true), null);
  assert.deepEqual(killRule(kill, false), { state: 'everyone', value: false, audience: {}, percent: 100 });
});

test('a key may wrap at its humps only', () => {
  assert.equal(keyTitle('heimwegLive'), 'heimweg​Live');
  assert.equal(keyTitle('search'), 'search');
});
