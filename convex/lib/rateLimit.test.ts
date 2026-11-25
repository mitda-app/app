/// <reference types="node" />
// Run: node --test convex/lib/rateLimit.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clientIp, ipHash, step } from './rateLimit.ts';

test('fixed window allows `limit` hits, then blocks until the window ends', () => {
  let s = step(null, 0, 2, 1000);
  assert.deepEqual(s, { windowStart: 0, count: 1 });
  s = step(s, 10, 2, 1000);
  assert.deepEqual(s, { windowStart: 0, count: 2 });
  assert.equal(step(s, 20, 2, 1000), null);
  assert.deepEqual(step(s!, 1000, 2, 1000), { windowStart: 1000, count: 1 });
});

test('ip hash is salted and stable', async () => {
  assert.equal(await ipHash('1.2.3.4', 'a'), await ipHash('1.2.3.4', 'a'));
  assert.notEqual(await ipHash('1.2.3.4', 'a'), await ipHash('1.2.3.4', 'b'));
});

test('client ip takes the first forwarded hop', () => {
  assert.equal(clientIp(new Headers({ 'x-forwarded-for': '9.9.9.9, 10.0.0.1' })), '9.9.9.9');
  assert.equal(clientIp(new Headers()), 'unknown');
});
