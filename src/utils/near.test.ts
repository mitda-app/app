/// <reference types="node" />
// Run: node --test src/utils/near.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { byNearest, entranceFor, metersBetween, metersTo, near, onSite } from './near.ts';

const markt = { lat: 50.8323, lng: 12.9186 }; // Chemnitz, Markt
const uni = { lat: 50.8134, lng: 12.9295 }; // Reichenhainer Straße

test('straight-line metres', () => {
  assert.equal(metersBetween(markt, markt), 0);
  const m = metersBetween(markt, uni);
  assert.ok(m > 2150 && m < 2300, String(m));
  // One degree of latitude is about 111 km.
  assert.ok(Math.abs(metersBetween({ lat: 50, lng: 13 }, { lat: 51, lng: 13 }) - 111_195) < 100);
});

test('walking minutes up to 2 km, kilometres beyond', () => {
  assert.deepEqual(near(0, 'de'), { walkMin: 1 });
  // 1 km straight × 1.3 at 5 km/h = 15.6 min
  assert.deepEqual(near(1000, 'de'), { walkMin: 16 });
  assert.deepEqual(near(2000, 'de'), { walkMin: 31 });
  assert.deepEqual(near(2001, 'de'), { km: '2' });
  assert.deepEqual(near(4500, 'de'), { km: '4,5' });
  assert.deepEqual(near(4500, 'en'), { km: '4.5' });
  assert.deepEqual(near(12_340, 'de'), { km: '12,3' });
});

test('nearest first, unknown positions last, untouched without a position', () => {
  const far = { id: 'far', ...uni };
  const close = { id: 'close', lat: 50.833, lng: 12.919 };
  const nowhere = { id: 'nowhere' };
  const list: { id: string; lat?: number; lng?: number }[] = [nowhere, far, close];
  assert.deepEqual(byNearest(list, markt).map((x) => x.id), ['close', 'far', 'nowhere']);
  assert.equal(byNearest(list, undefined), list);
});

test('a big site: on it within the radius, else to the nearest entrance or the edge', () => {
  const north = (m: number) => ({ lat: markt.lat + m / 111_195, lng: markt.lng });
  const ground = { ...markt, radiusM: 300 };
  assert.equal(onSite(north(250), ground), true);
  assert.equal(onSite(north(250), markt), false); // a point has no inside
  assert.equal(metersTo(north(250), ground), 0);
  assert.ok(Math.abs(metersTo(north(1000), ground) - 700) < 1); // to the edge
  assert.ok(Math.abs(metersTo(north(1000), markt) - 1000) < 1); // a point: as before

  const gates = { ...ground, entrances: [{ name: 'Süd', ...north(-300) }, { name: 'Nord', ...north(300) }] };
  assert.equal(entranceFor(gates, north(1000)).name, 'Nord');
  assert.equal(entranceFor(gates).name, 'Süd'); // no position: the first one
  assert.deepEqual(entranceFor(ground, north(1000)), markt); // none: the pin
  assert.ok(Math.abs(metersTo(north(1000), gates) - 700) < 1);
  assert.equal(metersTo(north(100), gates), 0); // already inside: no walk to a gate
  // Sorting uses the same distance: the big ground's edge is nearer than the bar 500 m away.
  assert.deepEqual(byNearest([{ id: 'bar', ...north(500) }, { id: 'ground', ...north(-600), radiusM: 300 }], markt).map((x) => x.id), ['ground', 'bar']);
});
