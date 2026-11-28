/// <reference types="node" />
// Run: node --test convex/lib/rateLimit.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { caller, clientIp, ipHash, step } from './rateLimit.ts';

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

test('client ip takes the hop our proxy appended, not what the client sent', () => {
  assert.equal(clientIp(new Headers({ 'x-forwarded-for': '6.6.6.6, 9.9.9.9' })), '9.9.9.9');
  assert.equal(clientIp(new Headers({ 'x-forwarded-for': '9.9.9.9' })), '9.9.9.9');
  assert.equal(clientIp(new Headers({ 'x-real-ip': ' 8.8.8.8 ' })), '8.8.8.8');
  assert.equal(clientIp(new Headers()), 'unknown');
});

test('caller is the account when signed in, else the hashed request ip', async () => {
  const ctx = (subject: string | null, ip: string | null) => ({
    auth: { getUserIdentity: async () => (subject ? { subject } : null) },
    meta: { getRequestMetadata: async () => ({ ip }) },
  }) as unknown as Parameters<typeof caller>[0];
  assert.deepEqual(await caller(ctx('u1|s1', '1.2.3.4')), { key: 'u1', user: true });
  const a = await caller(ctx(null, '1.2.3.4'));
  assert.equal(a.user, false);
  assert.ok(a.key.startsWith('ip:') && !a.key.includes('1.2.3.4'));
  assert.notEqual(a.key, (await caller(ctx(null, '5.6.7.8'))).key);
});
