/// <reference types="node" />
// Run: node --test convex/lib/requests.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addNote, firstEvent, FOLLOW_UP_MS, followUpOpen, guestGaps, sameName } from './requests.ts';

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

test('a request takes more details only from its own address, while it waits, within the hour', () => {
  const row = { status: 'pending', email: 'a@b.de', _creationTime: 1000 };
  assert.equal(followUpOpen(row, 'a@b.de', 2000), true);
  assert.equal(followUpOpen(row, 'x@b.de', 2000), false);
  assert.equal(followUpOpen({ ...row, status: 'approved' }, 'a@b.de', 2000), false);
  assert.equal(followUpOpen({ ...row, email: undefined }, '', 2000), false);
  assert.equal(followUpOpen(row, 'a@b.de', 1000 + FOLLOW_UP_MS), false);
  assert.equal(followUpOpen(null, 'a@b.de', 2000), false);
});

test('a later note keeps the first event and replaces an earlier note', () => {
  assert.equal(firstEvent(''), undefined);
  const once = addNote(firstEvent('Sommerfest'), 'Bitte nachmittags anrufen');
  assert.equal(once, 'Erstes Event: Sommerfest\nBitte nachmittags anrufen');
  assert.equal(addNote(once, 'Doch lieber Mail'), 'Erstes Event: Sommerfest\nDoch lieber Mail');
  assert.equal(addNote(undefined, 'Hallo'), 'Hallo');
  assert.equal(addNote('Alt', 'Neu'), 'Neu');
});

test('only gaps a guest sees are shown, part-filled hours as hours, each once', () => {
  assert.deepEqual(guestGaps([{ key: 'hoursDays' }, { key: 'tags' }, { key: 'picture' }, { key: 'categories' }]), ['hours', 'picture']);
  assert.deepEqual(guestGaps([{ key: 'hours' }, { key: 'description' }]), ['hours', 'description']);
});
