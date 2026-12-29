/// <reference types="node" />
// Run: node --test convex/lib/hours.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ALWAYS_WEEK, confirmedHours, dayRanges, formatRanges, hoursState, isUnset, openAt, openRank, openFor, EVENTS_ONLY, unconfirmed, validHours, weekGroups, withDate, type Clock, type Hours } from './hours.ts';
import { wallClock } from './time.ts';

const r = (from: number, to: number) => ({ from: from * 60, to: to * 60 });
// Mon–Thu 18–1, Fri + Sat 18–3 (and lunch on Fri), Sun closed.
const bar: Hours = { week: [[r(18, 1)], [r(18, 1)], [r(18, 1)], [r(18, 1)], [r(11, 14), r(18, 3)], [r(18, 3)], []] };
// 2026-11-27 is a Friday.
const at = (d: number, h: number, min = 0): Clock => ({ y: 2026, m: 11, d, h, min, weekday: ((d - 27 + 4 + 70) % 7) + 1 });

test('open at an instant, also in the night that started the day before', () => {
  assert.equal(openAt(bar, at(27, 12)), true);
  assert.equal(openAt(bar, at(27, 15)), false);
  assert.equal(openAt(bar, at(28, 2, 59)), true); // Saturday 02:59 = Friday's night
  assert.equal(openAt(bar, at(28, 3)), false);
  assert.equal(openAt(bar, at(29, 12)), false); // Sunday
  assert.equal(openAt(bar, at(30, 0, 30)), false); // Monday 00:30: Sunday had no night
});

test('works from a real instant in the city timezone', () => {
  // 2026-11-28 01:30 UTC = 02:30 in Berlin, still Friday's night.
  assert.equal(openAt(bar, wallClock(Date.UTC(2026, 10, 28, 1, 30), 'Europe/Berlin')), true);
});

test('state: closing time, next opening today or on a later day', () => {
  assert.deepEqual(hoursState(bar, at(27, 20)), { open: true, until: 180 });
  assert.deepEqual(hoursState(bar, at(27, 15)), { open: false, next: { day: 0, at: 18 * 60 } });
  assert.deepEqual(hoursState(bar, at(28, 4)), { open: false, next: { day: 0, at: 18 * 60 } });
  assert.deepEqual(hoursState(bar, at(29, 12)), { open: false, next: { day: 1, at: 18 * 60 } });
  assert.deepEqual(hoursState({ week: [[], [], [], [], [], [], []] }, at(27, 12)), { open: false, next: null });
});

test('all day, every day never closes; neighbouring ranges merge', () => {
  const always: Hours = { week: Array.from({ length: 7 }, () => [r(0, 0)]) };
  assert.deepEqual(hoursState(always, at(27, 12)), { open: true, until: null });
  const split: Hours = { week: Array.from({ length: 7 }, () => [r(10, 14), r(14, 22)]) };
  assert.deepEqual(hoursState(split, at(27, 12)), { open: true, until: 22 * 60 });
});

test('open for a whole stop', () => {
  assert.equal(openFor(bar, at(27, 23), 240), true); // 23:00 → 03:00
  assert.equal(openFor(bar, at(27, 23), 241), false);
  assert.equal(openFor(bar, at(27, 13), 120), false); // lunch ends at 14
  assert.equal(openFor(bar, at(27, 15), 30), false);
});

test('a dated exception replaces the weekday', () => {
  const xmas: Hours = { ...bar, exceptions: [{ date: '2026-11-27', ranges: [] }, { date: '2026-11-29', ranges: [r(15, 20)] }] };
  assert.equal(openAt(xmas, at(27, 20)), false);
  assert.equal(openAt(xmas, at(28, 1)), false); // no Friday night either
  assert.equal(openAt(xmas, at(29, 16)), true);
  assert.deepEqual(hoursState(xmas, at(27, 20)), { open: false, next: { day: 1, at: 18 * 60 } });
});

test('week in groups', () => {
  assert.deepEqual(weekGroups(bar).map((g) => [g.from, g.to]), [[0, 3], [4, 4], [5, 5], [6, 6]]);
});

test('ranges as text', () => {
  assert.equal(formatRanges(bar.week[4]), '11:00-14:00, 18:00-03:00');
  assert.equal(formatRanges([]), '');
});

