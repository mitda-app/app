/// <reference types="node" />
// Run: node --test convex/lib/rateLimit.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { caller, clientIp, countersOf, ipHash, step } from './rateLimit.ts';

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
  // The token names the session; the auth component knows whose it is.
  const ctx = (subject: string | null, ip: string | null) => ({
    auth: { getUserIdentity: async () => (subject ? { subject } : null) },
    runQuery: async (_: unknown, { sessionId }: { sessionId: string }) => (sessionId === 'ended' ? null : { userId: 'u1' }),
    meta: { getRequestMetadata: async () => ({ ip }) },
  }) as unknown as Parameters<typeof caller>[0];
  assert.deepEqual(await caller(ctx('s1', '1.2.3.4')), { key: 'u1', user: true });
  assert.deepEqual(await caller(ctx('s2', '1.2.3.4')), { key: 'u1', user: true }); // signing in again is the same caller
  assert.equal((await caller(ctx('ended', '1.2.3.4'))).user, false);
  const a = await caller(ctx(null, '1.2.3.4'));
  assert.equal(a.user, false);
  assert.ok(a.key.startsWith('ip:') && !a.key.includes('1.2.3.4'));
  assert.notEqual(a.key, (await caller(ctx(null, '5.6.7.8'))).key);
});

test('counters: account alone; a guest by device, then the IP; no token, the IP only', async () => {
  const guest = { key: 'ip:abc', user: false };
  assert.deepEqual(await countersOf({ key: 'u1', user: true }, 'plan', 'tok', 20, 20, 1000), [{ key: 'plan:u1', limit: 20 }]);
  const [device, ip] = await countersOf(guest, 'plan', 'tok', 20, 20, 1000);
  assert.ok(device.key.startsWith('plan:g:') && !device.key.includes('tok') && device.limit === 20);
  assert.deepEqual(ip, { key: 'plan:ip:abc', limit: 1000 });
  assert.notEqual(device.key, (await countersOf(guest, 'plan', 'other', 20, 20, 1000))[0].key);
  assert.deepEqual(await countersOf(guest, 'plan', undefined, 20, 20, 1000), [{ key: 'plan:ip:abc', limit: 1000 }]);
});
