/// <reference types="node" />
// Run: node --test src/screens/manage/ago.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ago } from './ago.ts';

const MIN = 60_000;
const now = 1_800_000_000_000;

test('relative time steps from "now" to days, then gives up', () => {
  assert.deepEqual(ago(now - 59_000, now), { key: 'now', count: 0 });
  assert.deepEqual(ago(now - 5 * MIN, now), { key: 'minutes', count: 5 });
  assert.deepEqual(ago(now - 60 * MIN, now), { key: 'hours', count: 1 });
  assert.deepEqual(ago(now - 23 * 60 * MIN, now), { key: 'hours', count: 23 });
  assert.deepEqual(ago(now - 30 * 60 * MIN, now), { key: 'yesterday', count: 1 });
  assert.deepEqual(ago(now - 3 * 24 * 60 * MIN, now), { key: 'days', count: 3 });
  assert.equal(ago(now - 7 * 24 * 60 * MIN, now), null);
});

test('a notification from "the future" (device clock behind) reads as now', () => {
  assert.deepEqual(ago(now + 5 * MIN, now), { key: 'now', count: 0 });
});
