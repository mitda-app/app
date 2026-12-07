/// <reference types="node" />
// Run: node --test src/utils/own-store.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { appStoreUrlIn, knownStoreUrl, playUrl } from './own-store.ts';

test('a build without store links still finds Play by its package id', () => {
  assert.equal(knownStoreUrl('android', 'de.mitda.app', {}), 'https://play.google.com/store/apps/details?id=de.mitda.app');
  assert.equal(knownStoreUrl('android', null, {}), undefined);
  assert.equal(playUrl('a b'), 'https://play.google.com/store/apps/details?id=a%20b');
});

test('the link the build was given wins', () => {
  assert.equal(knownStoreUrl('android', 'de.mitda.app', { android: 'https://play.example/x' }), 'https://play.example/x');
  assert.equal(knownStoreUrl('ios', 'de.mitda.app', { ios: 'https://apps.apple.com/de/app/mitda/id1' }), 'https://apps.apple.com/de/app/mitda/id1');
});

test('iOS has no link without its App Store number', () => {
  assert.equal(knownStoreUrl('ios', 'de.mitda.app', {}), undefined);
});

test("Apple's lookup: the page when listed, nothing otherwise", () => {
  assert.equal(appStoreUrlIn({ resultCount: 1, results: [{ trackViewUrl: 'https://apps.apple.com/de/app/mitda/id1234567890?uo=4' }] }), 'https://apps.apple.com/de/app/mitda/id1234567890?uo=4');
  assert.equal(appStoreUrlIn({ resultCount: 0, results: [] }), undefined);
  assert.equal(appStoreUrlIn({ results: [{ trackViewUrl: 'https://evil.example/app' }] }), undefined);
  assert.equal(appStoreUrlIn(null), undefined);
  assert.equal(appStoreUrlIn('nope'), undefined);
});
