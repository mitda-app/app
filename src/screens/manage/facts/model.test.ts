/// <reference types="node" />
// Run: node --test src/screens/manage/facts/model.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EVENT_FACTS, expectOf, PLACE_FACTS } from '../../../../convex/lib/facts.ts';
import { clip, EVENT_KEYS, factHref, host, isWide, missingFacts, PLACE_KEYS, programShort, same } from './model.ts';

test('every fact has its keys, in the contract', () => {
  assert.deepEqual(Object.keys(PLACE_KEYS), [...PLACE_FACTS]);
  assert.deepEqual(Object.keys(EVENT_KEYS), [...EVENT_FACTS]);
});

test('expect covers only the keys of the fact, whatever else the card holds', () => {
  const card = { isFree: false, priceMin: 500, priceMax: null, title: 'A' };
  assert.equal(expectOf(card, EVENT_KEYS.price), expectOf({ ...card, title: 'B' }, EVENT_KEYS.price));
  assert.notEqual(expectOf(card, EVENT_KEYS.price), expectOf({ ...card, priceMin: 600 }, EVENT_KEYS.price));
  assert.equal(expectOf(card, EVENT_KEYS.picture), '[]');
});

test('missing facts keep the tile order', () => {
  const facts = { a: { state: 'ok' }, b: { state: 'missing' }, c: { state: 'guess' }, d: { state: 'missing' } };
  assert.deepEqual(missingFacts(['d', 'a', 'b', 'c'], facts), ['d', 'b']);
});

test('long values take a row of their own', () => {
  assert.equal(isWide('Di – Sa 17–1 …'), false);
  assert.equal(isWide('Hauptstraße 12, 35037 Marburg'), true);
});

test('same compares plain data, null and undefined alike', () => {
  assert.equal(same({ a: [1, 2] }, { a: [1, 2] }), true);
  assert.equal(same(null, undefined), true);
  assert.equal(same([1], [2]), false);
});

test('a link shows as its host', () => {
  assert.equal(host('https://www.alte-muehle.de/kontakt?x=1'), 'alte-muehle.de');
  assert.equal(host('tickets.example.org'), 'tickets.example.org');
});

test('a programme shows its count and first names', () => {
  assert.equal(programShort([]), undefined);
  assert.equal(programShort([{ title: 'Anna' }]), '1 · Anna');
  assert.equal(programShort([{ title: 'Anna' }, { title: 'Ben' }, { title: 'Cem' }]), '3 · Anna, Ben …');
});

test('a fact has one address, and a long value is cut for the line above its editor', () => {
  assert.equal(factHref('place', 'a b', 'hours'), '/fact?kind=place&id=a%20b&fact=hours');
  assert.equal(clip('Di – Sa 17–1'), 'Di – Sa 17–1');
  assert.equal(clip('x'.repeat(200)), `${'x'.repeat(120)} …`);
});
