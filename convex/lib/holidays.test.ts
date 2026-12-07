/// <reference types="node" />
// Run: node --test convex/lib/holidays.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { easter, holidayOn, repentanceDay } from './holidays.ts';

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const on = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return holidayOn({ y, m, d });
};

test('easter: known years, March and April', () => {
  assert.equal(iso(easter(2024)), '2024-03-31');
  assert.equal(iso(easter(2025)), '2025-04-20');
  assert.equal(iso(easter(2026)), '2026-04-05');
  assert.equal(iso(easter(2027)), '2027-03-28');
  assert.equal(iso(easter(2038)), '2038-04-25'); // the latest possible
});

test('Buß- und Bettag: the Wednesday before 23 November', () => {
  assert.equal(iso(repentanceDay(2026)), '2026-11-18');
  assert.equal(iso(repentanceDay(2027)), '2027-11-17');
  assert.equal(iso(repentanceDay(2022)), '2022-11-16'); // the 23rd is a Wednesday itself: the one before
  assert.equal(iso(repentanceDay(2023)), '2023-11-22'); // the latest possible
});

test('holidayOn: Saxony’s fixed and moving days, nothing else', () => {
  assert.equal(on('2026-12-25'), 'christmasDay');
  assert.equal(on('2026-12-26'), 'boxingDay');
  assert.equal(on('2027-01-01'), 'newYear');
  assert.equal(on('2026-10-31'), 'reformationDay');
  assert.equal(on('2026-04-03'), 'goodFriday');
  assert.equal(on('2026-04-06'), 'easterMonday');
  assert.equal(on('2026-05-14'), 'ascension');
  assert.equal(on('2026-05-25'), 'whitMonday');
  assert.equal(on('2026-11-18'), 'repentanceDay');
  assert.equal(on('2026-12-24'), 'christmasEve');
  assert.equal(on('2026-12-31'), 'newYearsEve');
  assert.equal(on('2026-04-05'), null); // Easter Sunday is no public holiday in Saxony
  assert.equal(on('2026-06-04'), null); // Fronleichnam: not in Chemnitz
  assert.equal(on('2026-12-07'), null);
});
