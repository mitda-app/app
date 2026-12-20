/// <reference types="node" />
// Run: node --test src/screens/kino/filter-core.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyKinoFilters, slotOf } from './filter-core.ts';

// Monday 21.12.2026 in Berlin (UTC+1): hh:mm local as ms.
const at = (h: number, m = 0) => Date.UTC(2026, 11, 21, h - 1, m);
const film = (id: string, moods: string[], minutes: number | null, ...shows: [number, boolean][]) => ({ id, moods, minutes, showings: shows.map(([startsAt, ov]) => ({ startsAt, ov })) });
const films = [
  film('dune', ['big'], 151, [at(18, 40), false], [at(19, 50), true]),
  film('urlaub', ['laugh'], 117, [at(20, 10), false]),
  film('late', ['laugh'], null, [at(24, 30), false]),
];
const ids = (list: readonly { id: string }[]) => list.map((x) => x.id);

test('slots by the local clock: before 18, 18 to 20, from 20 and past midnight', () => {
  assert.equal(slotOf(at(17, 59)), 'early');
  assert.equal(slotOf(at(18)), 'mid');
  assert.equal(slotOf(at(20)), 'late');
  assert.equal(slotOf(at(24, 30)), 'late');
});

test('nothing picked keeps every film and every showing', () => {
  assert.deepEqual(applyKinoFilters(films, { moods: [] }), films);
});

test('moods are any-of; short needs a known length under two hours', () => {
  assert.deepEqual(ids(applyKinoFilters(films, { moods: ['big', 'laugh'] })), ['dune', 'urlaub', 'late']);
  assert.deepEqual(ids(applyKinoFilters(films, { moods: [], short: true })), ['urlaub']);
});

test('time and OV keep only the showings that fit, and drop a film with none', () => {
  const ov = applyKinoFilters(films, { moods: [], ov: true });
  assert.deepEqual(ids(ov), ['dune']);
  assert.equal(ov[0].showings.length, 1);
  assert.deepEqual(ids(applyKinoFilters(films, { moods: [], slot: 'late' })), ['urlaub', 'late']);
});
