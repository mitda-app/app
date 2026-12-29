/// <reference types="node" />
// Run: node --test src/screens/site/board-rows.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { boardList, countLine, pageCount, pageOf, statusOf } from './board-rows.ts';

const MIN = 60_000;
const at = (...mins: number[]) => mins.map((m) => ({ startsAt: m * MIN }));

test('tonight while three are left, else the week', () => {
  const week = at(10, 20, 30, 900, 1000);
  assert.deepEqual(boardList(week, 600 * MIN), { live: true, today: 3, items: week.slice(0, 3) });
  assert.deepEqual(boardList(week, 25 * MIN), { live: false, today: 2, items: week });
  assert.deepEqual(boardList([], 600 * MIN), { live: false, today: 0, items: [] });
});

test('the board holds at most four pages', () => {
  const week = at(...Array.from({ length: 30 }, (_, i) => i));
  assert.equal(boardList(week, 600 * MIN).items.length, 20);
  assert.equal(boardList(week, 600 * MIN).today, 30);
});

test('every page is full and no row is left out', () => {
  const rows = [0, 1, 2, 3, 4, 5, 6];
  assert.equal(pageCount(7), 2);
  assert.deepEqual(pageOf(rows, 0), [0, 1, 2, 3, 4]);
  assert.deepEqual(pageOf(rows, 1), [2, 3, 4, 5, 6]);
  assert.equal(pageCount(3), 1);
  assert.deepEqual(pageOf([0, 1, 2], 0), [0, 1, 2]);
  assert.equal(pageCount(0), 0);
  // A page index left over from a longer list still gives a full page.
  assert.deepEqual(pageOf(rows, 3), [2, 3, 4, 5, 6]);
});

test('a status only when it is true', () => {
  const start = 1000 * MIN;
  assert.equal(statusOf(start, start - 61 * MIN), null);
  assert.deepEqual(statusOf(start, start - 60 * MIN), { running: false, min: 60 });
  assert.deepEqual(statusOf(start, start - 11.2 * MIN), { running: false, min: 12 });
  assert.deepEqual(statusOf(start, start - 1), { running: false, min: 1 });
  assert.deepEqual(statusOf(start, start), { running: true });
  assert.deepEqual(statusOf(start, start + 119 * MIN), { running: true });
  assert.equal(statusOf(start, start + 120 * MIN), null);
  // With an end of its own it runs until then, shorter or longer than usual.
  assert.equal(statusOf(start, start + 60 * MIN, start + 60 * MIN), null);
  assert.deepEqual(statusOf(start, start + 200 * MIN, start + 240 * MIN), { running: true });
});

test('the count line only when it is worth showing', () => {
  assert.equal(countLine(9, 9), null);
  assert.deepEqual(countLine(4, 10), { both: false, many: false });
  assert.deepEqual(countLine(5, 143), { both: true, many: false });
  assert.deepEqual(countLine(23, 1000), { both: true, many: true });
});
