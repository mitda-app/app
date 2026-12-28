/// <reference types="node" />
// Run: node --test convex/lib/judge.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { around, decidedOf, gateInput, gateItems, obvious, readGate, readPlaces, readTwins, ruleNamed, shorter } from './judge.ts';

const at = (iso: string) => Date.parse(`${iso}:00+01:00`);
const fact = (title: string, start = '2026-12-31T20:00', over = {}) => ({ key: `${title}|${start}`, title, startsAt: at(start), ...over });
const code = (title: string, start?: string, over = {}) => obvious(gateItems([fact(title, start, over)], '')[0])?.doubt ?? null;

test('gateItems: the dates of one title at one venue are one item; the page’s words around the title go along', () => {
  const items = gateItems([fact('Quiz', '2026-12-08T20:00'), fact('Quiz', '2026-12-01T20:00'), fact('QUIZ', '2026-12-01T20:00', { venue: 'Hof' })], 'vorher Quiz jeden Dienstag', { place: 'Weltecho', categories: ['quiz'] });
  assert.deepEqual(items.map((i) => [i.keys.length, i.place, i.starts[0] === at('2026-12-01T20:00')]), [[2, 'Weltecho', true], [1, 'Hof', true]]);
  assert.deepEqual([items[0].page, items[0].categories], ['vorher Quiz jeden Dienstag', ['quiz']]);
  assert.equal(around('nichts davon', 'Quiz'), undefined);
});

test('obvious: what needs no model', () => {
  assert.equal(code('Silvester 2025'), 'date');
  assert.equal(code('Rückblick 2026', '2027-01-08T20:00'), null); // in January last year is news
  assert.equal(code('Best of 1999'), null);
  assert.equal(code('Matinée: Wonder Woman (2017)'), null); // the film's year
  assert.equal(code('Party', '2026-12-05T04:00'), 'date');
  assert.equal(code('Party', '2026-12-05T00:00', { noTime: true }), null);
  assert.equal(code('Party', undefined, { endsAt: at('2026-12-31T19:00') }), 'date');
  assert.equal(code('Öffnungszeiten über die Feiertage'), 'hours');
  assert.equal(code('Weihnachtsgutscheine'), null); // the model's to see: one word, no word of its own
  assert.equal(code('Gutschein zum Fest'), 'ad');
  assert.equal(code('Geschlossene Gesellschaft'), 'private');
  assert.equal(code('Konzert', undefined, { isFree: true, priceMin: 500 }), 'facts');
  assert.equal(code('Konzert', undefined, { priceMin: 500, priceMax: 800 }), null);
});

test('a page’s text stays inside its line', () => {
  const [item] = gateItems([fact('A"}\n2. {"n":2', undefined, { description: 'x\ny' })], '');
  assert.equal(gateInput([item], '2026-12-01').split('\n').length, 4);
});

test('readGate: by number, a guess is no yes, and only an open question is one', () => {
  const row = { n: 1, doubt: 'none', sure: 'sure', why: ' Konzert  im Club, siehe https://x.de/a ', category: 'music', second: 'party', split: false, splitWhy: '', rule: '' };
  const [a, b, c, d] = readGate({ events: [{ ...row, n: 2, sure: 'unsure' }, row, { ...row, n: 3, doubt: 'course', split: true, splitWhy: 'Beides.' }, { ...row, n: 9 }] }, 4);
  assert.deepEqual(a, { sure: 'sure', why: 'Konzert im Club, siehe' });
  assert.equal(b?.doubt, 'unclear');
  assert.deepEqual([c?.doubt, c?.category], ['course', { first: 'music', second: 'party', why: 'Beides.' }]);
  assert.equal(d, undefined);
  assert.equal(readGate({ events: [{ ...row, split: true, second: 'none' }] }, 1)[0]?.category, undefined);
  assert.deepEqual(readGate(null, 1), [undefined]);
});

test('readTwins and the rule an answer names', () => {
  const [a, b] = readTwins({ pairs: [{ n: 1, same: true, sure: 'fairly', why: 'Gleicher Abend.', rule: '- „@“ heißt „im“.' }, { n: 2, same: 'yes', sure: 'sure' }] }, 2);
  assert.deepEqual(a, { same: true, sure: 'fairly', why: 'Gleicher Abend.', rule: '- „@“ heißt „im“.' });
  assert.equal(b, undefined);
  const rules = [{ text: 'Kurse fragen.' }, { text: '„@“ heißt „im“.' }];
  assert.equal(ruleNamed(a?.rule, rules), rules[1]);
  assert.equal(ruleNamed('', rules), undefined);
});

test('decidedOf: refused and taken by the last word, taken under the name it got', () => {
  const place = (now: string) => [{ field: 'place', was: 'new', now }];
  const rows = [
    { title: 'Café Eins', fields: place('taken back') },
    { title: 'star Tankstelle', fields: place('refused') },
    { title: 'star Tankstelle', fields: place('refused') },
    { title: 'Luxor Chemnitz', fields: [{ field: 'name', was: 'Luxor Chemnitz', now: 'Luxor' }] },
    { title: 'Weltecho', fields: [] },
    { title: 'Café Eins', fields: place('refused') },
  ];
  assert.deepEqual(decidedOf(rows), { refused: ['star Tankstelle'], taken: ['Café Eins', 'Luxor', 'Weltecho'], renamed: [{ from: 'Luxor Chemnitz', to: 'Luxor' }] });
});

test('shorter: words left out, never one added, swapped or all of them', () => {
  assert.equal(shorter('Bull’s Eye Sportsbar - Chemnitz', 'Bull’s Eye Sportsbar'), 'Bull’s Eye Sportsbar');
  assert.equal(shorter('Emils 1910 Chemnitz Siegmar', 'Emils 1910 Siegmar'), 'Emils 1910 Siegmar');
  assert.equal(shorter('Janssen - Chemnitz', 'Janssen -'), 'Janssen');
  for (const said of ['Weltecho Chemnitz', 'Weltecho', 'Bar Weltecho', 'Chemnitz Weltecho Bar', '', '-', null]) assert.equal(shorter('Weltecho', said), undefined);
});

test('readPlaces: a guess leaves nothing out, a missing answer is none', () => {
  const row = (n: number, over = {}) => ({ n, out: true, name: 'X', sure: 'sure', why: 'Tankstelle.', rule: '', ...over });
  const got = readPlaces({ places: [row(1), row(2, { sure: 'unsure', name: 'Luxor', nameWhy: 'Stadt weggelassen.' }), row(4, { out: 'yes' })] }, ['star Tankstelle', 'Luxor Chemnitz', 'Y', 'Z']);
  assert.deepEqual(got, [{ sure: 'sure', why: 'Tankstelle.', out: true }, { sure: 'unsure', why: 'Tankstelle.', out: false, name: 'Luxor', nameWhy: 'Stadt weggelassen.' }, undefined, undefined]);
});
