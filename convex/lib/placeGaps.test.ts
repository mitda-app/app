/// <reference types="node" />
// Run: node --test convex/lib/placeGaps.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { validHours } from './hours.ts';
import { placeGaps } from './placeGaps.ts';

const week = [[{ from: 1080, to: 60 }], [], [], [], [], [], []];

test('a bare place lacks everything; a full one nothing', () => {
  assert.deepEqual(placeGaps({ categories: [], tags: [] }).map((g) => g.key), ['hours', 'picture', 'categories', 'tags', 'description']);
  assert.deepEqual(placeGaps({ hours: { week }, categories: ['bar'], tags: ['student'], imageUrl: 'https://x/y.jpg', description: 'Kneipe' }), []);
  assert.deepEqual(placeGaps({ hours: { week }, categories: ['bar'], tags: ['student'], imageUrl: 'https://x/y.jpg', pendingChange: { description: 'Kneipe' } }), []);
});

test('unanswered weekdays are named; a hidden picture is an answer', () => {
  assert.deepEqual(placeGaps({ hours: { week, unset: [6, 2] }, categories: ['bar'], tags: ['x'], imageHidden: true, description: 'x' }), [{ key: 'hoursDays', days: [2, 6] }]);
});

test('validHours: an unanswered day has no times', () => {
  assert.equal(validHours({ week, unset: [1, 6] }), true);
  assert.equal(validHours({ week, unset: [0] }), false);
  assert.equal(validHours({ week, unset: [7] }), false);
});
