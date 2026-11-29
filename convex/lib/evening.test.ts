/// <reference types="node" />
// Run: node --test convex/lib/evening.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkStops, dealUntil, nightClock } from './evening.ts';
import { covers, spans } from './hours.ts';
import { buildEvening, placeStopType, type Candidate } from './surprise.ts';

const MIN = 60_000;
const now = Date.UTC(2026, 10, 28, 18, 0); // a quarter hour on the grid
const stop = (at: number, extra = {}) => ({ kind: 'place' as const, id: 'p', at, ...extra });

test('checkStops takes 1–4 stops in order and returns the end', () => {
  const { stops, endsAt } = checkStops([stop(now, { mode: 'walk' }), stop(now + 90 * MIN, { end: now + 180 * MIN, mode: 'transit' })], now);
  assert.equal(stops[0].mode, undefined); // the start has no way there
  assert.equal(stops[1].mode, 'transit');
  assert.equal(endsAt, now + 180 * MIN);
  assert.equal(checkStops([stop(now)], now).endsAt, now);
});

test('checkStops refuses bad evenings', () => {
  assert.throws(() => checkStops([], now));
  assert.throws(() => checkStops(Array.from({ length: 5 }, (_, i) => stop(now + i * MIN)), now));
  assert.throws(() => checkStops([stop(now + 60 * MIN), stop(now)], now)); // out of order
  assert.throws(() => checkStops([stop(now, { end: now - MIN })], now));
  assert.throws(() => checkStops([stop(now, { end: now + 13 * 60 * MIN })], now));
  assert.throws(() => checkStops([stop(now - 7 * 60 * MIN)], now)); // long over
  assert.throws(() => checkStops([stop(NaN)], now));
  assert.throws(() => checkStops([stop(now), stop(now + 25 * 60 * MIN)], now));
});

test('dealUntil: last valid quarter hour, capped at the window', () => {
  const until = (end: number) => (ms: number) => ms <= end;
  assert.equal(dealUntil(until(now + 60 * MIN), now + 10 * MIN, now + 8 * 60 * MIN), now + 60 * MIN);
  assert.equal(dealUntil(until(now + 50 * MIN), now + 10 * MIN, now + 8 * 60 * MIN), now + 45 * MIN); // never promises too much
  assert.equal(dealUntil(until(now + 10 * MIN), now + 10 * MIN, now + 8 * 60 * MIN), now + 10 * MIN);
  assert.equal(dealUntil(until(Infinity), now + 10 * MIN, now + 100 * MIN), now + 100 * MIN);
  assert.equal(dealUntil(until(now), now + 10 * MIN, now + 100 * MIN), null);
});

test('nightClock: after midnight it is still last night, so the Friday bar is open at 00:30', () => {
  const tz = 'Europe/Berlin';
  const now = Date.UTC(2026, 10, 27, 23, 30); // Sat 00:30 Berlin
  const { day, midnight } = nightClock(now, tz);
  assert.equal(midnight, Date.UTC(2026, 10, 26, 23)); // Fri 00:00 Berlin
  assert.equal(day.weekday, 5);
  // Fridays 18:00–02:00, closed on Saturdays: read for that night, 00:30–01:30 is open.
  const fri = { week: [[], [], [], [], [{ from: 18 * 60, to: 2 * 60 }], [], []] };
  const at = (ms: number) => (ms - midnight) / MIN;
  assert.ok(covers(spans(fri, day, 2), at(now), at(now + 60 * MIN)));
  assert.equal(nightClock(Date.UTC(2026, 10, 27, 19), tz).midnight, Date.UTC(2026, 10, 26, 23)); // Fri 20:00: same night
  // DST ends 25 Oct 03:00: at 01:30 the night's midnight is still CEST.
  assert.equal(nightClock(Date.UTC(2026, 9, 24, 23, 30), tz).midnight, Date.UTC(2026, 9, 23, 22));
});

test('at 00:30 the engine still offers the bar and the club, not the café', () => {
  const now = Date.UTC(2026, 10, 27, 23, 30); // Sat 00:30 Berlin
  const p = (id: string, cat: string, i: number): Candidate => ({ id, kind: 'place', type: placeStopType([cat])!, lat: 50.83, lng: 12.92 + i * 0.0015, start: null, end: null, setting: 'indoor', categories: [cat], price: 1, dealAt: () => false });
  const { midnight } = nightClock(now, 'Europe/Berlin');
  const evening = buildEvening([p('bar1', 'bar', 0), p('club1', 'club', 1), p('cafe1', 'cafe', 2)], { now, windowEnd: Date.UTC(2026, 10, 28, 1), budget: 2, seed: 1, weather: () => 1, midnight });
  assert.deepEqual(evening?.stops.map((s) => s.id), ['bar1', 'club1']);
});
