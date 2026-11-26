/// <reference types="node" />
// Run: node --test convex/lib/authReturn.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { appReturnUrl } from './authReturn.ts';

const q = (s: string) => new URLSearchParams(s);

test('hands the code to the app scheme by default', () => {
  assert.equal(appReturnUrl(q('convexAuthCode=abc'), false), 'mitda://auth/app?convexAuthCode=abc');
});

test('Expo Go return only in development', () => {
  const to = encodeURIComponent('exp://192.168.0.2:8081/--/auth/app');
  assert.equal(appReturnUrl(q(`to=${to}&convexAuthCode=abc`), true), 'exp://192.168.0.2:8081/--/auth/app?convexAuthCode=abc');
  assert.equal(appReturnUrl(q(`to=${to}&convexAuthCode=abc`), false), 'mitda://auth/app?convexAuthCode=abc');
});

test('never sends the code to a web address', () => {
  assert.equal(appReturnUrl(q('to=https%3A%2F%2Fevil.example&convexAuthCode=abc'), true), 'mitda://auth/app?convexAuthCode=abc');
});
