/// <reference types="node" />
// Run: node --test convex/lib/worth.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULTS, OPT_IN, stopOf, withOptIn } from './aiCost.ts';
import { invitationItem, obviousWorth, readWorth, requestItem } from './worth.ts';

test('an invitation goes without its home address, host or contact, and without numbers in its words', () => {
  const g = {
    ...{ title: 'Spieleabend', note: 'Ruf an: 0171 2345678 oder schreib an anna@example.de', category: 'games', startsAt: Date.UTC(2027, 0, 8, 18) },
    ...{ where: { kind: 'home', address: 'Zietenstraße 12, 09130 Chemnitz' }, hostName: 'Anna', publishRequest: { district: 'Sonnenberg', maxGuests: 6, adultsOnly: false, contact: { name: 'Anna', email: 'anna@example.de' } } },
  };
  const sent = JSON.stringify(invitationItem(g));
  for (const secret of ['Zieten', 'Anna', 'anna@', '2345678']) assert.ok(!sent.includes(secret), secret);
  assert.match(sent, /at the host's home/);
  assert.match(sent, /Sonnenberg/);
});

test('a request goes without who sent it', () => {
  const sent = JSON.stringify(requestItem({ venueName: 'Kellerbar', address: 'Brückenstraße 1', category: 'bar', message: 'Meldet euch: 0371 123456', ...{ contactName: 'Max', contact: 'max@example.de' } } as Parameters<typeof requestItem>[0]));
  for (const secret of ['Max', 'max@', '123456']) assert.ok(!sent.includes(secret), secret);
  assert.ok(!JSON.stringify(requestItem({ venueName: 'Fachschaft', address: 'Zuhause 3', noPlace: true })).includes('Zuhause'));
});

test('a test entry is code\'s to see', () => {
  assert.equal(obviousWorth({ kind: 'event', title: 'Test' })?.doubt, 'fake');
  assert.equal(obviousWorth({ kind: 'event', title: 'Testosteron Live' }), null);
});

test('an answer: "fine, I guess" is no yes; a word outside the list is no answer', () => {
  assert.deepEqual(readWorth({ doubt: 'none', sure: 'sure', why: 'Konzert.', rule: '' }), { sure: 'sure', why: 'Konzert.' });
  assert.equal(readWorth({ doubt: 'none', sure: 'unsure', why: 'Hm.', rule: '' })?.doubt, 'unclear');
  assert.equal(readWorth({ doubt: 'thin', sure: 'fairly', why: 'Nur „Party“.', rule: '' })?.doubt, 'thin');
  assert.equal(readWorth({ doubt: 'great', sure: 'sure', why: '', rule: '' }), null);
});

test('it is off until an admin turns it on', () => {
  assert.ok(OPT_IN.includes('worth'));
  assert.equal(stopOf(withOptIn(DEFAULTS), 0, 'worth'), 'ai off');
});
