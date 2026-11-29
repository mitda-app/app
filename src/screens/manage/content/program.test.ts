/// <reference types="node" />
// Run: node --test src/screens/manage/content/program.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, tierProblems, weekStartOf } from './program.ts';

test('a week starts on Monday at local midnight, also for a Sunday', () => {
  const monday = new Date(2026, 10, 23).getTime();
  assert.equal(weekStartOf(new Date(2026, 10, 26, 21, 30).getTime()), monday); // Thursday
  assert.equal(weekStartOf(new Date(2026, 10, 29, 23, 59).getTime()), monday); // Sunday
  assert.equal(weekStartOf(monday), monday);
  assert.equal(addDays(monday, 7), new Date(2026, 10, 30).getTime());
});

test('tier problems: duplicate size, short perk, regular price not above the price', () => {
  assert.deepEqual(
    tierProblems([
      { size: 4, perk: 'Runde Shots' },
      { size: 6, perk: ' ' },
      { size: 8, perk: 'Pitcher', price: 900, regularPrice: 900 },
      { size: 10, perk: 'Pitcher', price: 900, regularPrice: 1800 },
    ]),
    [undefined, 'perk', 'price', undefined],
  );
  assert.deepEqual(tierProblems([{ size: 4, perk: 'ok' }, { size: 4, perk: 'ok' }]), ['duplicate', 'duplicate']);
});
