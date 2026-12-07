/// <reference types="node" />
// Run: node --test convex/lib/signIns.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { emailKey, isRelay, linkTarget, providerOf, verifiedEmail } from './signIns.ts';

test('only a verified address counts', () => {
  assert.equal(verifiedEmail({ email: ' Lena@Example.com ', emailVerified: true }), 'Lena@Example.com');
  assert.equal(verifiedEmail({ email: 'lena@example.com', emailVerified: false }), undefined);
  assert.equal(verifiedEmail({ email: 'lena@example.com' }), undefined);
  assert.equal(verifiedEmail({ email: 'lena@example.com', emailVerified: 'true' }), undefined); // the callers turn Apple's string into a boolean
  assert.equal(verifiedEmail({ email: 'no address', emailVerified: true }), undefined);
  assert.equal(verifiedEmail({}), undefined); // the mail link's sign-in carries no profile
  assert.equal(verifiedEmail(null), undefined);
});

test('two spellings of one mailbox are one key', () => {
  assert.equal(emailKey(' Lena@Example.com'), emailKey('lena@example.COM'));
});

test("Apple's forwarding address is told apart", () => {
  assert.equal(isRelay('x7k2@privaterelay.appleid.com'), true);
  assert.equal(isRelay('X7K2@PrivateRelay.AppleID.com '), true);
  assert.equal(isRelay('lena@icloud.com'), false);
  assert.equal(isRelay('privaterelay.appleid.com@example.com'), false);
});

test('the native Apple sheet is the Apple account', () => {
  assert.equal(providerOf('appleNative'), 'apple');
  assert.equal(providerOf('apple'), 'apple');
  assert.equal(providerOf('google'), 'google');
  assert.equal(providerOf('emailMagicLink'), null);
});

test('an address links to its one account, never to one of two', () => {
  assert.equal(linkTarget([]), null);
  assert.equal(linkTarget(['a']), 'a');
  assert.equal(linkTarget(['a', 'a']), 'a'); // the same account under Apple and Google
  assert.equal(linkTarget(['a', 'b']), null);
});
