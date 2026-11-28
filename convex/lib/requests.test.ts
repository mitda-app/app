/// <reference types="node" />
// Run: node --test convex/lib/requests.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { sameName } from './requests.ts';

const place = (name: string, over: object = {}) => ({ _id: name, cityId: 'c', name, address: 'x', status: 'published', ...over });

test('matches a listed place by name, case, accents and punctuation aside', () => {
  const places = [place('Café Moskau'), place('Weltecho')];
  assert.equal(sameName(places, 'c', 'cafe moskau!')?.name, 'Café Moskau');
  assert.equal(sameName(places, 'c', 'WELT-ECHO')?.name, 'Weltecho');
});

test('no match across cities, for hidden places, or for names too short to mean anything', () => {
  assert.equal(sameName([place('Weltecho', { cityId: 'd' })], 'c', 'Weltecho'), undefined);
  assert.equal(sameName([place('Weltecho', { status: 'hidden' })], 'c', 'Weltecho'), undefined);
  assert.equal(sameName([place('Ab')], 'c', 'ab'), undefined);
});
