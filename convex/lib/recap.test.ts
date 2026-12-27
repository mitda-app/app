/// <reference types="node" />
// Run: node --test convex/lib/recap.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dueMonths, FREEZE_DAY, foundingNumber, monthBefore, summarize, weekdayOf } from './recap.ts';
import { DISPUTE_MS } from './redeem.ts';

test('monthBefore wraps the year', () => {
  assert.equal(monthBefore('2026-12'), '2026-11');
  assert.equal(monthBefore('2027-01'), '2026-12');
});

test('weekdayOf: 2026-12-01 is a Tuesday', () => {
  assert.equal(weekdayOf('2026-12-01'), 2);
  assert.equal(weekdayOf('2026-12-06'), 7);
});

test('summarize counts this month, weeknights, and the same nights of last month', () => {
  const rows = [
    { day: '2026-12-01', groupSize: 4 }, // Tue
    { day: '2026-12-04', groupSize: 6 }, // Fri
    { day: '2026-11-02', groupSize: 5 }, // last month, before today's day 04: counts for prev
    { day: '2026-11-20', groupSize: 3 }, // last month, after: doesn't
  ];
  const s = summarize(rows, '2026-12-04');
  assert.equal(s.month, '2026-12');
  assert.equal(s.groups, 2);
  assert.equal(s.people, 10);
  assert.equal(s.weeknights, 1);
  assert.deepEqual(s.byWeekday, [0, 1, 0, 0, 1, 0, 0]);
  assert.equal(s.prev, 1);
});

test('foundingNumber: order of acceptance, house excluded, cut at the announcement', () => {
  const all = [
    { _id: 'house', _creationTime: 1, isHouse: true },
    { _id: 'a', _creationTime: 10 },
    { _id: 'b', _creationTime: 20 },
    { _id: 'c', _creationTime: 30 },
  ];
  assert.equal(foundingNumber(all[2], all, null), 2);
  assert.equal(foundingNumber(all[0], all, null), null);
  assert.equal(foundingNumber(all[3], all, 25), null);
  assert.equal(foundingNumber(all[1], all, 25), 1);
});

test('a month is fixed from the 10th of the next one, after its last objection could come', () => {
  assert.deepEqual(dueMonths('2027-01-09'), ['2026-11', '2026-10']);
  assert.deepEqual(dueMonths('2027-01-10'), ['2026-12', '2026-11']);
  // The last night ends on the 1st at 06:00, plus the days to object.
  assert.ok(1 + DISPUTE_MS / 86_400_000 + 1 < FREEZE_DAY);
});
