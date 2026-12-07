/// <reference types="node" />
// Run: node --test src/screens/redeem/fix.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { usableFix, within } from './fix.ts';

test('the newest position the server would still take, else none', () => {
  const now = 1_000_000;
  const old = { timestamp: now - 100_000 }; // past the 90 s the server's 2 minutes leave
  const card = { timestamp: now - 40_000 };
  const last = { timestamp: now - 10_000 };
  assert.equal(usableFix([card, last, old], now), last);
  assert.equal(usableFix([undefined, null, card], now), card);
  assert.equal(usableFix([old, null], now), undefined);
});

test('a promise that takes too long rejects with "timeout"', async () => {
  assert.equal(await within(Promise.resolve(1), 50), 1);
  await assert.rejects(within(new Promise(() => {}), 10), /timeout/);
});