test('an unanswered weekday is its own group and must have no times', () => {
  const half: Hours = { ...bar, unset: [6] };
  assert.equal(isUnset(half, 6), true);
  assert.equal(isUnset(half, 5), false);
  assert.deepEqual(weekGroups({ week: [[], [], [], [], [], [], []], unset: [1, 2] }).map((g) => [g.from, g.to, g.unset]), [[0, 0, false], [1, 2, true], [3, 6, false]]);
  assert.equal(validHours(half), true);
  assert.equal(validHours({ ...bar, unset: [0] }), false);
});

test('openRank: open, then opening later today, then unknown, then closed', () => {
  assert.equal(openRank(bar, at(27, 19)), 0);
  assert.equal(openRank(bar, at(27, 15)), 1);
  assert.equal(openRank(null, at(27, 15)), 2);
  assert.equal(openRank({ ...bar, week: [...bar.week.slice(0, 6), []], unset: [6] }, at(29, 12)), 2);
  assert.equal(openRank(bar, at(29, 12)), 3); // Sunday: closed
});

test('openRank: open, but closed before it is of use, comes after what opens later', () => {
  const daily = (...ranges: ReturnType<typeof r>[]): Hours => ({ week: Array.from({ length: 7 }, () => ranges) });
  const cafe = daily(r(9, 16));
  assert.equal(openRank(cafe, at(27, 11)), 0); // in the morning a café is a fine tip
  assert.equal(openRank(cafe, at(27, 14)), 1.5);
  assert.equal(openRank(daily(r(9, 18)), at(27, 15)), 1.5);
  assert.equal(openRank(daily(r(9, 19)), at(27, 15)), 0);
  assert.equal(openRank(daily(r(11, 15), r(18, 23)), at(27, 14)), 1); // opens again tonight
  assert.equal(openRank(daily(r(18, 23)), at(27, 21, 59)), 0);
  assert.equal(openRank(daily(r(18, 23)), at(27, 22)), 1.5);
  assert.equal(openRank(daily(r(0, 0)), at(27, 23, 30)), 0); // never closes
});

test('openRank at night: parks last, and what opens in the morning is not "later today"', () => {
  const daily = (...ranges: ReturnType<typeof r>[]): Hours => ({ week: Array.from({ length: 7 }, () => ranges) });
  const park: Hours = { week: ALWAYS_WEEK };
  const snacks = daily(r(10, 22));
  assert.equal(openRank(park, at(27, 20, 59), true), 0);
  for (const h of [21, 23, 0, 5]) assert.equal(openRank(park, at(27, h), true), 4);
  assert.equal(openRank(null, at(27, 23), true), 4); // outdoors, and nobody said when it closes
  assert.equal(openRank(park, at(27, 23)), 0); // a petrol station
  assert.equal(openRank(daily(r(18, 2)), at(27, 23), true), 0); // a beer garden with hours
  assert.equal(openRank(snacks, at(27, 0, 30)), 3);
  assert.equal(openRank(snacks, at(27, 6)), 1);
  assert.equal(openRank(daily(r(3, 12)), at(27, 0, 30)), 1); // a bakery before the night is over
});

test('a public holiday nobody entered hours for: the week is no answer', () => {
  // 2026-11-18 is Buß- und Bettag, a Wednesday.
  assert.equal(unconfirmed(bar, at(18, 19)), true);
  assert.equal(openRank(bar, at(18, 19)), 2);
  assert.equal(confirmedHours(bar, at(18, 19)), undefined);
  const own = { ...bar, exceptions: [{ date: '2026-11-18', ranges: [r(18, 1)] }] };
  assert.equal(unconfirmed(own, at(18, 19)), false);
  assert.equal(openRank(own, at(18, 19)), 0);
  assert.equal(confirmedHours(own, at(18, 19)), own);
  // The night belongs to the day it started on: Tuesday's is fine, the holiday's is not.
  assert.equal(unconfirmed(bar, at(18, 0, 30)), false);
  assert.equal(unconfirmed(bar, at(19, 0, 30)), true);
  assert.equal(unconfirmed(bar, at(19, 19)), false);
  // All day, but not every day: Tuesday's night does not run into the holiday.
  const allDay: Hours = { week: [...ALWAYS_WEEK.slice(1), []] };
  assert.equal(unconfirmed(allDay, at(18, 12)), true);
  assert.equal(unconfirmed(allDay, at(17, 12)), false);
  // Never closes (a park): a holiday changes nothing, a date of its own does.
  const park: Hours = { week: ALWAYS_WEEK };
  assert.equal(validHours(park), true);
  assert.equal(unconfirmed(park, at(18, 12)), false);
  assert.equal(openRank(park, at(18, 12)), 0);
  assert.deepEqual(dayRanges(park, at(18, 6)), [r(0, 0)]);
  assert.equal(openAt(withDate(park, '2026-11-18', [])!, at(18, 12)), false);
});

