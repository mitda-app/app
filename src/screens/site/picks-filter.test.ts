/// <reference types="node" />
// Run: node --test src/screens/site/picks-filter.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SHELF, shelfOf, shown, stickersOf } from './picks-filter.ts';

const e = (id: string, ...categories: string[]) => ({ id, categories });
const ids = (list: readonly { id: string }[]) => list.map((x) => x.id);
const week = [e('a', 'quiz', 'bar'), e('b', 'club'), e('c', 'music'), e('d', 'bar', 'beergarden'), e('e'), e('f', 'music', 'party'), e('g', 'made-up')];

test('stickers: only categories with events, in the fixed order, never the adult ones', () => {
  assert.deepEqual(stickersOf(week), ['music', 'quiz', 'party']);
  assert.deepEqual(stickersOf([]), []);
});

test('an event that is only a bar, club or beer garden is never shown', () => {
  assert.deepEqual(ids(shown(week)), ['a', 'c', 'e', 'f', 'g']);
  assert.deepEqual(stickersOf([e('x', 'club'), e('y', 'bar')]), []);
  assert.deepEqual(shelfOf([e('x', 'club')], 'all'), []);
});

test('a shelf keeps the week’s order; an event sits under each of its categories', () => {
  assert.deepEqual(ids(shelfOf(week, 'all')), ['a', 'c', 'e', 'f', 'g']);
  assert.deepEqual(ids(shelfOf(week, 'music')), ['c', 'f']);
  assert.deepEqual(ids(shelfOf(week, 'party')), ['f']);
  assert.deepEqual(ids(shelfOf(week, 'quiz')), ['a']);
});

test('every sticker has a shelf, and no shelf is longer than it may be', () => {
  for (const c of stickersOf(week)) assert.ok(shelfOf(week, c).length > 0);
  const long = Array.from({ length: 20 }, (_, i) => e(String(i), 'sport'));
  assert.equal(shelfOf(long, 'sport').length, SHELF);
  assert.deepEqual(ids(shelfOf(long, 'all')), ids(long.slice(0, SHELF)));
});
