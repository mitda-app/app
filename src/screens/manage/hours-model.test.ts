/// <reference types="node" />
// Run: node --test src/screens/manage/hours-model.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EVENTS_ONLY, validHours, type Hours } from '../../../convex/lib/hours.ts';
import { copyDay, dateLabel, datesBetween, defaultRanges, fromHours, groupExceptions, missingDays, toHours, withExceptions } from './hours-model.ts';

const r = (from: number, to: number) => ({ from: from * 60, to: to * 60 });
const today = '2026-11-29';

test('a place without hours starts unanswered and stays unknown', () => {
  const form = fromHours(null, today);
  assert.deepEqual(missingDays(form.week), [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(toHours(form), null);
});

test('round trip: unanswered days stay unanswered, empty parts are left out, past exceptions go', () => {
  const hours: Hours = {
    week: [[r(18, 1)], [], [], [r(11, 14), r(18, 3)], [], [], []],
    unset: [2, 6],
    exceptions: [{ date: '2026-12-24', ranges: [] }, { date: '2026-11-28', ranges: [] }, { date: today, ranges: [r(15, 20)] }],
    source: 'osm',
  };
  const form = fromHours(hours, today);
  assert.deepEqual(form.week, [[r(18, 1)], [], null, [r(11, 14), r(18, 3)], [], [], null]);
  assert.deepEqual(toHours(form), { week: hours.week, unset: [2, 6], exceptions: [{ date: today, ranges: [r(15, 20)] }, { date: '2026-12-24', ranges: [] }] });
  assert.equal(validHours(toHours(form)!), true);
  // Everything answered, no dates: just the week.
  assert.deepEqual(toHours(fromHours({ week: hours.week }, today)), { week: hours.week });
  // Only a special day: not unknown.
  const only = toHours({ week: fromHours(null, today).week, exceptions: [{ date: '2026-12-24', ranges: [] }] });
  assert.deepEqual(only?.unset, [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(validHours(only!), true);
});

test('open for events only: round trip, and the week comes back when it is switched off', () => {
  const dated: Hours = { ...EVENTS_ONLY, exceptions: [{ date: today, ranges: [r(15, 20)] }] };
  assert.deepEqual(toHours(fromHours(EVENTS_ONLY, today)), EVENTS_ONLY);
  assert.deepEqual(toHours(fromHours(dated, today)), dated);
  const week = Array.from({ length: 7 }, () => [r(18, 1)]);
  assert.deepEqual(toHours({ ...fromHours({ week }, today), eventsOnly: true }), EVENTS_ONLY);
  assert.deepEqual(toHours({ ...fromHours({ week }, today), eventsOnly: undefined }), { week });
});

test('a day switched to open takes the nearest open day, else 18–1', () => {
  const week = [[r(18, 1)], null, [], null, null, [r(20, 5)], null];
  assert.deepEqual(defaultRanges(week, 1), [r(18, 1)]);
  assert.deepEqual(defaultRanges(week, 4), [r(20, 5)]);
  assert.deepEqual(defaultRanges(week, 6), [r(20, 5)]);
  assert.deepEqual(defaultRanges([null, [], null, null, null, null, null], 3), [r(18, 1)]);
});

test('copy a day to all others, or only to the unanswered ones', () => {
  const week = [[r(18, 1)], null, [], null, null, [r(20, 5)], null];
  assert.deepEqual(copyDay(week, 0, 'missing'), [[r(18, 1)], [r(18, 1)], [], [r(18, 1)], [r(18, 1)], [r(20, 5)], [r(18, 1)]]);
  assert.deepEqual(copyDay(week, 2, 'all'), [[], [], [], [], [], [], []]);
});

test('a date range is one exception per date, across months and years, and capped', () => {
  assert.deepEqual(datesBetween('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  assert.deepEqual(datesBetween('2028-02-28', '2028-03-01'), ['2028-02-28', '2028-02-29', '2028-03-01']);
  assert.deepEqual(datesBetween('2026-12-24', '2026-12-24'), ['2026-12-24']);
  assert.deepEqual(datesBetween('2026-12-24', '2026-12-23'), []);
  assert.equal(datesBetween('2026-01-01', '2036-01-01').length, 61);
});

test('adding replaces the same date and keeps the order; neighbours with the same value are one line', () => {
  let ex = withExceptions([{ date: '2026-12-31', ranges: [r(18, 5)] }], datesBetween('2026-12-24', '2026-12-26'), []);
  ex = withExceptions(ex, ['2026-12-25'], [r(12, 16)]);
  assert.deepEqual(ex.map((e) => e.date), ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-31']);
  assert.deepEqual(groupExceptions(ex).map((g) => [g.from, g.to, g.ranges.length]), [
    ['2026-12-24', '2026-12-24', 0],
    ['2026-12-25', '2026-12-25', 1],
    ['2026-12-26', '2026-12-26', 0],
    ['2026-12-31', '2026-12-31', 1],
  ]);
  const holidays = withExceptions([], datesBetween('2026-12-30', '2027-01-02'), []);
  assert.deepEqual(groupExceptions(holidays), [{ from: '2026-12-30', to: '2027-01-02', ranges: [] }]);
});

test('date labels', () => {
  assert.equal(dateLabel('2026-12-24'), '24.12.2026');
  assert.equal(dateLabel('2026-12-24', '2026-12-26'), '24.–26.12.2026');
  assert.equal(dateLabel('2026-07-28', '2026-08-09'), '28.7.–9.8.2026');
  assert.equal(dateLabel('2026-12-30', '2027-01-02'), '30.12.2026–2.1.2027');
});
