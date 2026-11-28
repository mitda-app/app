/// <reference types="node" />
// Run: node --test convex/lib/social.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ageOf, checkListTitle, checkRound, firstName, hasItem, isAdult, LIST_MAX_ITEMS, missingFor, samePool, toggleItem } from './social.ts';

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
