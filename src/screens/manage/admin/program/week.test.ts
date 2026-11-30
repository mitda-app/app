/// <reference types="node" />
// Run: node --test src/screens/manage/admin/program/week.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { atDay, dayIndex, density, weekStart } from './week.ts';

const TZ = 'Europe/Berlin';
const at = (iso: string) => new Date(iso).getTime();

test('a week starts on Monday at midnight in the city, also for a Sunday night', () => {
  const monday = at('2026-11-29T23:00:00Z'); // Mon 30.11. 00:00 in Berlin
  assert.equal(weekStart(at('2026-12-03T20:30:00Z'), TZ), monday);
  assert.equal(weekStart(at('2026-12-06T22:59:00Z'), TZ), monday); // Sunday 23:59
  assert.equal(weekStart(at('2026-12-06T23:00:00Z'), TZ), monday + 7 * 24 * 3600_000); // Monday 00:00
  assert.equal(weekStart(monday, TZ), monday);
});

test('a week on is midnight again across the clock change, and an evening is 20:00', () => {
  const monday = at('2026-10-18T22:00:00Z'); // Mon 19.10. 00:00 CEST; the clocks go back on Sun 25.10.
  assert.equal(atDay(monday, 7, TZ), at('2026-10-25T23:00:00Z'));
  assert.equal(atDay(monday, -7, TZ), at('2026-10-11T22:00:00Z'));
  assert.equal(atDay(monday, 6, TZ, 20), at('2026-10-25T19:00:00Z'));
});

test('today is picked in its own week, the Monday in any other', () => {
  const monday = at('2026-11-29T23:00:00Z');
  const days = Array.from({ length: 7 }, (_, i) => ({ from: atDay(monday, i, TZ) }));
  const end = atDay(monday, 7, TZ);
  assert.equal(dayIndex(days, at('2026-12-01T18:00:00Z'), end), 1);
  assert.equal(dayIndex(days, at('2026-12-06T22:00:00Z'), end), 6);
  assert.equal(dayIndex(days, at('2026-12-09T18:00:00Z'), end), 0);
  assert.equal(dayIndex(days, at('2026-11-20T18:00:00Z'), end), 0);
  assert.equal(dayIndex([], 0, 1), 0);
});

test('the bar measures a day against the fullest, and stays low in a thin week', () => {
  assert.equal(density(12, [2, 5, 12], 3), 1);
  assert.equal(density(3, [2, 5, 12], 3), 0.25);
  assert.equal(density(1, [1, 0], 3), 1 / 3);
});
