/// <reference types="node" />
// Run: node --test convex/lib/surprise.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildEvenings, eventPriceLevel, placeStopType, type Candidate, type Options } from './surprise.ts';

const MIN = 60_000;
const NOW = Date.UTC(2026, 10, 27, 17); // 18:00 Berlin
const opts: Options = { now: NOW, windowEnd: NOW + 8 * 60 * MIN, budget: 2, seed: 1, weather: () => 1 };
// ~100 m apart per step east, all walkable.
const place = (id: string, cat: string, i: number, r: Partial<Candidate> = {}): Candidate => ({
  id, kind: 'place', type: placeStopType([cat])!, lat: 50.83, lng: 12.92 + i * 0.0015, start: null, end: null,
  setting: 'indoor', categories: [cat], price: 1, dealAt: () => false, ...r,
});
const event = (id: string, startMin: number, i: number, r: Partial<Candidate> = {}): Candidate => ({
  id, kind: 'event', type: 'event', lat: 50.83, lng: 12.92 + i * 0.0015, start: NOW + startMin * MIN, end: null,
  setting: 'indoor', categories: ['music'], price: 1, dealAt: () => false, ...r,
});

test('builds a bar → event → bar evening around an event, in time order', () => {
  const evenings = buildEvenings([place('b1', 'bar', 0), event('e1', 180, 1), place('b2', 'bar', 2)], opts);
  assert.ok(evenings.length >= 1);
  const top = evenings[0];
  assert.deepEqual(top.relaxed, []);
  assert.equal(top.stops.length, 3);
  assert.deepEqual(top.stops.map((s) => s.kind), ['place', 'event', 'place']);
  for (let i = 1; i < top.stops.length; i++) assert.ok(top.stops[i].at > top.stops[i - 1].at);
});

test('same seed, same evening; deals win', () => {
  const cands = [place('b1', 'bar', 0), place('b2', 'bar', 1, { dealAt: () => true }), event('e1', 60, 2)];
  assert.deepEqual(buildEvenings(cands, opts), buildEvenings(cands, opts));
  assert.ok(buildEvenings(cands, opts)[0].stops.some((s) => s.id === 'b2'));
});

test('far stops relax the distance first and say so', () => {
  const far = [place('b1', 'bar', 0), place('b2', 'bar', 100), place('c1', 'club', 200)]; // ~15 km apart
  const [top] = buildEvenings(far, opts);
  assert.deepEqual(top.relaxed, ['distance']);
});

test('budget is a constraint until relaxed', () => {
  const pricey = [place('b1', 'bar', 0, { price: 3 }), place('c1', 'club', 1, { price: 3 })];
  assert.deepEqual(buildEvenings(pricey, opts)[0].relaxed, ['distance', 'budget']);
});

test('Kneipentour: only bars, starts at the given bar', () => {
  const cands = [place('b1', 'bar', 0), place('b2', 'bar', 1), place('b3', 'bar', 2), place('b4', 'bar', 3), place('c1', 'club', 4), event('e1', 60, 5)];
  const [top] = buildEvenings(cands, { ...opts, tour: true, startId: 'b3' });
  assert.equal(top.stops.length, 4);
  assert.equal(top.stops[0].id, 'b3');
  assert.ok(top.stops.every((s) => s.id.startsWith('b')));
});

test('rain pushes the outdoor beer garden out', () => {
  const cands = [place('g1', 'beergarden', 0, { setting: 'outdoor' }), place('b1', 'bar', 1), place('c1', 'club', 2)];
  const rain: Options = { ...opts, weather: (_f, _t, s) => (s === 'outdoor' ? 0.3 : 1.3) };
  assert.ok(!buildEvenings(cands, rain)[0].stops.some((s) => s.id === 'g1'));
});

test('nothing combines → best single picks', () => {
  const evenings = buildEvenings([place('b1', 'bar', 0)], opts);
  assert.equal(evenings.length, 1);
  assert.equal(evenings[0].single, true);
  assert.deepEqual(buildEvenings([], opts), []);
});

test('price levels', () => {
  assert.equal(eventPriceLevel(true, null), 1);
  assert.equal(eventPriceLevel(false, 800), 1);
  assert.equal(eventPriceLevel(false, 2000), 2);
  assert.equal(eventPriceLevel(false, 4000), 3);
  assert.equal(placeStopType(['market']), null);
});
