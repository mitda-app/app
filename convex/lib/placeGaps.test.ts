/// <reference types="node" />
// Run: node --test convex/lib/placeGaps.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EVENTS_ONLY, validHours } from './hours.ts';
import { foundComplete, placeGaps } from './placeGaps.ts';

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
  assert.deepEqual(placeGaps({ hours: EVENTS_ONLY, categories: ['bar'], tags: ['x'], imageHidden: true, description: 'x' }), []); // an answer, not a gap
  assert.equal(validHours({ week, unset: [1, 6] }), true);
  assert.equal(validHours({ week, unset: [0] }), false);
  assert.equal(validHours({ week, unset: [7] }), false);
});

test('a found place is complete with address, hours, picture and category; corrections win', () => {
  const spot = { address: 'Markt 1', category: 'bar', week, image: { url: 'https://x/y.jpg' } };
  assert.equal(foundComplete(spot), true);
  for (const key of ['address', 'category', 'week', 'image'] as const) assert.equal(foundComplete({ ...spot, [key]: undefined }), false, key);
  assert.equal(foundComplete({ ...spot, week: null }, { hours: { week } }), true);
  assert.equal(foundComplete(spot, { hours: null }), false);
  assert.equal(foundComplete(spot, { hours: { week, unset: [2] } }), false); // a weekday nobody answered
  assert.equal(foundComplete(spot, { categories: [] }), false);
});
