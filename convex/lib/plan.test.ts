/// <reference types="node" />
// Run: node --test convex/lib/plan.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkName, checkToken, newShareToken } from './plan.ts';

test('share tokens are url-safe, 22 chars and unique', () => {
  const tokens = new Set(Array.from({ length: 1000 }, newShareToken));
  assert.equal(tokens.size, 1000);
  for (const t of tokens) assert.match(t, /^[\w-]{22}$/);
});

test('names are trimmed and bounded', () => {
  assert.equal(checkName('  Lena   M. '), 'Lena M.');
  assert.throws(() => checkName('   '));
  assert.throws(() => checkName('x'.repeat(31)));
});

test('guest tokens must look like tokens', () => {
  const t = newShareToken();
  assert.equal(checkToken(t), t);
  assert.throws(() => checkToken('short'));
  assert.throws(() => checkToken('has spaces and is long enough'));
});
