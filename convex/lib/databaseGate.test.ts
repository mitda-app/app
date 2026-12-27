// Run: node --test convex/lib/databaseGate.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { asked, COOKIE, sessionCookie } from './databaseGate.ts';

const T = 'abcdefghijklmnopqrstuv';
const ask = (uri?: string, cookie?: string) => asked(new Headers({ ...(uri && { 'x-forwarded-uri': uri }), ...(cookie && { cookie }) }));

test('nothing sent, nothing found', () => {
  assert.deepEqual(ask(), { link: null, session: null });
  assert.deepEqual(ask('/', 'other=1'), { link: null, session: null });
});

test('a link counts only at the root and in a token’s shape', () => {
  assert.equal(ask(`/?open=${T}`).link, T);
  assert.equal(ask(`/data?open=${T}`).link, null);
  assert.equal(ask('/?open=short').link, null);
  assert.equal(ask(`/?open=${T}%0d%0aX`).link, null);
});

test('the session is our cookie, not one that only ends or begins like it', () => {
  assert.equal(ask('/data', `a=b; ${COOKIE}=${T}; c=d`).session, T);
  assert.equal(ask('/data', `x${COOKIE}=${T}`).session, null);
  assert.equal(ask('/data', `${COOKIE}2=${T}`).session, null);
  assert.equal(ask('/data', `${COOKIE}=`).session, null);
});

test('the cookie is locked down and read back', () => {
  const cookie = sessionCookie(T);
  for (const part of ['Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/', 'Max-Age=3600']) assert.ok(cookie.includes(part), part);
  assert.equal(ask('/', cookie.split(';')[0]).session, T);
});
