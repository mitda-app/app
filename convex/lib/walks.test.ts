/// <reference types="node" />
// Run: node --test convex/lib/walks.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { lookup, MAX_MANY, nearby, oneToManyUrl, toNear } from './walks.ts';

const a = { id: 'a', lat: 50.8320, lng: 12.9200 };
const b = { id: 'b', lat: 50.8330, lng: 12.9210 }; // ~130 m
const c = { id: 'c', lat: 50.8490, lng: 12.9200 }; // ~1.9 km
const far = { id: 'far', lat: 50.9000, lng: 12.9200 };

test('nearby: others within 2 km, nearest first, capped', () => {
  assert.deepEqual(nearby(a, [far, c, a, b]).map((p) => p.id), ['b', 'c']);
  const many = Array.from({ length: 200 }, (_, i) => ({ id: `p${i}`, lat: a.lat + i * 1e-5, lng: a.lng }));
  assert.equal(nearby(a, many).length, MAX_MANY);
});

test('oneToManyUrl: v1 one-to-many, WALK, lat;lng pairs', () => {
  const u = new URL(oneToManyUrl('http://m/', a, [b, c]));
  assert.equal(u.pathname, '/api/v1/one-to-many');
  assert.equal(u.searchParams.get('one'), '50.832;12.92');
  assert.equal(u.searchParams.get('many'), '50.833;12.921,50.849;12.92');
  assert.equal(u.searchParams.get('mode'), 'WALK');
  assert.equal(u.searchParams.get('max'), '1800');
  assert.equal(u.searchParams.get('arriveBy'), 'false');
});

test('toNear: minutes rounded up, no path and too long dropped', () => {
  assert.deepEqual(toNear([b, c, far], [{ duration: 121 }, {}, { duration: 1801 }]), [{ id: 'b', min: 3 }]);
  assert.deepEqual(toNear([b], [{ duration: 0 }]), [{ id: 'b', min: 1 }]);
});

test('lookup is symmetric', () => {
  const walk = lookup([{ placeId: 'a', near: [{ id: 'b', min: 3 }] }, { placeId: 'c', near: [{ id: 'a', min: 25 }, { id: 'b', min: 24 }] }]);
  assert.equal(walk('a', 'b'), 3);
  assert.equal(walk('b', 'a'), 3);
  assert.equal(walk('a', 'c'), 25);
  assert.equal(walk('b', 'far'), undefined);
});
