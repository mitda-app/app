/// <reference types="node" />
// Run: node --test src/utils/manage-dates.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { endOfDay, fromHHMM, fromYmd, isoWeekday, nextWeekSameTime, startOfDay, toHHMM, toYmd } from './manage-dates.ts';

// Local wall-clock dates, so the tests pass in any timezone. 2026-11-25 is a Wednesday.
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const now = at(2026, 11, 25, 15, 0);

test('a duplicate lands on the same weekday and time after today', () => {
  assert.equal(nextWeekSameTime(at(2026, 11, 17, 19, 30), now), at(2026, 12, 1, 19, 30)); // Tue → next Tue
  assert.equal(nextWeekSameTime(at(2026, 11, 19, 20, 0), now), at(2026, 11, 26, 20, 0)); // Thu → tomorrow
  assert.equal(nextWeekSameTime(at(2026, 11, 18, 21, 0), now), at(2026, 12, 2, 21, 0)); // Wed = today → next week
  assert.equal(nextWeekSameTime(at(2025, 3, 2, 18, 0), now), at(2026, 11, 29, 18, 0)); // long ago, a Sunday
  assert.equal(nextWeekSameTime(at(2026, 12, 12, 22, 15), now), at(2026, 11, 28, 22, 15)); // a future Saturday
});

test('day bounds', () => {
  assert.equal(startOfDay(now), at(2026, 11, 25));
  assert.equal(endOfDay(now), at(2026, 11, 26) - 1);
  assert.equal(endOfDay(endOfDay(now)), endOfDay(now));
});

test('weekday is 1 = Mon … 7 = Sun', () => {
  assert.equal(isoWeekday(now), 3);
  assert.equal(isoWeekday(at(2026, 11, 29)), 7);
  assert.equal(isoWeekday(at(2026, 11, 30)), 1);
});

test('"HH:MM" round trip', () => {
  assert.equal(toHHMM(at(2026, 11, 25, 9, 5)), '09:05');
  assert.equal(fromHHMM('19:30', now), at(2026, 11, 25, 19, 30));
  assert.equal(toHHMM(fromHHMM('00:00', now)), '00:00');
  assert.equal(toHHMM(fromHHMM('23:59', now)), '23:59');
});

test("'YYYY-MM-DD' round trip", () => {
  assert.equal(toYmd(now), '2026-11-25');
  assert.equal(toYmd(at(2027, 1, 3, 23, 59)), '2027-01-03');
  assert.equal(fromYmd('2026-11-25'), at(2026, 11, 25));
  assert.equal(toYmd(fromYmd('2028-02-29')), '2028-02-29');
});
