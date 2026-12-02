/// <reference types="node" />
// Run: node --test convex/lib/social.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ageOf, blocked, checkListTitle, checkMeet, checkRound, checkTags, firstName, hasItem, homeFrom, isAdult, isSay, LIST_MAX_ITEMS, meetAtOf, missingFor, pushTooYoung, samePool, sayOpen, toggleItem } from './social.ts';

test('round v2 presets', () => {
  assert.deepEqual(checkTags(['dance', 'dance', 'chill']), ['dance', 'chill']);
  assert.throws(() => checkTags(['dance', 'chill', 'students', 'music']));
  assert.throws(() => checkTags(['free text']));
  checkMeet({ meet: 'bar', meetLead: 30, sign: 'yellow', hasPlace: false });
  checkMeet({ meet: 'place', hasPlace: true });
  checkMeet({ sign: null, hasPlace: false });
  assert.throws(() => checkMeet({ meet: 'place', hasPlace: false }));
  assert.throws(() => checkMeet({ meet: 'bar', hasPlace: true }));
  assert.throws(() => checkMeet({ meetLead: 20, hasPlace: false }));
  assert.throws(() => checkMeet({ sign: 'purple', hasPlace: false }));
  assert.equal(meetAtOf(60 * 60_000, undefined), 45 * 60_000);
  assert.equal(meetAtOf(60 * 60_000, 0), 60 * 60_000);
  assert.equal(sayOpen(10 * 3_600_000, 3 * 3_600_000), false);
  assert.equal(sayOpen(10 * 3_600_000, 9 * 3_600_000), true);
  // "Bin daheim": from the meeting on, long after the other messages closed.
  assert.equal(sayOpen(10 * 3_600_000, 9 * 3_600_000, 'home'), false);
  assert.equal(sayOpen(10 * 3_600_000, 20 * 3_600_000, 'here'), false);
  assert.equal(sayOpen(10 * 3_600_000, 20 * 3_600_000, 'home'), true);
  assert.equal(sayOpen(10 * 3_600_000, 25 * 3_600_000, 'home'), false);
  assert.equal(homeFrom({ startsAt: 0, endsAt: 3_600_000 }), 3_600_000);
  assert.equal(homeFrom({ startsAt: 0, endsAt: 8 * 3_600_000 }), 3 * 3_600_000);
  assert.equal(homeFrom({ startsAt: 0 }), 2 * 3_600_000);
  assert.equal(isSay('home'), true);
  assert.equal(isSay('here'), true);
  assert.equal(isSay('hi'), false);
});

test('firstName keeps only the first word', () => {
  assert.equal(firstName('  Lena  Schmidt '), 'Lena');
  assert.equal(firstName(undefined), '');
});

test('age pools: 17 and 18 never share one', () => {
  const now = Date.UTC(2026, 10, 26);
  assert.equal(ageOf({}, now), undefined);
  // Born November 2008: counts as 18 only from December (conservative, docs/tech/AGE.md).
  assert.equal(isAdult(ageOf({ birthYear: 2008, birthMonth: 11 }, now)!), false);
  assert.equal(isAdult(ageOf({ birthYear: 2008, birthMonth: 10 }, now)!), true);
});

test('checkRound bounds', () => {
  checkRound(1, 1);
  checkRound(10, 6);
  assert.throws(() => checkRound(0, 1));
  assert.throws(() => checkRound(3, 7));
  assert.throws(() => checkRound(2.5, 1));
});

test('missingFor a deal tier', () => {
  assert.equal(missingFor(4, 2), 2);
  assert.equal(missingFor(4, 6), 0);
});

test('list items toggle, newest first, capped', () => {
  const a = { kind: 'event' as const, id: 'a' };
  const b = { kind: 'place' as const, id: 'a' };
  let items = toggleItem([], a);
  items = toggleItem(items, b);
  assert.deepEqual(items, [b, a]);
  assert.equal(hasItem(items, a), true);
  assert.deepEqual(toggleItem(items, a), [b]);
  const full = Array.from({ length: LIST_MAX_ITEMS }, (_, i) => ({ kind: 'event' as const, id: String(i) }));
  assert.throws(() => toggleItem(full, a));
  assert.equal(toggleItem(full, full[0]).length, LIST_MAX_ITEMS - 1);
});

test('list title is trimmed and bounded', () => {
  assert.equal(checkListTitle('  Bars  für Besuch '), 'Bars für Besuch');
  assert.throws(() => checkListTitle(' '));
  assert.throws(() => checkListTitle('x'.repeat(41)));
});

test('samePool: a set birth date can be fixed, but never across the 18 line', () => {
  const now = Date.UTC(2026, 10, 28);
  assert.equal(samePool(undefined, { year: 2012, month: 1 }, now), true);
  assert.equal(samePool({ year: 1999, month: 3 }, { year: 1998, month: 7 }, now), true);
  assert.equal(samePool({ year: 1999, month: 3 }, { year: 2011, month: 1 }, now), false);
  assert.equal(samePool({ year: 2011, month: 1 }, { year: 1999, month: 1 }, now), false);
  // Growing up moves both: once the locked date turns 18, an adult date is fine.
  assert.equal(samePool({ year: 2008, month: 5 }, { year: 2008, month: 3 }, now), true);
});

test('pushTooYoung: known under 16 only; unknown age gets the push', () => {
  const now = Date.UTC(2026, 10, 29);
  assert.equal(pushTooYoung({ birthYear: 2012, birthMonth: 1 }, now), true);
  assert.equal(pushTooYoung({ birthYear: 2008, birthMonth: 1 }, now), false);
  assert.equal(pushTooYoung({}, now), false);
});

test('blocked: removed from the crew either way round', () => {
  const a = { _id: 'a', crewRemoved: ['b'] };
  assert.equal(blocked(a, { _id: 'b' }), true);
  assert.equal(blocked({ _id: 'b' }, a), true);
  assert.equal(blocked({ _id: 'b' }, { _id: 'c' }), false);
});
