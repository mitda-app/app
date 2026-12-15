/// <reference types="node" />
// Run: node --test convex/lib/gathering.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkCategory, checkRequest, checkTimes, checkWhere, isNews, publishAfter, replyTally, sees, takesReplies } from './gathering.ts';

const HOUR = 3_600_000;
const now = Date.UTC(2026, 11, 14, 12);

test('only a guest who said yes, and the host, read the address and the names', () => {
  assert.deepEqual(sees({ mine: true, answer: null, removed: false }), { address: true, names: true });
  assert.deepEqual(sees({ mine: false, answer: 'yes', removed: false }), { address: true, names: true });
  for (const answer of ['maybe', 'no', null] as const) assert.deepEqual(sees({ mine: false, answer, removed: false }), { address: false, names: false });
  assert.deepEqual(sees({ mine: false, answer: 'yes', removed: true }), { address: false, names: false });
});

test('the tally keeps the order and counts the host into the group', () => {
  const r = (displayName: string, answer: 'yes' | 'maybe' | 'no') => ({ guestToken: displayName, displayName, answer });
  assert.deepEqual(replyTally([r('Max', 'yes'), r('Paul', 'maybe'), r('Jule', 'yes'), r('Ben', 'no')]), { yes: ['Max', 'Jule'], maybe: ['Paul'], no: ['Ben'], going: 3 });
  assert.equal(replyTally([]).going, 1);
});

test('times: not past, not beyond 90 days, the end after the start', () => {
  assert.deepEqual(checkTimes(now + HOUR, undefined, now), { startsAt: now + HOUR, endsAt: undefined });
  assert.throws(() => checkTimes(now - 7 * HOUR, undefined, now), /bad time/);
  assert.throws(() => checkTimes(now + 91 * 24 * HOUR, undefined, now), /bad time/);
  assert.throws(() => checkTimes(now + HOUR, now + HOUR, now), /bad time/);
  assert.throws(() => checkTimes(now + HOUR, now + 50 * HOUR, now), /bad time/);
});

test('where and category are bounded', () => {
  assert.deepEqual(checkWhere({ kind: 'home', address: '  Reitbahnstr.  84 ' }), { kind: 'home', address: 'Reitbahnstr. 84' });
  assert.throws(() => checkWhere({ kind: 'spot', label: 'x' }), /where/);
  assert.throws(() => checkWhere({ kind: 'home', address: 'x' }), /address/);
  assert.equal(checkCategory('sport'), 'sport');
  assert.throws(() => checkCategory('bar'), /unknown category/);
});

test('answers close when it is cancelled or long past; a small shift is no news', () => {
  assert.equal(takesReplies({ status: 'open', startsAt: now - HOUR }, now), true);
  assert.equal(takesReplies({ status: 'open', startsAt: now - 7 * HOUR }, now), false);
  assert.equal(takesReplies({ status: 'cancelled', startsAt: now + HOUR }, now), false);
  assert.equal(isNews({ startsAt: now, where: 'a' }, { startsAt: now + 10 * 60_000, where: 'a' }), false);
  assert.equal(isNews({ startsAt: now, where: 'a' }, { startsAt: now + 30 * 60_000, where: 'a' }), true);
  assert.equal(isNews({ startsAt: now, where: 'a' }, { startsAt: now, where: 'b' }), true);
});

test('asking to be shown in the app: a public one that is rewritten waits for us again', () => {
  assert.equal(publishAfter(undefined, true, false), 'asked');
  assert.equal(publishAfter('declined', true, false), 'asked');
  assert.equal(publishAfter('public', true, false), 'public');
  assert.equal(publishAfter('public', undefined, true), 'asked');
  assert.equal(publishAfter('public', undefined, false), 'public');
  assert.equal(publishAfter('asked', false, false), undefined);
  assert.equal(publishAfter('declined', undefined, true), 'declined');
});

test('a request to be shown: of age, a real mail, seats in bounds, and at a home the part of town and a yes to the address', () => {
  const ok = { maxGuests: 10, adultsOnly: false, hostAdult: true, contact: { name: 'Lena Schmidt', email: ' lena@example.org ' } };
  assert.equal(checkRequest(ok, false, now).contact.email, 'lena@example.org');
  assert.equal(checkRequest(ok, false, now).district, undefined);
  assert.throws(() => checkRequest({ ...ok, hostAdult: false }, false, now));
  assert.throws(() => checkRequest({ ...ok, contact: { name: 'Lena Schmidt', email: 'lena' } }, false, now));
  assert.throws(() => checkRequest({ ...ok, maxGuests: 61 }, false, now));
  assert.throws(() => checkRequest(ok, true, now), /consent/);
  assert.throws(() => checkRequest({ ...ok, homeConsent: true, district: 'Kaßberg', maxGuests: 31 }, true, now));
  assert.equal(checkRequest({ ...ok, homeConsent: true, district: 'Kaßberg' }, true, now).homeConsentAt, now);
});
