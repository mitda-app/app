import assert from 'node:assert/strict';
import { test } from 'node:test';

import { stripped, wasPurged } from './purge.ts';

const gone = new Set(['p1', 'e1', 's1']);

test('arrays lose the gone ids; emptied optional ones are unset', () => {
  assert.deepEqual(stripped('places', { like: ['p1', 'p2'], also: ['p1'] }, gone), { like: ['p2'], also: undefined });
  assert.equal(stripped('places', { like: ['p2'] }, gone), null);
  assert.deepEqual(stripped('lists', { items: [{ kind: 'event', id: 'e1' }, { kind: 'place', id: 'p2' }] }, gone), { items: [{ kind: 'place', id: 'p2' }] });
  assert.deepEqual(stripped('walks', { near: [{ id: 'p1', min: 3 }] }, gone), { near: [] });
});

test('a plan goes when its winner or its last option went', () => {
  assert.equal(stripped('plans', { eventIds: ['e1', 'e2'], winnerId: 'e1' }, gone), 'delete');
  assert.equal(stripped('plans', { eventIds: ['e1'], placeIds: ['p1'] }, gone), 'delete');
  assert.deepEqual(stripped('plans', { eventIds: ['e1', 'e2'] }, gone), { eventIds: ['e2'] });
  assert.equal(stripped('plans', { eventIds: ['e2'], placeIds: [] }, gone), null);
});

test('rows about a gone thing go or forget it', () => {
  assert.equal(stripped('visits', { placeId: 'p2', seriesId: 's1' }, gone), 'delete');
  assert.equal(stripped('notifications', { target: 'e1' }, gone), 'delete');
  assert.deepEqual(stripped('users', { less: { categories: [], places: ['p1'], series: ['s2'] } }, gone), { less: { categories: [], places: [], series: ['s2'] } });
  assert.deepEqual(stripped('gatherings', { where: { kind: 'place', placeId: 'p1' } }, gone, { p1: 'Weltecho' }), { where: { kind: 'spot', label: 'Weltecho' } });
  assert.equal(stripped('followNews', { items: [{ id: 'e1' }, { id: 'x', placeId: 'p1' }] }, gone), 'delete');
  assert.deepEqual(stripped('requests', { placeId: 'p1', status: 'pending' }, gone), { placeId: undefined, status: 'rejected', rejectReason: 'Place gelöscht' });
});

test('a deleted Place is known again by its name close by', () => {
  const tombs = [{ name: 'Weltecho', lat: 50.83, lng: 12.92 }, { name: 'No pin' }];
  assert.equal(wasPurged({ name: 'Weltecho', lat: 50.8301, lng: 12.9201 }, tombs), true);
  assert.equal(wasPurged({ name: 'Weltecho', lat: 50.9, lng: 12.92 }, tombs), false); // far away: another one
  assert.equal(wasPurged({ name: 'Atomino', lat: 50.83, lng: 12.92 }, tombs), false);
});
