/// <reference types="node" />
// Run: node --test src/screens/manage/guided/model.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { firstStart, greetingOf, practice } from './model.ts';

const at = (day: number, hour = 20) => new Date(2026, 11, day, hour).getTime();

test('a new event never starts in the past', () => {
  assert.equal(firstStart('20:00', at(29, 0), at(29, 18)), at(29, 20));
  assert.equal(firstStart('20:00', at(29, 0), at(29, 22)), at(30, 20));
  assert.equal(firstStart('20:00', at(31, 0), at(29, 22)), at(31, 20)); // a day picked in the week stays
});

test('the game has one real phone, and the wrong ones differ from it', () => {
  const sign = { color: 'sky', word: 'Fuchs' } as const;
  const cards = practice(sign, () => 0.5);
  assert.equal(cards.filter((c) => c.real).length, 1);
  const old = cards.find((c) => !c.real && !c.over)!;
  assert.notEqual(old.color, sign.color);
  assert.notEqual(old.word, sign.word);
  assert.equal(cards.find((c) => c.over)!.word, sign.word);
});

test('greetings follow the clock', () => {
  assert.deepEqual([7, 12, 18, 2].map(greetingOf), ['morning', 'day', 'evening', 'evening']);
});
