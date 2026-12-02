/// <reference types="node" />
// Run: node --test src/components/hours.test.ts
// hoursLabel (hours.tsx) says "Schon zu" / "Öffnet morgen …" when one of today's spans from `spans(hours, w, 1)` has
// started today (from >= 0) and ended by now. These pin that reading of `spans`.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { spans, type Hours } from '../../convex/lib/hours.ts';

const h = (from: number, to: number) => ({ from: from * 60, to: to * 60 });
const week = (ranges: { from: number; to: number }[]): Hours => ({ week: Array.from({ length: 7 }, () => ranges) });
// A Wednesday at the given hour.
const at = (hour: number) => ({ y: 2026, m: 12, d: 2, h: hour, min: 0, weekday: 3 });
const doneToday = (hours: Hours, hour: number) => spans(hours, at(hour), 1).some(([from, to]) => from >= 0 && to <= hour * 60);

test('open 18–22: done at 23, not before', () => {
  assert.equal(doneToday(week([h(18, 22)]), 23), true);
  assert.equal(doneToday(week([h(18, 22)]), 17), false);
});

test('last night running past midnight is not today', () => {
  assert.equal(doneToday(week([h(20, 2)]), 3), false);
});

test('a day without hours is never done', () => {
  assert.equal(doneToday(week([]), 23), false);
});

// todayHours (hours.tsx) names last night's day while that night still runs: a span from yesterday (from < 0) not yet over.
const lastNight = (hours: Hours, hour: number) => spans(hours, at(hour), 1).some(([from, to]) => from < 0 && hour * 60 < to);

test('at 0:30 in a night 18–1, today is still last night', () => {
  assert.equal(lastNight(week([h(18, 1)]), 0.5), true);
});

test('at 2 after a night 18–1, today is today again', () => {
  assert.equal(lastNight(week([h(18, 1)]), 2), false);
});

test('in the afternoon, today is today', () => {
  assert.equal(lastNight(week([h(18, 1)]), 15), false);
});
