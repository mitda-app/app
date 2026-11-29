/// <reference types="node" />
// Run: node --test src/utils/map-pins.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { circleRing, pinBounds, pinsOf } from './map-pins.ts';
import { metersBetween } from './near.ts';

const place = (id: string) => ({ _id: id, name: id, lat: 1, lng: 2 }) as never;

test('one pin per place, counting events, flagging any deal, with its first entry’s categories', () => {
  const pins = pinsOf([
    { place: place('a'), deal: null, categories: ['club'] },
    { place: place('a'), deal: { title: 'x' } as never, categories: ['bar'] },
    { place: place('b'), deal: null, categories: [] },
    { place: null, deal: null, categories: [] },
  ]);
  assert.deepEqual(
    pins.map((p) => [p.id, p.count, p.deal, p.categories]),
    [
      ['a', 2, true, ['club']],
      ['b', 1, false, []],
    ],
  );
});

test('circleRing: a closed ring, every point the radius away', () => {
  const centre = { lat: 50.83, lng: 12.92 };
  const ring = circleRing(centre, 300, 12);
  assert.equal(ring.length, 13);
  assert.deepEqual(ring[0], ring[12]);
  for (const [lng, lat] of ring) assert.ok(Math.abs(metersBetween(centre, { lat, lng }) - 300) < 1);
});

test('pinBounds: around all pins, a single pin gets the minimum box around it, none without pins', () => {
  assert.equal(pinBounds([]), undefined);
  const [w, s, e, n] = pinBounds([
    { lat: 50.8, lng: 12.9 },
    { lat: 50.85, lng: 12.95 },
  ])!;
  assert.deepEqual([w, s, e, n].map((v) => +v.toFixed(6)), [12.9, 50.8, 12.95, 50.85]);
  const one = { lat: 50.83, lng: 12.92 };
  const [w1, s1, e1, n1] = pinBounds([one], 800)!;
  assert.ok(Math.abs(metersBetween({ lat: s1, lng: one.lng }, { lat: n1, lng: one.lng }) - 800) < 1);
  assert.ok(Math.abs(metersBetween({ lat: one.lat, lng: w1 }, { lat: one.lat, lng: e1 }) - 800) < 2);
});
