/// <reference types="node" />
// Run: node --test convex/lib/alerts.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { atLimit, bundle, eventAlerts, hoppers, mailBudget, sharedDevice, spike } from './alerts.ts';

const MIN = 60_000;

test('spike: above max(8, 3x usual) only', () => {
  assert.equal(spike('p', 'Bar', 8, [0, 0, 0, 0]), null);
  assert.match(spike('p', 'Bar', 9, [])!.title, /9 Einlösungen/);
  assert.equal(spike('p', 'Bar', 12, [4, 4, 4, 4]), null);
  const a = spike('p', 'Bar XY', 13, [4, 4, 4, 4])!;
  assert.equal(a.url, '/manage/admin/place/p');
  assert.match(a.body, /Bar XY/);
});

test('hoppers: 3 places within 30 min, not over 31 min', () => {
  const at = (userId: string, placeId: string, m: number) => ({ userId, placeId, at: m * MIN });
  assert.equal(hoppers([at('u', 'a', 0), at('u', 'b', 10), at('u', 'c', 30)]).length, 1);
  assert.equal(hoppers([at('u', 'a', 0), at('u', 'b', 10), at('u', 'c', 31)]).length, 0);
  assert.equal(hoppers([at('u', 'a', 0), at('u', 'a', 5), at('u', 'b', 10)]).length, 0);
  assert.equal(hoppers([at('u', 'a', 0), at('v', 'b', 1), at('w', 'c', 2)]).length, 0);
});

test('shared device from 3 accounts', () => {
  assert.equal(sharedDevice('k', 2), null);
  assert.equal(sharedDevice('k', 3)!.key, 'device:k');
});

test('security events', () => {
  const now = 100 * 3600_000;
  let i = 0;
  const e = (kind: string, more: object, ago = 0) => ({ _id: String(i++), kind, at: now - ago, ...more });
  const keys = (evs: ReturnType<typeof e>[]) => eventAlerts(evs, now, { p: 'Bar' }).map((a) => a.key).sort();
  assert.deepEqual(keys([e('location.mocked', { userId: 'u' }), e('location.mocked', { userId: 'u' })]), ['mocked:u']);
  assert.deepEqual(keys([e('location.suspect', { userId: 'u' })]), []);
  assert.deepEqual(keys([e('location.suspect', { userId: 'u' }), e('location.suspect', { userId: 'u' }, 25 * 3600_000)]), []);
  assert.deepEqual(keys([e('location.suspect', { userId: 'u' }), e('location.suspect', { userId: 'u' })]), ['suspect:u']);
  const venue = [e('location.weak', { placeId: 'p' }), e('location.suspect', { placeId: 'p' }), e('location.weak', { placeId: 'p' })];
  assert.deepEqual(keys(venue), ['venue:p']);
  assert.deepEqual(keys([1, 2, 3].map(() => e('attest.failed', { deviceKey: 'd' }))), ['attest:d']);
  assert.deepEqual(keys([1, 2, 3].map(() => e('attest.failed', { deviceKey: 'd' }, 2 * 3600_000))), []);
  assert.ok(keys(Array.from({ length: 10 }, (_, j) => e('attest.failed', { deviceKey: 'd' + j }))).includes('attest:all'));
  assert.equal(keys([e('ban.evaded', {}), e('ban.evaded', {})]).length, 2);
});

test('rate limits: only deal prefixes at their limit in an open window', () => {
  const now = 10 * 3600_000;
  const rows = [
    { key: 'redeem:u', count: 10, windowStart: now - MIN },
    { key: 'redeem:v', count: 9, windowStart: now - MIN },
    { key: 'activate:u', count: 20, windowStart: now - 3600_000 },
    { key: 'vote:x', count: 99, windowStart: now - MIN },
  ];
  assert.deepEqual(atLimit(rows, now).map((a) => a.key), ['limit:redeem:u']);
});

test('bundle: one alert as is, many as a count', () => {
  assert.equal(bundle([]), null);
  const a = { key: 'a', title: 'Auffällig: X', body: 'b', url: '/u' };
  assert.equal(bundle([a]), a);
  const many = bundle(Array.from({ length: 40 }, () => a))!;
  assert.equal(many.title, 'Auffällig: 40 Hinweise');
  assert.ok(many.body.length <= 160 && many.body.startsWith('X · X'));
});

test('mail budget: quiet below the share, one alert from there on', () => {
  assert.deepEqual(mailBudget(59, 60, 100), []);
  assert.deepEqual(mailBudget(60, 60, 100).map((a) => a.key), ['mail:day']);
});
