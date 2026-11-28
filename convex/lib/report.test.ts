/// <reference types="node" />
// Run: node --test convex/lib/report.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkReport, NO_HOURS, NOT_HELD, reasonsFor, venueSees } from './report.ts';

test('reasons depend on the kind', () => {
  assert.deepEqual(reasonsFor('event'), ['cancelled', 'time', 'address', 'price', 'awareness', 'illegal']);
  assert.deepEqual(reasonsFor('place'), ['address', 'hours', 'price', 'awareness', 'illegal']);
  assert.throws(() => checkReport({ kind: 'place', reason: 'cancelled' }));
  assert.throws(() => checkReport({ kind: 'event', reason: 'nonsense' }));
  // The missing-hours notice is sent by the app, never picked in the form, and only about places.
  assert.deepEqual(checkReport({ kind: 'place', reason: NO_HOURS }), { note: undefined, email: undefined });
  assert.throws(() => checkReport({ kind: 'event', reason: NO_HOURS }));
});

test('the note is optional, trimmed and bounded', () => {
  assert.deepEqual(checkReport({ kind: 'event', reason: 'time', note: '  ' }), { note: undefined, email: undefined });
  assert.equal(checkReport({ kind: 'event', reason: 'time', note: ' 21 Uhr ' }).note, '21 Uhr');
  assert.throws(() => checkReport({ kind: 'event', reason: 'time', note: 'x'.repeat(501) }));
});

test('a DSA notice needs a written reason and takes a valid email', () => {
  assert.throws(() => checkReport({ kind: 'place', reason: 'illegal' }));
  assert.throws(() => checkReport({ kind: 'place', reason: 'illegal', note: 'weil', email: 'kein-mail' }));
  assert.deepEqual(checkReport({ kind: 'place', reason: 'illegal', note: 'weil', email: ' a@b.de ' }), { note: 'weil', email: 'a@b.de' });
});

test('an email is dropped from every other reason, and venues never see DSA notices', () => {
  assert.equal(checkReport({ kind: 'event', reason: 'price', email: 'a@b.de' }).email, undefined);
  assert.equal(venueSees('illegal'), false);
  assert.equal(venueSees('price'), true);
});

test('"Fand nicht statt" is sent by the morning-after card for either kind, and is not in the form', () => {
  assert.deepEqual(checkReport({ kind: 'event', reason: NOT_HELD }), { note: undefined, email: undefined });
  assert.deepEqual(checkReport({ kind: 'place', reason: NOT_HELD }), { note: undefined, email: undefined });
  assert.ok(!(reasonsFor('event') as string[]).includes(NOT_HELD));
});
