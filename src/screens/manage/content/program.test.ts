/// <reference types="node" />
// Run: node --test src/screens/manage/content/program.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, tierProblems, tiersOf, weekStartOf } from './program.ts';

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

test('the deal form starts with the deal, the template of a tip or one empty step; a tip sets the smallest group', () => {
  const words = (field: string) => `<${field}>`;
  const empty = { perkFree: '', condition: '', price: undefined, regularPrice: undefined };
  const source = { tiers: [{ minGroupSize: 6, perk: 'Pitcher', perkAlcoholFree: 'Limo', condition: null, price: 900, regularPrice: 1800 }, { minGroupSize: 4, perk: 'Shots' }] };
  const six = { key: 0, size: 6, perk: 'Pitcher', perkFree: 'Limo', condition: '', price: 900, regularPrice: 1800 };
  assert.deepEqual(tiersOf(source, undefined, undefined, words), [six, { ...empty, key: 1, size: 4, perk: 'Shots' }]);
  assert.deepEqual(tiersOf(source, { size: 3 }, undefined, words).map((x) => x.size), [5, 3]);
  assert.deepEqual(tiersOf(undefined, { size: 5 }, { sizes: [4, 8] }, words), [{ ...empty, key: 0, size: 5, perk: '<perk1>' }, { ...empty, key: 1, size: 9, perk: '<perk2>' }]);
  assert.equal(tiersOf(undefined, { size: 4 }, { sizes: [4], free: true }, words)[0].perkFree, '<perkFree>');
  assert.deepEqual(tiersOf(undefined, undefined, undefined, words), [{ ...empty, key: 0, size: 4, perk: '' }]);
});
