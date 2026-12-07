/// <reference types="node" />
// Run: node --test src/utils/account-language.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { accountLanguage } from './account-language.ts';

test('an account without a language takes the one the device shows, at sign-in', () => {
  assert.equal(accountLanguage(undefined, 'en', false), 'en');
  assert.equal(accountLanguage(undefined, 'de', false), 'de');
});

test('a device that only shows another language leaves the account alone', () => {
  // The phone is English, the web German: opening either changes nothing.
  assert.equal(accountLanguage('en', 'de', false), undefined);
  assert.equal(accountLanguage('de', 'en', false), undefined);
  assert.equal(accountLanguage('de', 'de', false), undefined);
});

test('picking a language in Einstellungen writes it', () => {
  assert.equal(accountLanguage('de', 'en', true), 'en');
  assert.equal(accountLanguage('en', 'de', true), 'de');
  assert.equal(accountLanguage('en', 'en', true), undefined); // already that one
});
