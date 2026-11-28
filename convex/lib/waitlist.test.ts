/// <reference types="node" />
// Run: node --test convex/lib/waitlist.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isEmail, newToken } from './waitlist.ts';

test('isEmail: plausible addresses only', () => {
  assert.ok(isEmail('lena@example.de'));
  assert.ok(isEmail('a.b+c@sub.example.com'));
  for (const bad of ['', 'lena', 'lena@', '@example.de', 'lena@example', 'le na@example.de', 'a@b.c', `${'a'.repeat(250)}@x.de`]) assert.equal(isEmail(bad), false, bad);
});

test('newToken: URL-safe, unique, fits planToken', () => {
  const a = newToken();
  assert.match(a, /^[\w-]{22}$/);
  assert.notEqual(a, newToken());
});
