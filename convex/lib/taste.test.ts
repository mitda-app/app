/// <reference types="node" />
// Run: node --test convex/lib/taste.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { TASTE_FULL, TASTE_HALF_LIFE, tasteOf, traitsOf } from './taste.ts';

const LIKED = 0.3; // rank(): from here a category counts as liked

test('tasteOf: nothing done, nothing learned', () => {
  assert.deepEqual(tasteOf([]), {});
  assert.deepEqual(tasteOf([{ signal: 'save', categories: [] }]), {});
});

test('tasteOf: one save or one follow is a hint, not a like', () => {
  const { quiz } = tasteOf([{ signal: 'save', categories: ['quiz'] }]);
  assert.ok(quiz > 0 && quiz < LIKED);
  assert.ok(tasteOf([{ signal: 'follow', categories: ['bar'] }]).bar < LIKED);
  assert.ok(tasteOf([{ signal: 'plan', categories: ['club'] }]).club < LIKED);
});

test('tasteOf: weights follow HYPE.md, repeated actions add up and stop at 1', () => {
  const save = { signal: 'save', categories: ['quiz'] } as const;
  assert.ok(tasteOf([save, save]).quiz >= LIKED);
  assert.equal(tasteOf(Array(TASTE_FULL / 2).fill(save)).quiz, 1);
  assert.equal(tasteOf(Array(50).fill(save)).quiz, 1);
  const one = (signal: 'redeem' | 'plan' | 'save' | 'follow' | 'vote') => tasteOf([{ signal, categories: ['x'] }]).x * TASTE_FULL;
  assert.deepEqual(['redeem', 'plan', 'save', 'follow', 'vote'].map((s) => Math.round(one(s as 'save'))), [5, 3, 2, 2, 1]);
});

test('tasteOf: an item counts for each of its categories, once', () => {
  const taste = tasteOf([
    { signal: 'redeem', categories: ['bar', 'karaoke'] },
    { signal: 'save', categories: ['bar', 'bar'] },
  ]);
  assert.deepEqual(Object.keys(taste).sort(), ['bar', 'karaoke']);
  assert.equal(taste.karaoke, 5 / TASTE_FULL);
  assert.equal(taste.bar, 7 / TASTE_FULL);
});

test('tasteOf: "War super" counts like a redemption, "Nicht meins" takes it back and never goes below 0', () => {
  const loved = { signal: 'super', categories: ['club'] } as const;
  const no = { signal: 'no', categories: ['club'] } as const;
  assert.equal(tasteOf([loved]).club, tasteOf([{ signal: 'redeem', categories: ['club'] }]).club);
  assert.ok(tasteOf([loved]).club >= LIKED);
  assert.equal(tasteOf([loved, no]).club, 0);
  assert.equal(tasteOf([no, no]).club, 0);
  // The order doesn't matter: the sum is cut, not each step.
  assert.equal(tasteOf([no, loved, loved]).club, tasteOf([loved, loved, no]).club);
});

test('traitsOf: price, in- or outdoors, tags and town as keys; "mixed" and an unset town say nothing', () => {
  assert.deepEqual(traitsOf({ priceLevel: 1, setting: 'outdoor', tags: ['student'], townId: 't1' }), ['price:1', 'setting:outdoor', 'tag:student', 'town:t1']);
  assert.deepEqual(traitsOf({ priceLevel: 2, setting: 'mixed', tags: [] }), ['price:2']);
  assert.deepEqual(traitsOf({ setting: 'indoor' }), ['setting:indoor']);
});

test('tasteOf: what they did a half-life ago counts half; a save has no date and stays', () => {
  const now = 10 * TASTE_HALF_LIFE;
  const plan = (at?: number) => tasteOf([{ signal: 'plan', categories: ['x'], at }], now).x;
  assert.ok(Math.abs(plan(now - TASTE_HALF_LIFE) - plan(now) / 2) < 1e-9);
  assert.equal(plan(undefined), plan(now));
  assert.equal(tasteOf([{ signal: 'plan', categories: ['x'], at: 0 }]).x, plan(now)); // without a clock nothing ages
});
