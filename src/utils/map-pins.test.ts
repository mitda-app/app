/// <reference types="node" />
// Run: node --test src/utils/map-pins.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { centreFor, circleRing, clusterPins, degPerPx, nearestFeature, pinBounds, pinsOf, withDeals, withQuiet, zoomAt, type Pin } from './map-pins.ts';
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

test('a pin carries the giveaway that is drawn first', () => {
  const g = (eventId: string, drawAt: number) => ({ eventId, prize: 'Tickets', count: 2, drawAt });
  const row = (id: string, giveaway: ReturnType<typeof g> | null) => ({ place: place(id), deal: null, categories: [], giveaway });
  const pins = pinsOf([row('a', null), row('a', g('late', 9)), row('a', g('soon', 5)), row('a', g('later', 7)), row('b', null)]);
  assert.deepEqual(pins.map((p) => p.giveaway?.eventId), ['soon', undefined]);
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

const pin = (id: string, lat: number, lng: number, quiet = false): Pin => ({ id, name: id, lat, lng, count: quiet ? 0 : 1, deal: false, categories: [], quiet });
const spot = (id: string, closed = false) => ({ _id: id, name: id, lat: 1, lng: 2, radiusM: null, categories: ['bar'], closed });

test('withQuiet: the day’s pin stays, every other Place is quiet, closed only dims today, an unknown day pin is kept', () => {
  const day = [pin('a', 1, 2), pin('z', 3, 4)];
  const pins = withQuiet(day, [spot('a', true), spot('b', true), spot('c')], true);
  assert.deepEqual(
    pins.map((p) => [p.id, !!p.quiet, !!p.closed]),
    [
      ['a', false, false],
      ['b', true, true],
      ['c', true, false],
      ['z', false, false],
    ],
  );
  assert.equal(withQuiet(day, [spot('b', true)], false)[0].closed, false);
  assert.equal(withQuiet(day, undefined, true), day);
});

test('degPerPx and zoomAt are each other’s inverse', () => {
  assert.ok(Math.abs(zoomAt(degPerPx(13.4)) - 13.4) < 1e-9);
});

test('centreFor: the pin ends up the given points above the middle', () => {
  const at = { lat: 50.83, lng: 12.92 };
  const c = centreFor(at, 14, { x: 0, y: 100 });
  assert.equal(c.lng, at.lng);
  // 100 points at zoom 14 near Chemnitz: about 300 m south.
  assert.ok(Math.abs(metersBetween(c, at) - 100 * degPerPx(14) * 111_320 * Math.cos((at.lat * Math.PI) / 180)) < 2);
  assert.ok(c.lat < at.lat);
});

test('clusterPins: only quiet pins gather, the day’s pins always stand, a free quiet pin waits for the quiet zoom', () => {
  const near = 10 * degPerPx(12); // 10 points apart at zoom 12
  const pins = [pin('a', 50.83, 12.92), pin('b', 50.83, 12.92 + near, true), pin('c', 50.83, 12.92 - near, true), pin('a2', 50.83, 12.92 + near / 2), pin('free', 50.9, 13.1), pin('lone', 50.7, 12.7, true)];
  const city = clusterPins(pins, 12.6, 14, 44);
  // Two day pins on top of each other and of a cluster: both stay, the cluster counts the quiet Places only.
  assert.deepEqual(city.pins.map((p) => p.id), ['a', 'a2', 'free']);
  assert.deepEqual(city.clusters.map((c) => [c.count, +c.lng.toFixed(6), +c.lat.toFixed(6)]), [[2, 12.92, 50.83]]);
  // Close up nothing gathers and every pin is there.
  assert.deepEqual(clusterPins(pins, 14, 14, 44), { pins, clusters: [] });
  // The selected Place is never gathered or left out; one quiet pin left alone is no cluster.
  const kept = clusterPins(pins, 12, 14, 44, 'b');
  assert.deepEqual(kept.pins.map((p) => p.id), ['a', 'b', 'a2', 'free']);
  assert.deepEqual(kept.clusters, []);
  assert.deepEqual(clusterPins(pins, 12, 14, 44, 'lone').pins.map((p) => p.id), ['a', 'a2', 'free', 'lone']);
});

test('clusterPins: far apart quiet pins make separate clusters, and the cluster id says its size', () => {
  const near = 10 * degPerPx(12);
  const pins = [pin('a', 50.8, 12.9, true), pin('b', 50.8, 12.9 + near, true), pin('c', 50.9, 13.1, true), pin('d', 50.9, 13.1 + near, true), pin('e', 50.9, 13.1 - near, true)];
  const { pins: own, clusters } = clusterPins(pins, 12, 14, 44);
  assert.deepEqual(own, []);
  assert.deepEqual(clusters.map((c) => [c.id, c.count]), [['cluster-a-2', 2], ['cluster-c-3', 3]]);
});

test('withDeals: a deal Place without an event gets its own pin with the mark, one with a pin keeps it and gets the mark', () => {
  const day = [pin('a', 1, 2), { ...pin('b', 1, 2), deal: true }];
  const place = (id: string) => ({ _id: id, name: id, lat: 5, lng: 6, radiusM: null, categories: ['bar'] });
  const pins = withDeals(day, [place('a'), place('new')]);
  assert.deepEqual(
    pins.map((p) => [p.id, p.count, p.deal, !!p.quiet]),
    [
      ['a', 1, true, false],
      ['b', 1, true, false],
      ['new', 0, true, false],
    ],
  );
  assert.equal(pins[0].lat, 1);
  assert.deepEqual(withDeals(day, []), day);
});

test('a tap between two close pins takes the nearer one, whatever order the map lists them in', () => {
  const at = (id: string, lng: number, lat: number) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { id } }) as GeoJSON.Feature;
  const [a, b] = [at('a', 12.9, 50.83), at('b', 12.9004, 50.83)];
  assert.equal(nearestFeature({ lngLat: [12.9003, 50.83], features: [a, b] })?.properties?.id, 'b');
  assert.equal(nearestFeature({ lngLat: [12.9001, 50.83], features: [b, a] })?.properties?.id, 'a');
  assert.equal(nearestFeature({ lngLat: [12.9, 50.83], features: [] }), undefined);
});
