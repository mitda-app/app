/// <reference types="node" />
// Run: node --test convex/lib/changes.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { changeOf, isOff, whenLabel } from './changes.ts';

const MIN = 60_000;
const TZ = 'Europe/Berlin';
const at = (s: string) => Date.parse(s);
const T = at('2026-11-27T20:00:00+01:00'); // a Friday
const known = { startsAt: T, placeId: 'weltecho', cancelled: false };

test('title, price and small time edits are silent', () => {
  assert.equal(changeOf(known, { ...known }), null);
  assert.equal(changeOf(known, { ...known, startsAt: T + 29 * MIN }), null);
  assert.equal(changeOf(known, { ...known, startsAt: T - 29 * MIN }), null);
});

test('a start that moves by 30 minutes or more, either way', () => {
  assert.deepEqual(changeOf(known, { ...known, startsAt: T + 30 * MIN }), { kind: 'event.moved', time: true, place: false });
  assert.equal(changeOf(known, { ...known, startsAt: T - 60 * MIN })?.kind, 'event.moved');
});

test('a new place; with a new time it is one notice', () => {
  assert.deepEqual(changeOf(known, { ...known, placeId: 'atomino' }), { kind: 'event.newPlace', time: false, place: true });
  assert.deepEqual(changeOf(known, { ...known, placeId: undefined }), { kind: 'event.newPlace', time: false, place: true });
  assert.deepEqual(changeOf(known, { startsAt: T + 60 * MIN, placeId: 'atomino', cancelled: false }), { kind: 'event.moved', time: true, place: true });
});

test('cancelled wins over everything else', () => {
  assert.equal(changeOf(known, { startsAt: T + 60 * MIN, placeId: 'atomino', cancelled: true })?.kind, 'event.cancelled');
});

test('back where it was, or already known as cancelled: nothing', () => {
  assert.equal(changeOf(known, { ...known, cancelled: false }), null); // cancelled and un-cancelled inside the window
  const off = { ...known, cancelled: true };
  assert.equal(changeOf(off, { ...off, startsAt: T + 60 * MIN }), null);
  assert.equal(changeOf(off, known), null); // un-cancelling alone is silent
  assert.equal(changeOf(off, { ...known, startsAt: T + 60 * MIN })?.kind, 'event.moved');
});

test('deleted or hidden is off like cancelled, back in review is not', () => {
  assert.deepEqual(['published', 'cancelled', 'hidden', 'draft'].map((status) => isOff({ status })), [false, true, true, false]);
});

test('whenLabel: weekday and time in the city, the date once it is a week away', () => {
  const now = at('2026-11-26T12:00:00+01:00');
  assert.equal(whenLabel(at('2026-11-27T21:00:00+01:00'), now, TZ), 'Fr., 21:00');
  assert.equal(whenLabel(at('2026-11-28T00:05:00+01:00'), now, TZ), 'Sa., 00:05');
  assert.equal(whenLabel(at('2026-12-04T21:30:00+01:00'), now, TZ), 'Fr., 4.12., 21:30');
});
