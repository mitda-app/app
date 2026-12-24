/// <reference types="node" />
// Run: node --test convex/lib/legalGist.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FIRST_GISTS, gistProblem, newsOf, pointsOf, readGist } from './legalGist.ts';

test('the first gists stand: as many points in both languages', () => {
  for (const g of Object.values(FIRST_GISTS)) assert.equal(gistProblem(g), null);
});

test('pointsOf: the first colon splits title and sentence', () => {
  assert.deepEqual(pointsOf('Frei: Kostet nichts: wirklich.\n\nNur ein Titel'), [
    { title: 'Frei', text: 'Kostet nichts: wirklich.' },
    { title: 'Nur ein Titel', text: undefined },
  ]);
});

test('newsOf: everything missed since the last yes, and only what is word for word the same', () => {
  const v = (version: string, gistDe: string, gistEn: string) => ({ version, de: `de ${version}`, en: `en ${version}`, sections: ['1. A', version], gistDe, gistEn });
  const all = [v('2027-06-01', 'A: a\nB: neu\nC: c', 'A: a\nB: new\nC: other'), v('2027-03-01', 'A: a\nB: neu', 'A: a\nB: new'), v('2026-12', 'A: a\nB: b\nC: c', 'A: a\nB: b\nC: c')];
  assert.deepEqual(newsOf(all), {
    version: '2027-06-01',
    de: 'de 2027-03-01\nde 2027-06-01',
    en: 'en 2027-03-01\nen 2027-06-01',
    sections: ['1. A', '2027-03-01', '2027-06-01'],
    kept: { de: ['A: a'], en: ['A: a'] },
  });
  assert.equal(newsOf(all, '2027-03-01').de, 'de 2027-06-01');
  assert.deepEqual(newsOf(all, '2027-03-01').kept.de, ['A: a', 'B: neu']);
  assert.equal(newsOf(all, '2027-06-01').de, 'de 2027-06-01', 'agreed already: the newest');
});

test('readGist: a number the text does not have, or languages that differ, are refused', () => {
  const p = (text: string) => [{ title: 'Raus: jederzeit', text }];
  const said = { gistDe: p('Nach 3 Tagen.'), gistEn: p('After 3 days.'), changedDe: 'Neu.', changedEn: 'New.' };
  assert.deepEqual(readGist(said, 'in 3 Tagen'), { gistDe: 'Raus jederzeit: Nach 3 Tagen.', gistEn: 'Raus jederzeit: After 3 days.', de: 'Neu.', en: 'New.' });
  assert.equal(readGist(said, 'in 5 Tagen'), null);
  assert.equal(readGist({ ...said, gistEn: [] }, 'in 3 Tagen'), null);
  assert.equal(readGist({ ...said, changedDe: 'x'.repeat(201) }, 'in 3 Tagen'), null);
});
