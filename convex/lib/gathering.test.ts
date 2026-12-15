/// <reference types="node" />
// Run: node --test convex/lib/gathering.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkCategory, checkTimes, checkWhere, isNews, replyTally, sees, takesReplies } from './gathering.ts';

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
