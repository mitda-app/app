/// <reference types="node" />
// Run: node --test src/utils/map-pins.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { circleRing, pinsOf } from './map-pins.ts';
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
