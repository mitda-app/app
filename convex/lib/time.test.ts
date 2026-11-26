/// <reference types="node" />
// Run: node --test convex/lib/time.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { feedWindow, fromWallClock, nightDay } from './time.ts';

const TZ = 'Europe/Berlin';
const iso = (ms: number) => new Date(ms).toISOString();

test('fromWallClock handles winter and summer offsets', () => {
  assert.equal(iso(fromWallClock(2026, 1, 15, 20, TZ)), '2026-01-15T19:00:00.000Z');
  assert.equal(iso(fromWallClock(2026, 7, 15, 20, TZ)), '2026-07-15T18:00:00.000Z');
  // DST switch night (29 Mar 2026): 06:00 is already CEST
  assert.equal(iso(fromWallClock(2026, 3, 29, 6, TZ)), '2026-03-29T04:00:00.000Z');
});

test('tonight ends 06:00 next morning, or this morning after midnight', () => {
  const wed20 = Date.parse('2026-11-25T19:00:00Z'); // Wed 20:00 Berlin
  assert.deepEqual(feedWindow('tonight', wed20, TZ).map(iso), [iso(wed20), '2026-11-26T05:00:00.000Z']);
  const thu02 = Date.parse('2026-11-26T01:00:00Z'); // Thu 02:00 Berlin
  assert.equal(iso(feedWindow('tonight', thu02, TZ)[1]), '2026-11-26T05:00:00.000Z');
});

test('weekend is Fri 17:00 → Mon 06:00, starting now once it has begun', () => {
  const wed = Date.parse('2026-11-25T10:00:00Z');
  assert.deepEqual(feedWindow('weekend', wed, TZ).map(iso), ['2026-11-27T16:00:00.000Z', '2026-11-30T05:00:00.000Z']);
  const sat = Date.parse('2026-11-28T12:00:00Z');
  assert.deepEqual(feedWindow('weekend', sat, TZ).map(iso), [iso(sat), '2026-11-30T05:00:00.000Z']);
  const sun = Date.parse('2026-11-29T12:00:00Z');
  assert.equal(iso(feedWindow('weekend', sun, TZ)[1]), '2026-11-30T05:00:00.000Z');
});

test('tomorrow starts where tonight ends; week runs seven nights', () => {
  const wed20 = Date.parse('2026-11-25T19:00:00Z'); // Wed 20:00 Berlin
  assert.deepEqual(feedWindow('tomorrow', wed20, TZ).map(iso), ['2026-11-26T05:00:00.000Z', '2026-11-27T05:00:00.000Z']);
  const thu02 = Date.parse('2026-11-26T01:00:00Z'); // Thu 02:00 Berlin: still Wednesday night
  assert.equal(iso(feedWindow('tomorrow', thu02, TZ)[0]), '2026-11-26T05:00:00.000Z');
  assert.deepEqual(feedWindow('week', wed20, TZ).map(iso), [iso(wed20), '2026-12-02T05:00:00.000Z']);
});

test('single days follow tomorrow: 06:00 → 06:00, counted from tonight', () => {
  const wed20 = Date.parse('2026-11-25T19:00:00Z'); // Wed 20:00 Berlin
  assert.deepEqual(feedWindow('day2', wed20, TZ).map(iso), ['2026-11-27T05:00:00.000Z', '2026-11-28T05:00:00.000Z']);
  assert.equal(feedWindow('day2', wed20, TZ)[0], feedWindow('tomorrow', wed20, TZ)[1]);
  // Over the month's end.
  assert.deepEqual(feedWindow('day6', wed20, TZ).map(iso), ['2026-12-01T05:00:00.000Z', '2026-12-02T05:00:00.000Z']);
  assert.equal(feedWindow('day6', wed20, TZ)[1], feedWindow('week', wed20, TZ)[1]);
  const thu02 = Date.parse('2026-11-26T01:00:00Z'); // Thu 02:00 Berlin: still Wednesday night
  assert.deepEqual(feedWindow('day2', thu02, TZ), feedWindow('day2', wed20, TZ));
  // Across the switch to summer time (29 Mar 2026) the night still ends at 06:00 local.
  const fri = Date.parse('2026-03-27T19:00:00Z');
  assert.deepEqual(feedWindow('day2', fri, TZ).map(iso), ['2026-03-29T04:00:00.000Z', '2026-03-30T04:00:00.000Z']);
});

test('nightDay names the day a night starts on', () => {
  const wed20 = Date.parse('2026-11-25T19:00:00Z');
  assert.equal(iso(nightDay(0, wed20, TZ)), '2026-11-25T11:00:00.000Z');
  assert.equal(iso(nightDay(3, wed20, TZ)), '2026-11-28T11:00:00.000Z'); // Saturday
  const thu02 = Date.parse('2026-11-26T01:00:00Z'); // after midnight it is still Wednesday's night
  assert.equal(nightDay(0, thu02, TZ), nightDay(0, wed20, TZ));
});
