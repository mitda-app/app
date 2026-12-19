/// <reference types="node" />
// Run: node --test convex/lib/pushWire.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fcmGone, isNativeToken, isPushToken, nativeRequest } from './pushWire.ts';

const HEX = 'a1'.repeat(32);
const FCM = 'dQw4w9WgXcQ:APA91bHun4MxP5egoKMwt2KZFBaFUH-1RYqx_w9kL7b3';

test('tokens: Expo from older builds, the device own token from newer ones', () => {
  for (const t of ['ExponentPushToken[abc]', 'ExpoPushToken[abc]', `apns:${HEX}`, `fcm:${FCM}`]) assert.ok(isPushToken(t), t);
  for (const t of ['', 'abc', 'ExponentPushToken[]', 'apns:xyz', `apns:${HEX}g`, 'fcm:short', `fcm:${FCM}/x`, HEX]) assert.ok(!isPushToken(t), t);
  assert.ok(!isNativeToken('ExponentPushToken[abc]'));
  assert.equal(nativeRequest({ to: 'ExponentPushToken[abc]', title: 'x' }), null);
});

test('APNs: an alert keeps the data under `body`, where expo-notifications reads content.data', () => {
  const r = nativeRequest({ to: `apns:${HEX}`, title: 'T', body: 'B', data: { url: '/e/1' }, sound: 'default', priority: 'high' })!;
  assert.deepEqual({ ...r, body: JSON.parse(r.body) }, {
    to: `apns:${HEX}`,
    device: HEX,
    pushType: 'alert',
    priority: '10',
    body: { aps: { alert: { title: 'T', body: 'B' }, sound: 'default' }, body: { url: '/e/1' } },
  });
});

test('APNs: data-only is a background push at priority 5', () => {
  const r = nativeRequest({ to: `apns:${HEX}`, data: { type: 'crew', out: '[]' }, _contentAvailable: true, priority: 'high' })!;
  assert.equal(r.pushType, 'background');
  assert.equal(r.priority, '5');
  assert.deepEqual(JSON.parse(r.body), { aps: { 'content-available': 1 }, body: { type: 'crew', out: '[]' } });
});

test('FCM: data-only message in the relay shape (title, message, channelId, body as JSON), priority HIGH', () => {
  const alert = nativeRequest({ to: `fcm:${FCM}`, title: 'T', body: 'B', data: { url: '/e/1' }, channelId: 'plans', sound: 'default' })!;
  assert.equal(alert.pushType, undefined);
  assert.equal(alert.device, FCM);
  assert.deepEqual(JSON.parse(alert.body), {
    message: { token: FCM, android: { priority: 'HIGH' }, data: { title: 'T', message: 'B', channelId: 'plans', body: '{"url":"/e/1"}' } },
  });
  const state = { leaveAt: 1, status: 'ok' };
  const data = nativeRequest({ to: `fcm:${FCM}`, data: { type: 'heimweg', state, target: '/e/1' }, priority: 'high' })!;
  const msg = JSON.parse(data.body).message;
  // Only the JSON string: the app's task reads it as `dataString` (src/live/heimweg-core.ts pushData).
  assert.deepEqual(Object.keys(msg.data), ['body']);
  assert.deepEqual(JSON.parse(msg.data.body), { type: 'heimweg', state, target: '/e/1' });
});

test('FCM gone: 404 or UNREGISTERED, not other errors', () => {
  assert.ok(fcmGone(404, ''));
  assert.ok(fcmGone(400, '{"error":{"details":[{"errorCode":"UNREGISTERED"}]}}'));
  assert.ok(!fcmGone(400, '{"error":{"status":"INVALID_ARGUMENT"}}'));
  assert.ok(!fcmGone(500, ''));
});
