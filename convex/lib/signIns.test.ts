/// <reference types="node" />
// Run: node --test convex/lib/signIns.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { emailKey, isRelay, linkableEmail, linkTarget, methodOf, providerOf, verifiedEmail } from './signIns.ts';

test('only a verified address counts', () => {
  assert.equal(verifiedEmail({ email: ' Lena@Example.com ', emailVerified: true }), 'Lena@Example.com');
  assert.equal(verifiedEmail({ email: 'lena@example.com', emailVerified: false }), undefined);
  assert.equal(verifiedEmail({ email: 'lena@example.com' }), undefined);
  assert.equal(verifiedEmail({ email: 'lena@example.com', emailVerified: 'true' }), undefined); // the callers turn Apple's string into a boolean
  assert.equal(verifiedEmail({ email: 'no address', emailVerified: true }), undefined);
  assert.equal(verifiedEmail({}), undefined); // the mail link's sign-in carries no profile
  assert.equal(verifiedEmail(null), undefined);
});

test('Google links only on an address Google itself runs', () => {
  const p = (email: string, hostedDomain?: string) => ({ email, emailVerified: true, hostedDomain });
  assert.equal(linkableEmail('google', p('lena@gmail.com')), 'lena@gmail.com');
  assert.equal(linkableEmail('googleNative', p('info@bar.de', 'bar.de')), 'info@bar.de');
  assert.equal(linkableEmail('google', p('info@bar.de')), undefined); // whoever had this mailbox once
  assert.equal(linkableEmail('googleNative', p('x@gmail.com.evil.de')), undefined);
  assert.equal(linkableEmail('emailLink', p('info@bar.de')), 'info@bar.de'); // the mailbox was opened just now
  assert.equal(linkableEmail('google', { email: 'lena@gmail.com', emailVerified: false }), undefined);
});

test('two spellings of one mailbox are one key', () => {
  assert.equal(emailKey(' Lena@Example.com'), emailKey('lena@example.COM'));
  // "ü" composed and as "u" + combining dots: one provider sends one, the next the other.
  assert.notEqual('j\u00fcrgen@example.com', 'ju\u0308rgen@example.com');
  assert.equal(emailKey('J\u00fcrgen@example.com'), emailKey('ju\u0308rgen@Example.com'));
  assert.equal(emailKey('ju\u0308rgen@example.com'), 'j\u00fcrgen@example.com');
});

test('each way in is filed under one name', () => {
  assert.equal(methodOf('emailLink'), 'email');
  assert.equal(methodOf('appleNative'), 'apple');
  assert.equal(methodOf('google'), 'google');
  assert.equal(methodOf('emailMagicLink'), null); // the library's binding only sends the mail
  assert.equal(methodOf('anonymous'), null);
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
  assert.equal(providerOf('googleNative'), 'google');
  assert.equal(providerOf('emailMagicLink'), null);
});

test('an address links to its one account, never to one of two', () => {
  assert.equal(linkTarget([]), null);
  assert.equal(linkTarget(['a']), 'a');
  assert.equal(linkTarget(['a', 'a']), 'a'); // the same account under Apple and Google
  assert.equal(linkTarget(['a', 'b']), null);
});
