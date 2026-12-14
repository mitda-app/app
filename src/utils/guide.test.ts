/// <reference types="node" />
// Run: node --test src/utils/guide.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bandPicks, byText, countWord, linkLabel } from './guide.ts';

test('countWord: "Places" only when we know there is no event in the list', () => {
  assert.equal(countWord(0), 'places');
  assert.equal(countWord(2), 'things');
  assert.equal(countWord(undefined), 'things');
});

test('byText: first name and role; the house has no role', () => {
  assert.equal(byText({ first: 'Mara', role: 'Barkeeperin' }), 'Mara · Barkeeperin');
  assert.equal(byText({ first: 'mitda Redaktion', role: '' }), 'mitda Redaktion');
});

test('linkLabel: the host without www, path or query', () => {
  assert.equal(linkLabel('https://www.instagram.com/mara.lindner/'), 'instagram.com');
  assert.equal(linkLabel('https://mara.example?x=1'), 'mara.example');
});

test('bandPicks: two locals and one of the house, else whatever there is, never more than three', () => {
  assert.deepEqual(bandPicks({ people: ['a', 'b', 'c'], house: ['x', 'y'] }), ['a', 'b', 'x']);
  assert.deepEqual(bandPicks({ people: ['a'], house: ['x', 'y', 'z'] }), ['a', 'x', 'y']);
  assert.deepEqual(bandPicks({ people: [], house: ['x'] }), ['x']);
  assert.deepEqual(bandPicks({ people: [], house: [] }), []);
});