test('dayRanges: what is known of another day, or nothing', () => {
  assert.deepEqual(dayRanges(bar, at(28, 6)), [r(18, 3)]); // Saturday
  assert.deepEqual(dayRanges(bar, at(29, 6)), []); // Sunday: closed
  assert.equal(dayRanges({ ...bar, unset: [6] }, at(29, 6)), null); // nobody answered
  assert.equal(dayRanges(bar, at(18, 6)), null); // Buß- und Bettag, not confirmed
  const own = { ...bar, exceptions: [{ date: '2026-11-18', ranges: [r(20, 2)] }, { date: '2026-11-28', ranges: [] }] };
  assert.deepEqual(dayRanges(own, at(18, 6)), [r(20, 2)]);
  assert.deepEqual(dayRanges(own, at(28, 6)), []); // closed on that date
});

test('validHours', () => {
  assert.equal(validHours(bar), true);
  assert.equal(validHours({ week: bar.week.slice(1) }), false);
  assert.equal(validHours({ week: [[{ from: 0, to: 1440 }], [], [], [], [], [], []] }), false);
  assert.equal(validHours({ ...bar, exceptions: [{ date: '24.12.', ranges: [] }] }), false);
});

test('nur heute anders: one date, and back to the week', () => {
  const shut = withDate(bar, '2026-11-27', [])!;
  assert.equal(openAt(shut, at(27, 20)), false);
  assert.equal(openAt(shut, at(28, 20)), true);
  assert.equal(openAt(withDate(shut, '2026-11-27', [r(18, 5)])!, at(28, 4)), true);
  assert.deepEqual(withDate(shut, '2026-11-27', null), bar);
  assert.deepEqual(withDate({ ...bar, source: 'osm' }, '2026-11-27', [])!.source, 'osm');
  // Nobody knows the week: only this date is answered, and taking it back leaves nothing.
  const only = withDate(undefined, '2026-11-27', [])!;
  assert.equal(validHours(only), true);
  assert.equal(isUnset(only, 0), true);
  assert.deepEqual(dayRanges(only, at(27, 12)), []);
  assert.equal(withDate(only, '2026-11-27', null), undefined);
  assert.equal(withDate(undefined, '2026-11-27', null), undefined);
  // A full list drops its oldest date, never the new one.
  const full = { ...bar, exceptions: Array.from({ length: 60 }, (_, i) => ({ date: `2026-0${1 + Math.floor(i / 28)}-${String((i % 28) + 1).padStart(2, '0')}`, ranges: [] })) };
  const next = withDate(full, '2026-11-27', [])!;
  assert.equal(validHours(next), true);
  assert.equal(next.exceptions!.at(-1)!.date, '2026-11-27');
});

test('open for events only: never open, never "closed", also on a holiday; a date of its own still counts', () => {
  const xmas: Clock = { y: 2026, m: 12, d: 25, h: 20, min: 0, weekday: 5 };
  for (const w of [at(27, 20), xmas]) {
    assert.equal(openAt(EVENTS_ONLY, w), false);
    assert.equal(openRank(EVENTS_ONLY, w), 2);
    assert.equal(dayRanges(EVENTS_ONLY, w), null);
    assert.equal(unconfirmed(EVENTS_ONLY, w), false);
  }
  const tonight = withDate(EVENTS_ONLY, '2026-11-27', [r(18, 1)])!;
  assert.equal(openAt(tonight, at(27, 20)), true);
  assert.deepEqual(withDate(tonight, '2026-11-27', null), EVENTS_ONLY); // not back to unknown
  assert.equal(validHours(tonight), true);
  assert.equal(validHours({ ...bar, eventsOnly: true }), false);
});
