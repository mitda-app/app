/// <reference types="node" />
// Run: node --test src/utils/map-pins.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pinsOf } from './map-pins.ts';

const place = (id: string) => ({ _id: id, name: id, lat: 1, lng: 2 }) as never;

test('one pin per place, counting events and flagging any deal', () => {
  const pins = pinsOf([
    { place: place('a'), deal: null },
    { place: place('a'), deal: { title: 'x' } as never },
    { place: place('b'), deal: null },
    { place: null, deal: null },
  ]);
  assert.deepEqual(
    pins.map((p) => [p.id, p.count, p.deal]),
    [
      ['a', 2, true],
      ['b', 1, false],
    ],
  );
});
