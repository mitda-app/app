/// <reference types="node" />
// Run: node --test convex/lib/search.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { IDEAS, ideasAsked, matches, near, ranked, relevance } from './search.ts';
import { HOUR } from './time.ts';

test('finds word parts, ignoring case, accents and ß', () => {
  assert.ok(matches('garten', ['Biergarten am Schloßteich']));
  assert.ok(matches('CAFE', ['Café Moskau']));
  assert.ok(matches('schlossteich', ['Biergarten am Schloßteich']));
  assert.ok(matches('Bär', ['Zum Bar']));
});

test('every word has to appear, in any field', () => {
  assert.ok(matches('quiz atomino', ['Pub Quiz', 'Atomino']));
  assert.ok(!matches('quiz weltecho', ['Pub Quiz', 'Atomino']));
  assert.ok(!matches('karaoke', ['Pub Quiz', undefined]));
});

test('an empty query matches (a category alone is a search)', () => {
  assert.ok(matches('  ', ['Pub Quiz']));
});

test('German spellings: ae for ä, ss for ß, with or without the dots', () => {
  assert.ok(matches('baer', ['Zum Bär']));
  assert.ok(matches('bar', ['Zum Bär']));
  assert.ok(matches('gruener', ['Grüner Salon']));
  assert.ok(matches('Müller', ['Mueller & Sohn']));
  assert.ok(matches('fussball', ['Fußball im Garten']));
  // A word half typed still finds it.
  assert.ok(matches('aktue', ['Aktuelle Stunde']));
});

test('one typo apart: missing, extra, wrong or swapped letter', () => {
  assert.ok(near('karoke', 'karaoke'));
  assert.ok(near('karaooke', 'karaoke'));
  assert.ok(near('karaoka', 'karaoke'));
  assert.ok(near('kaaroke', 'karaoke'));
  assert.ok(near('quiz', 'quiz'));
  assert.ok(!near('karke', 'karaoke'));
  assert.ok(!near('quiz', 'jazz'));
});

test('the title beats the other names, which beat the running text', () => {
  const title = relevance('karaoke', { title: ['Karaoke Night'] })!;
  const names = relevance('karaoke', { title: ['Montag'], names: ['Karaoke Bar'] })!;
  const text = relevance('karaoke', { title: ['Montag'], text: ['Später Karaoke.'] })!;
  assert.ok(title > names && names > text && text > 0);
  assert.equal(relevance('karaoke', { title: ['Pub Quiz'], text: ['Fragen, Bier.'] }), null);
  // Every word has to be found, each where it fits best.
  assert.ok(relevance('quiz atomino', { title: ['Pub Quiz'], names: ['Atomino'] })! > relevance('quiz', { title: ['Pub Quiz'] })!);
  assert.equal(relevance('quiz weltecho', { title: ['Pub Quiz'], names: ['Atomino'] }), null);
  assert.equal(relevance(' ', { title: ['Pub Quiz'] }), 0);
});

test('typos count only when asked, never in short words or the running text, and for less than a real hit', () => {
  const f = { title: ['Karaokeabend'], text: ['Mit Flohmarkt.'] };
  assert.equal(relevance('karoke', f), null);
  assert.ok(relevance('karoke', f, true)! < relevance('karaoke', f, true)!);
  assert.equal(relevance('flomarkt', f, true), null);
  assert.equal(relevance('bat', { title: ['Bar Eins'] }, true), null);
});

test('ranked before the cut: a title far out stays, equals keep their order, a series shows once', () => {
  const items = [
    { id: 'a', title: 'Montagsbar', text: 'Heute Karaoke.' },
    { id: 'b', title: 'Dienstagsbar', text: 'Wieder Karaoke.' },
    { id: 'c', title: 'Karaoke Royale', text: '' },
    { id: 'd', title: 'Karaoke Royale', text: '', series: 's' },
    { id: 'e', title: 'Karaoke Royale', text: '', series: 's' },
    { id: 'f', title: 'Lesung', text: '', kind: 'music' },
  ];
  const fieldsOf = (x: (typeof items)[number]) => ({ title: [x.title], text: [x.text] });
  const ids = (opts: Parameters<typeof ranked<(typeof items)[number]>>[3]) => ranked('karaoke', items, fieldsOf, opts).map((x) => x.item.id);
  assert.deepEqual(ids({ limit: 3, once: (x) => x.series }), ['c', 'd', 'a']);
  // A category the words name fits too, behind what the words find; `only` leaves out whatever they say.
  assert.deepEqual(ids({ limit: 9, once: (x) => x.series, also: (x) => x.kind === 'music' }), ['c', 'd', 'a', 'b', 'f']);
  assert.deepEqual(ids({ limit: 9, only: (x) => x.id !== 'c' && !x.series }), ['a', 'b']);
});

test('a word part that starts at the e of ae/oe/ue still finds its word', () => {
  assert.ok(matches('esbar', ['Bluesbar']));
  assert.ok(matches('erbrenner', ['Dauerbrenner']));
  assert.ok(matches('blues', ['Bluesbar']));
  assert.ok(matches('euer', ['Feuer und Flamme']));
  assert.ok(relevance('esbar', { title: ['Bluesbar'] })! > 0);
  // And both spellings of an umlaut still meet, in the same query as a plain word.
  assert.ok(matches('baeren esbar', ['Bären in der Bluesbar']));
  assert.ok(relevance('baer', { title: ['Zum Bär'] }, true)! === relevance('bär', { title: ['Zum Bär'] })!);
});

test('the ideas query answers only the full hour and our own words', () => {
  const words = IDEAS.map((x) => x.word);
  assert.ok(ideasAsked(5 * HOUR, words));
  assert.ok(ideasAsked(5 * HOUR));
  assert.ok(!ideasAsked(5 * HOUR + 1, words));
  assert.ok(!ideasAsked(NaN, words));
  assert.ok(!ideasAsked(5 * HOUR, words.slice(1)));
  assert.ok(!ideasAsked(5 * HOUR, [...words].reverse()));
  assert.ok(!ideasAsked(5 * HOUR, [...words, 'x'.repeat(10_000)]));
  assert.ok(!ideasAsked(5 * HOUR, Array(100_000).fill('Karaoke')));
});
