/// <reference types="node" />
// Run: node --test src/utils/app-links.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hasStore, iosAppId, platformOf, referrerPlan, storeUrlFor } from './app-links.ts';

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const pixel = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

test('platform from the user agent', () => {
  assert.equal(platformOf(iphone), 'ios');
  assert.equal(platformOf(pixel), 'android');
  assert.equal(platformOf(mac), null);
  assert.equal(platformOf(''), null);
});

test('a phone needs its own store, a desktop takes either', () => {
  const onlyIos = { ios: 'https://apps.apple.com/de/app/mitda/id1234567890', android: undefined };
  assert.equal(hasStore('ios', onlyIos), true);
  assert.equal(hasStore('android', onlyIos), false);
  assert.equal(hasStore(null, onlyIos), true);
  assert.equal(hasStore(null, { ios: undefined, android: undefined }), false);
});

test('app id of an App Store link', () => {
  assert.equal(iosAppId('https://apps.apple.com/de/app/mitda/id1234567890?l=en'), '1234567890');
  assert.equal(iosAppId('https://example.com/app'), undefined);
  assert.equal(iosAppId(undefined), undefined);
});

test('a plan rides through Play, and only a plan', () => {
  const urls = { ios: 'https://apps.apple.com/de/app/mitda/id1234567890', android: 'https://play.google.com/store/apps/details?id=de.mitda.app' };
  assert.equal(storeUrlFor('android', 'abc_DEF-123', urls), `${urls.android}&referrer=v%3Dabc_DEF-123`);
  assert.equal(storeUrlFor('android', undefined, urls), urls.android);
  assert.equal(storeUrlFor('android', 'a b/../x', urls), urls.android);
  assert.equal(storeUrlFor('ios', 'abc_DEF-123', urls), urls.ios);
  assert.equal(storeUrlFor('android', 'abc_DEF-123', {}), undefined);
  assert.equal(referrerPlan('v=abc_DEF-123'), 'abc_DEF-123');
  assert.equal(referrerPlan('utm_source=google-play&utm_medium=organic'), undefined);
  assert.equal(referrerPlan('v=../../settings'), undefined);
  assert.equal(referrerPlan(null), undefined);
});
