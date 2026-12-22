/// <reference types="node" />
// Run: node --test convex/lib/legalGist.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FIRST_GISTS, gistProblem, pointsOf, readGist } from './legalGist.ts';

test('the first gists stand: as many points in both languages', () => {
  for (const g of Object.values(FIRST_GISTS)) assert.equal(gistProblem(g), null);
});

test('pointsOf: the first colon splits title and sentence', () => {
  assert.deepEqual(pointsOf('Frei: Kostet nichts: wirklich.\n\nNur ein Titel'), [
    { title: 'Frei', text: 'Kostet nichts: wirklich.' },
    { title: 'Nur ein Titel', text: undefined },
  ]);
});

test('readGist: a number the text does not have, or languages that differ, are refused', () => {
  const p = (text: string) => [{ title: 'Raus: jederzeit', text }];
  const said = { gistDe: p('Nach 3 Tagen.'), gistEn: p('After 3 days.'), changedDe: 'Neu.', changedEn: 'New.' };
  assert.deepEqual(readGist(said, 'in 3 Tagen'), { gistDe: 'Raus jederzeit: Nach 3 Tagen.', gistEn: 'Raus jederzeit: After 3 days.', de: 'Neu.', en: 'New.' });
  assert.equal(readGist(said, 'in 5 Tagen'), null);
  assert.equal(readGist({ ...said, gistEn: [] }, 'in 3 Tagen'), null);
  assert.equal(readGist({ ...said, changedDe: 'x'.repeat(201) }, 'in 3 Tagen'), null);
});
