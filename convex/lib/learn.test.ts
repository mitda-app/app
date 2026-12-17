/// <reference types="node" />
// Run: node --test convex/lib/learn.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fitHours, fitWeights, nearest, outcomeOf, partOf, rareOf, textHash, type Outcome } from './learn.ts';

// A fixed pseudo-random stream, so the test is the same every run.
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const row = (x: Outcome['x'], p: number, more: Partial<Outcome> = {}): Outcome => ({ x, pos: 0, opened: rnd() < p, isPlace: true, cat: 'bar', part: 'night', ...more });

test('fitWeights: too little to learn from leaves the weights alone', () => {
  assert.equal(fitWeights(Array.from({ length: 500 }, () => row({}, 0.3))), null);
});

test('fitWeights: a signal that predicts opens more than we guessed gets a bigger exponent, one that predicts nothing a smaller one', () => {
  // The truth of this world: an interest match triples the odds of an open (we guessed ×1.5), a deal does nothing (we guessed ×1.2).
  const rows = Array.from({ length: 6000 }, (_, i) => {
    const interest = i % 2 === 0;
    const deal = i % 3 === 0;
    return row({ ...(interest ? { interest: 1.5 } : null), ...(deal ? { deal: 1.2 } : null) }, interest ? 0.36 : 0.16);
  });
  const fit = fitWeights(rows);
  assert.ok(fit && fit.scale > 0);
  assert.ok((fit.weights.interest ?? 1) > (fit.weights.deal ?? 1));
  assert.ok((fit.weights.deal ?? 1) < 1);
  for (const w of Object.values(fit.weights)) assert.ok(w >= 0.5 && w <= 2);
  assert.equal(fit.weights.crew, undefined); // never seen: stays at 1
});

test('fitWeights: a score that does not predict opens changes nothing', () => {
  const rows = Array.from({ length: 4000 }, (_, i) => row(i % 2 ? { interest: 1.5 } : {}, i % 2 ? 0.1 : 0.3));
  assert.equal(fitWeights(rows), null);
});

test('fitHours: a category opened far more at night gets its lift there, and a thin sample says nothing', () => {
  const rows = [
    ...Array.from({ length: 300 }, (_, i) => row({}, 0, { opened: i % 2 === 0 })), // bar, night: every second
    ...Array.from({ length: 300 }, (_, i) => row({}, 0, { part: 'morning', opened: i % 10 === 0 })), // bar, morning: every tenth
    ...Array.from({ length: 10 }, () => row({}, 0, { cat: 'cafe', part: 'morning', opened: true })),
  ];
  const hours = fitHours(rows);
  assert.ok(hours['bar|night'] > 1 && hours['bar|morning'] < 1);
  assert.equal(hours['cafe|morning'], undefined);
});

test('rareOf: the places hardly shown', () => {
  const rows = Array.from({ length: 12 }, () => row({}, 0, { item: 'a' }));
  assert.deepEqual(rareOf(['a', 'b'], rows), ['b']);
});

test('partOf and textHash', () => {
  assert.deepEqual([4, 5, 11, 17, 22, 0].map(partOf), ['night', 'morning', 'day', 'evening', 'night', 'night']);
  assert.equal(textHash('Bar'), textHash('Bar'));
  assert.notEqual(textHash('Bar'), textHash('Bars'));
});

test('nearest: the closest vectors first, none below the floor, never itself', () => {
  const near = nearest(
    [
      { id: 'a', vector: [1, 0] },
      { id: 'b', vector: [2, 0.2] },
      { id: 'c', vector: [1, 1] },
      { id: 'd', vector: [0, 1] },
    ],
    0.7,
  );
  assert.deepEqual(near.get('a')!.map((x) => x.id), ['b', 'c']);
  assert.equal(near.get('a')!.some((x) => x.id === 'd'), false);
});

test('outcomeOf: takes a card as the app sends it, and nothing else', () => {
  const card = { key: 'k'.repeat(20), pos: 2, isPlace: true, item: 'p1', cat: 'bar', part: 'night', x: { tier: 1.5, bogus: 3, deal: 99, crew: 1 } };
  assert.deepEqual(outcomeOf(card), { key: card.key, pos: 2, isPlace: true, item: 'p1', cat: 'bar', part: 'night', x: { tier: 1.5 } });
  assert.equal(outcomeOf({ ...card, isPlace: false })!.item, undefined);
  for (const bad of [null, 'x', { ...card, key: 'short' }, { ...card, part: 'noon' }, { ...card, pos: -1 }, { ...card, cat: 5 }]) assert.equal(outcomeOf(bad), null);
});
