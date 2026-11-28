/// <reference types="node" />
// Run: node --test convex/lib/osmHours.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { metres, nameMatches, parseOpeningHours } from './osmHours.ts';

const h = (from: number, to: number) => ({ from: from * 60, to: to * 60 });

test('day ranges, lists and several time ranges', () => {
  assert.deepEqual(parseOpeningHours('Mo-Fr 11:30-14:00,18:00-23:00; Sa,Su 18:00-23:00'), [
    ...Array.from({ length: 5 }, () => [{ from: 690, to: 840 }, h(18, 23)]),
    [h(18, 23)],
    [h(18, 23)],
  ]);
});

test('past midnight, 24:00, 26:00 and day wrap', () => {
  const week = parseOpeningHours('Fr-Mo 18:00-03:00; Tu 20:00-24:00; We 18:00-26:00')!;
  assert.deepEqual(week[4], [h(18, 3)]);
  assert.deepEqual(week[0], [h(18, 3)]);
  assert.deepEqual(week[1], [h(20, 0)]);
  assert.deepEqual(week[2], [h(18, 2)]);
  assert.deepEqual(week[3], []);
});

test('no days = every day; off and later rules replace the day; 24/7', () => {
  assert.deepEqual(parseOpeningHours('18:00-01:00; Mo off; Su closed')!.map((d) => d.length), [0, 1, 1, 1, 1, 1, 0]);
  assert.deepEqual(parseOpeningHours('Mo-Su 10:00-20:00; Sa 10:00-16:00')![5], [h(10, 16)]);
  assert.deepEqual(parseOpeningHours('24/7'), Array.from({ length: 7 }, () => [h(0, 0)]));
  assert.deepEqual(parseOpeningHours('Mo 00:00-24:00')![0], [h(0, 0)]);
});

test('public holidays: "off" and "Su,PH" are dropped, the rest stays', () => {
  assert.deepEqual(parseOpeningHours('Mo-Sa 18:00-02:00; PH off')!.map((d) => d.length), [1, 1, 1, 1, 1, 1, 0]);
  assert.deepEqual(parseOpeningHours('Su,PH 10:00-18:00')![6], [h(10, 18)]);
  assert.equal(parseOpeningHours('Mo-Fr 18:00-02:00; PH 10:00-14:00'), null);
});

test('anything else is skipped, never guessed', () => {
  for (const value of [
    'Mo-Fr 18:00+',
    'Mo-Fr 18:00-02:00; Dec 24 off',
    'Apr-Oct: Mo-Su 12:00-22:00',
    'Mo-Fr 10:00-12:00, Sa 10:00-14:00',
    'sunrise-sunset',
    'Mo-Fr 18:00-02:00 "nach Vereinbarung"',
    'Mo 18:00-18:00',
    'Mo 18:00-25:70',
    'week 1-53/2 Fr 09:00-12:00',
    'Mo off',
    'by appointment',
    '',
  ]) {
    assert.equal(parseOpeningHours(value), null, value);
  }
});

test('loose name match', () => {
  assert.equal(nameMatches('Weltecho', 'Café Weltecho'), true);
  assert.equal(nameMatches('aaltra', 'AALTRA.'), true);
  assert.equal(nameMatches('Brauclub', 'Brauhaus'), false);
  assert.equal(nameMatches('Bar', 'Barbarossa'), false); // too short to count as "contained"
  assert.equal(nameMatches('', 'x'), false);
});

test('metres', () => {
  const d = metres({ lat: 50.83, lng: 12.92 }, { lat: 50.83, lng: 12.9207 });
  assert.ok(d > 45 && d < 55, String(d));
});
