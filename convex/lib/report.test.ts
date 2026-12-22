/// <reference types="node" />
// Run: node --test convex/lib/report.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkReport, decisionMail, NAME_MAX, NO_HOURS, NOT_HELD, reasonsFor, venueSees } from './report.ts';

const NONE = { note: undefined, email: undefined, name: undefined, goodFaith: undefined };

test('reasons depend on the kind', () => {
  assert.deepEqual(reasonsFor('event'), ['cancelled', 'time', 'address', 'price', 'awareness', 'illegal']);
  assert.deepEqual(reasonsFor('place'), ['address', 'hours', 'price', 'awareness', 'illegal']);
  assert.throws(() => checkReport({ kind: 'place', reason: 'cancelled' }));
  assert.throws(() => checkReport({ kind: 'event', reason: 'nonsense' }));
  // The missing-hours notice is sent by the app, never picked in the form, and only about places.
  assert.deepEqual(checkReport({ kind: 'place', reason: NO_HOURS }), NONE);
  assert.throws(() => checkReport({ kind: 'event', reason: NO_HOURS }));
});

test('an invitation has its own reasons, the DSA notice among them', () => {
  assert.deepEqual(reasonsFor('gathering'), ['spam', 'offensive', 'unsafe', 'illegal']);
  assert.deepEqual(checkReport({ kind: 'gathering', reason: 'spam' }), NONE);
  assert.throws(() => checkReport({ kind: 'gathering', reason: 'time' }));
  assert.throws(() => checkReport({ kind: 'gathering', reason: NOT_HELD }));
  assert.throws(() => checkReport({ kind: 'gathering', reason: NO_HOURS }));
  assert.throws(() => checkReport({ kind: 'event', reason: 'spam' }));
  assert.equal(checkReport({ kind: 'gathering', reason: 'illegal', note: 'Hetze', email: 'a@b.de' }).email, 'a@b.de');
});

test('the note is optional, trimmed and bounded', () => {
  assert.deepEqual(checkReport({ kind: 'event', reason: 'time', note: '  ' }), NONE);
  assert.equal(checkReport({ kind: 'event', reason: 'time', note: ' 21 Uhr ' }).note, '21 Uhr');
  assert.throws(() => checkReport({ kind: 'event', reason: 'time', note: 'x'.repeat(501) }));
});

test('a DSA notice needs a written reason and takes a valid email', () => {
  assert.throws(() => checkReport({ kind: 'place', reason: 'illegal' }));
  assert.throws(() => checkReport({ kind: 'place', reason: 'illegal', note: 'weil', email: 'kein-mail' }));
  assert.deepEqual(checkReport({ kind: 'place', reason: 'illegal', note: 'weil', email: ' a@b.de ' }), { ...NONE, note: 'weil', email: 'a@b.de' });
});

test('an email is dropped from every other reason, and venues never see DSA notices', () => {
  assert.equal(checkReport({ kind: 'event', reason: 'price', email: 'a@b.de' }).email, undefined);
  assert.equal(venueSees('illegal'), false);
  assert.equal(venueSees('price'), true);
});

test('"Fand nicht statt" is sent by the morning-after card for either kind, and is not in the form', () => {
  assert.deepEqual(checkReport({ kind: 'event', reason: NOT_HELD }), NONE);
  assert.deepEqual(checkReport({ kind: 'place', reason: NOT_HELD }), NONE);
  assert.ok(!(reasonsFor('event') as string[]).includes(NOT_HELD));
});

test('a DSA notice may carry a name and the good-faith statement; other reasons never do', () => {
  const dsa = checkReport({ kind: 'event', reason: 'illegal', note: 'weil', name: ` ${'x'.repeat(NAME_MAX + 5)} `, goodFaith: true });
  assert.equal(dsa.name?.length, NAME_MAX);
  assert.equal(dsa.goodFaith, true);
  // Builds from before the statement send none: the notice still counts.
  assert.equal(checkReport({ kind: 'event', reason: 'illegal', note: 'weil' }).goodFaith, undefined);
  assert.deepEqual(checkReport({ kind: 'event', reason: 'price', name: 'Lena', goodFaith: true }), NONE);
});

test('the decision mail says what was decided, the reason if any, and how to object', () => {
  const { mail } = decisionMail('Quiznacht', 'kept', 'Der Text ist Satire.');
  assert.equal(mail.facts?.title, 'Quiznacht');
  assert.match(mail.facts!.rows[0][1], /keinen Verstoß/);
  assert.deepEqual(mail.facts!.rows[1], ['Begründung', 'Der Text ist Satire.']);
  assert.ok(mail.after?.some((l) => typeof l === 'string' && l.includes('Nicht einverstanden?')));
  assert.equal(decisionMail('Quiznacht', 'removed').mail.facts!.rows.length, 1);
  assert.deepEqual(decisionMail(undefined, 'removed').mail.facts!.rows[0], ['Eintrag', 'Gibt es nicht mehr']);
});
