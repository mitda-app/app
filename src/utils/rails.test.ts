/// <reference types="node" />
// Run: node --test src/utils/rails.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { frontRails, mix } from './rails.ts';

const rows = (...ids: string[]) => ids.map((_id) => ({ _id }));
const ids = (list: { _id: string }[]) => list.map((x) => x._id).join();

test('mix: takes turns, the first list first, the longer one runs on', () => {
  assert.deepEqual(mix(['p1', 'p2'], ['e1']), ['p1', 'e1', 'p2']);
  assert.deepEqual(mix([], ['e1', 'e2']), ['e1', 'e2']);
});

test('frontRails: nothing twice across the lead, the picks and the rails', () => {
  const r = frontRails({ taken: ['lead', 'pick'], picks: 0, deals: rows('lead', 'a', 'b'), free: rows('a', 'pick', 'c', 'd', 'e'), max: 12 });
  assert.equal(ids(r.deals), 'a,b');
  assert.equal(ids(r.free), 'c,d,e');
});

test('frontRails: a rail that is too short does not exist, and what it would have held stays free for the next', () => {
  const r = frontRails({ taken: [], picks: 0, deals: rows('a'), free: rows('a', 'b', 'c'), max: 12 });
  assert.equal(r.deals.length, 0);
  assert.equal(ids(r.free), 'a,b,c');
  assert.equal(frontRails({ taken: [], picks: 0, deals: [], free: rows('a', 'b'), max: 12 }).free.length, 0);
});

test('frontRails: with all three, "Kostenlos heute" drops when one is thin or the links follow', () => {
  const free = rows('f1', 'f2', 'f3');
  const full = { taken: [], deals: rows('a', 'b', 'c'), free, max: 12 };
  assert.equal(frontRails({ ...full, picks: 3 }).free.length, 3);
  assert.equal(frontRails({ ...full, picks: 2 }).free.length, 0);
  assert.equal(frontRails({ ...full, picks: 3, deals: rows('a', 'b') }).free.length, 0);
  assert.equal(frontRails({ ...full, picks: 3, crowded: true }).free.length, 0);
  // Without "Für dich" there are two rails at most: it stays.
  assert.equal(frontRails({ ...full, picks: 0, deals: rows('a', 'b'), crowded: true }).free.length, 3);
});

test('frontRails: capped', () => {
  assert.equal(frontRails({ taken: [], picks: 0, deals: rows('a', 'b', 'c', 'd'), free: [], max: 3 }).deals.length, 3);
});
