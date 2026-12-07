/// <reference types="node" />
// Run: node --test convex/lib/feed.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dealIn, inCategories, inPrice, onePerPlace, placeInPrice } from './feed.ts';
import { feedWindow } from './time.ts';

const TZ = 'Europe/Berlin';
const at = (iso: string) => Date.parse(iso);

test('inCategories: nothing picked is all, several are any of, the old single pick still counts', () => {
  assert.equal(inCategories(['bar'], undefined, undefined), true);
  assert.equal(inCategories(['bar'], undefined, []), true);
  assert.equal(inCategories(['bar', 'food'], undefined, ['club', 'food']), true);
  assert.equal(inCategories(['bar'], undefined, ['club', 'food']), false);
  assert.equal(inCategories(['bar'], 'bar'), true);
  assert.equal(inCategories(['bar'], 'club'), false);
});

test('inPrice: free and known prices up to the limit; no price entered is left out', () => {
  assert.equal(inPrice({ isFree: false }, undefined), true);
  assert.equal(inPrice({ isFree: true }, 1000), true);
  assert.equal(inPrice({ isFree: false, priceMin: 1000 }, 1000), true);
  assert.equal(inPrice({ isFree: false, priceMin: 1001 }, 1000), false);
  assert.equal(inPrice({ isFree: false, priceMin: null }, 2000), false);
  assert.equal(inPrice({ isFree: false }, 2000), false);
});

test('placeInPrice: the level exactly; under a euro price only a Place tagged free', () => {
  const bar = { tags: ['student'], priceLevel: 2 };
  assert.equal(placeInPrice(bar, {}), true);
  assert.equal(placeInPrice(bar, { priceLevel: 2 }), true);
  assert.equal(placeInPrice(bar, { priceLevel: 1 }), false);
  assert.equal(placeInPrice(bar, { priceLevel: 3 }), false);
  assert.equal(placeInPrice(bar, { free: true }), false);
  assert.equal(placeInPrice(bar, { priceMax: 1000 }), false);
  assert.equal(placeInPrice({ tags: ['free'], priceLevel: 1 }, { priceMax: 1000 }), true);
  assert.equal(placeInPrice({ tags: ['free'], priceLevel: 1 }, { free: true, priceLevel: 2 }), false);
});

test('dealIn: a deal that begins later the same night counts for tonight, another weekday does not', () => {
  // 2026-12-11 is a Friday; 14:10 Berlin.
  const now = at('2026-12-11T13:10:00Z');
  const [from, to] = feedWindow('tonight', now, TZ);
  const d = (x: object) => ({ validWeekdays: [], _creationTime: 1, ...x });
  const evening = d({ validFromTime: '20:00', validToTime: '02:00' });
  assert.equal(dealIn([evening], from, to, TZ), evening);
  assert.equal(dealIn([d({ validWeekdays: [6], validFromTime: '20:00' })], from, to, TZ), null);
  assert.equal(dealIn([], from, to, TZ), null);
  // Saturday's page: Saturday's deal.
  const sat = d({ validWeekdays: [6], validFromTime: '20:00' });
  assert.equal(dealIn([sat], ...feedWindow('tomorrow', now, TZ), TZ), sat);
});

test('onePerPlace: the first of each place, rows without a place each count, capped', () => {
  const rows = [
    { _id: 'a', placeId: 'p1' },
    { _id: 'b', placeId: 'p1' },
    { _id: 'c' },
    { _id: 'd', placeId: null },
    { _id: 'e', placeId: 'p2' },
  ];
  assert.deepEqual(onePerPlace(rows, 10).map((r) => r._id), ['a', 'c', 'd', 'e']);
  assert.deepEqual(onePerPlace(rows, 2).map((r) => r._id), ['a', 'c']);
});
