/// <reference types="node" />
// Run: node --test src/utils/plan-tray.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PLAN_MAX, toggle } from './plan-tray.ts';

test('adds, removes and stops at the max', () => {
  assert.deepEqual(toggle([], 'a'), { list: ['a'], result: 'added' });
  assert.deepEqual(toggle(['a', 'b'], 'a'), { list: ['b'], result: 'removed' });
  const full = Array.from({ length: PLAN_MAX }, (_, i) => String(i));
  assert.deepEqual(toggle(full, 'x'), { list: full, result: 'full' });
  assert.equal(toggle(full, '0').result, 'removed');
});
