/// <reference types="node" />
// Run: node --test src/utils/pull.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EAGER_PULLS, EAGER_WINDOW_MS, pull } from './pull.ts';

test('only rapid pulls count as eager', () => {
  let times: number[] = [];
  for (let i = 0; i < EAGER_PULLS - 1; i++) {
    const r = pull(times, i * 1000);
    assert.equal(r.eager, false);
    times = r.times;
  }
  assert.equal(pull(times, 4000).eager, true);
  // The same pull after the window has passed starts over.
  assert.deepEqual(pull(times, EAGER_WINDOW_MS + 5000), { times: [EAGER_WINDOW_MS + 5000], eager: false });
});
