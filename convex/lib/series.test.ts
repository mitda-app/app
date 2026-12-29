/// <reference types="node" />
// Run: node --test convex/lib/series.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, isDate, occurrences, startMs, type Rule } from './series.ts';
import { isHHMM, localDate } from './time.ts';

const TZ = 'Europe/Berlin';
const iso = (ms: number) => new Date(ms).toISOString();
const rule = (r: Partial<Rule>): Rule => ({ freq: 'weekly', weekday: 3, startsOn: '2026-11-25', skipDates: [], ...r });
// Independent weekday check: 1 = Mon … 7 = Sun.
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay() || 7;

test('weekly: every matching weekday, range ends inclusive', () => {
  assert.deepEqual(occurrences(rule({}), '2026-11-25', '2026-12-16'), ['2026-11-25', '2026-12-02', '2026-12-09', '2026-12-16']);
  // startsOn is a Thursday: the first Wednesday is the week after.
  assert.deepEqual(occurrences(rule({ startsOn: '2026-11-26' }), '2026-11-01', '2026-12-10'), ['2026-12-02', '2026-12-09']);
  assert.deepEqual(occurrences(rule({ weekday: 7 }), '2026-11-25', '2026-12-06'), ['2026-11-29', '2026-12-06']);
});

test('biweekly is anchored on the first occurrence, not on the asked range', () => {
  const r = rule({ freq: 'biweekly', startsOn: '2026-11-26' }); // anchor: Wed 2026-12-02
  assert.deepEqual(occurrences(r, '2026-11-01', '2027-01-15'), ['2026-12-02', '2026-12-16', '2026-12-30', '2027-01-13']);
  assert.deepEqual(occurrences(r, '2026-12-03', '2027-01-15'), ['2026-12-16', '2026-12-30', '2027-01-13']);
  assert.deepEqual(occurrences(r, '2026-12-09', '2026-12-15'), []);
  assert.deepEqual(occurrences(r, '2026-12-16', '2026-12-16'), ['2026-12-16']);
});

test('monthly: first, fourth and last weekday', () => {
  const fri = (nth: number) => rule({ freq: 'monthly', weekday: 5, nth, startsOn: '2026-12-01' });
  assert.deepEqual(occurrences(fri(1), '2026-12-01', '2027-02-28'), ['2026-12-04', '2027-01-01', '2027-02-05']);
  assert.deepEqual(occurrences(fri(-1), '2026-12-01', '2027-02-28'), ['2026-12-25', '2027-01-29', '2027-02-26']);
  assert.deepEqual(occurrences(fri(4), '2026-12-01', '2027-02-28'), ['2026-12-25', '2027-01-22', '2027-02-26']);
  // A month that starts on the weekday, and one that ends on it.
  assert.deepEqual(occurrences(rule({ freq: 'monthly', weekday: 1, nth: 1, startsOn: '2027-01-01' }), '2027-02-01', '2027-02-28'), ['2027-02-01']);
  assert.deepEqual(occurrences(rule({ freq: 'monthly', weekday: 7, nth: -1, startsOn: '2027-01-01' }), '2027-01-01', '2027-02-28'), ['2027-01-31', '2027-02-28']);
  // The range starts after this month's date: nothing from that month.
  assert.deepEqual(occurrences(fri(1), '2026-12-05', '2027-01-01'), ['2027-01-01']);
  for (const nth of [1, 2, 3, 4, -1]) {
    for (const date of occurrences(fri(nth), '2026-12-01', '2028-12-31')) assert.equal(weekday(date), 5);
    assert.equal(occurrences(fri(nth), '2026-12-01', '2028-11-30').length, 24);
  }
});

test('skipDates and endsOn', () => {
  assert.deepEqual(occurrences(rule({ skipDates: ['2026-12-02'] }), '2026-11-25', '2026-12-09'), ['2026-11-25', '2026-12-09']);
  assert.deepEqual(occurrences(rule({ endsOn: '2026-12-02' }), '2026-11-25', '2027-01-01'), ['2026-11-25', '2026-12-02']);
  assert.deepEqual(occurrences(rule({ endsOn: '2026-11-24' }), '2026-11-01', '2027-01-01'), []);
  assert.deepEqual(occurrences(rule({}), '2026-11-01', '2026-11-24'), []);
});

test('year rollover', () => {
  assert.deepEqual(occurrences(rule({}), '2026-12-24', '2027-01-07'), ['2026-12-30', '2027-01-06']);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 2), '2028-03-01'); // leap year
});

test('the local start time survives the Berlin DST switches', () => {
  // Fridays 19:30 across 2027-03-28 (CET → CEST) and 2027-10-31 (back).
  const r = rule({ weekday: 5, startsOn: '2027-01-01' });
  assert.deepEqual(
    occurrences(r, '2027-03-19', '2027-04-02').map((d) => iso(startMs(d, '19:30', TZ))),
    ['2027-03-19T18:30:00.000Z', '2027-03-26T18:30:00.000Z', '2027-04-02T17:30:00.000Z'],
  );
  assert.deepEqual(
    occurrences(r, '2027-10-29', '2027-11-05').map((d) => iso(startMs(d, '19:30', TZ))),
    ['2027-10-29T17:30:00.000Z', '2027-11-05T18:30:00.000Z'],
  );
  for (const date of occurrences(r, '2027-01-01', '2027-12-31')) assert.equal(localDate(startMs(date, '19:30', TZ), TZ), date);
});

test('localDate is the city date, not the UTC date', () => {
  assert.equal(localDate(Date.parse('2026-11-25T23:30:00Z'), TZ), '2026-11-26');
  assert.equal(localDate(Date.parse('2026-12-31T23:00:00Z'), TZ), '2027-01-01');
});

test('date and time formats', () => {
  assert.ok(isDate('2028-02-29'));
  for (const bad of ['2027-02-29', '2026-02-30', '2026-13-01', '2026-1-1', '2026-01-01T00:00', '']) assert.ok(!isDate(bad), bad);
  assert.ok(isHHMM('00:00') && isHHMM('23:59'));
  for (const bad of ['24:00', '19:60', '7:30', '19.30', '']) assert.ok(!isHHMM(bad), bad);
  assert.deepEqual(occurrences(rule({}), 'nope', '2026-12-31'), []);
  assert.deepEqual(occurrences(rule({}), '2026-11-25', 'nope'), []);
});
