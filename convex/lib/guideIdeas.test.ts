/// <reference types="node" />
// Run: node --test convex/lib/guideIdeas.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { candidatesOf, hitsOf, readIdeas, saidBy, sureOf, thinOf, THEMES, type Spot } from './guideIdeas.ts';

const H = 60;
const week = (to: number, days = [0, 1, 2, 3, 4, 5, 6]) => ({ week: [0, 1, 2, 3, 4, 5, 6].map((d) => (days.includes(d) ? [{ from: 18 * H, to }] : [])), source: 'maps' as const });
const bar = (n: number, over: Partial<Spot> = {}): Spot => ({
  ...{ _id: `p${n}`, name: `Haus ${'ABCDEFGHIJ'[n]}`, address: 'Straße 1', lat: 0, lng: 0, categories: ['bar'], tags: [], setting: 'indoor', priceLevel: 2 },
  ...{ hours: week(3 * H, [4, 5]), origins: { categories: 'source', hours: 'source', setting: 'default', priceLevel: 'default' } },
  ...over,
});
const theme = (key: string, places: Spot[], events: Parameters<typeof hitsOf>[1] = []) => hitsOf(places, events).find((c) => c.key === key)!.entries;

test('a theme takes what the facts say, with the fact and where it is from', () => {
  assert.deepEqual(theme('lateBar', [bar(0)])[0], { kind: 'place', id: 'p0', name: 'Haus A', categories: ['bar'], fact: 'Fr., Sa. bis 3 Uhr offen.', from: 'map', rank: 200 });
  assert.equal(theme('lateBar', [bar(0, { hours: week(1 * H) })]).length, 0); // 1:00 is not late for a bar
  assert.equal(theme('lateBar', [bar(0, { hours: week(2 * H, [0, 2, 3, 4, 5, 6]) })])[0].fact, 'Täglich außer Di. bis 2 Uhr offen.');
  assert.equal(theme('lateEat', [bar(0, { categories: ['snack'], hours: week(0) })])[0].fact, 'Täglich bis Mitternacht offen.');
  assert.equal(theme('sober', [bar(0, { tags: ['alcohol_free_friendly'], origins: { tags: 'venue' } })])[0].from, 'place');
  assert.deepEqual(theme('free', [], [{ _id: 'e', title: 'Jam', categories: ['music'], isFree: true, source: 'organizer' }])[0].from, 'place');
});

test('what a rule filled in is no fact', () => {
  assert.equal(saidBy(bar(0), 'priceLevel'), null);
  assert.equal(theme('cheap', [bar(0, { priceLevel: 1 })]).length, 0);
  assert.equal(theme('cheap', [bar(0, { priceLevel: 1, origins: { priceLevel: 'admin' } })]).length, 1);
});

test('a description counts by its own sentence, not by a "kein"', () => {
  const says = (description: string) => theme('word:billard', [bar(0, { description, origins: { description: 'ai' } })]);
  assert.equal(says('Eine Bar im Keller. Hinten stehen zwei Billardtische.')[0].fact, 'Hinten stehen zwei Billardtische.');
  assert.equal(says('Hier gibt es kein Billard.').length, 0);
});

test('only full themes nobody decided are offered; one that lacks its fact says for how many', () => {
  const places = [0, 1, 2, 3, 4, 5].map((n) => bar(n, n === 0 ? { tags: ['solo'], origins: { ...bar(0).origins, tags: 'admin' } } : {}));
  const hits = hitsOf(places, []);
  assert.deepEqual(candidatesOf(hits, []).map((c) => c.key), ['lateBar']);
  assert.deepEqual(candidatesOf(hits, ['lateBar']), []);
  assert.deepEqual(thinOf(places, hits, []), [{ key: 'solo', fact: 'tags', fits: 1, all: 6, missing: ['p1', 'p2', 'p3', 'p4', 'p5'] }]);
  assert.deepEqual(thinOf(places, hits, ['solo']), []);
});

test('of the model’s lists only what it was given stands', () => {
  const themes = candidatesOf(hitsOf([0, 1, 2, 3, 4, 5].map((n) => bar(n)), []), []);
  const good = { theme: 0, entries: [0, 1, 2, 3, 4], title: 'Letzte Runde', intro: 'Am Wochenende bis 3 Uhr offen.', reason: 'Wenn die anderen schon zu sind.' };
  const read = (g: object, known: string[] = []) => readIdeas({ guides: [{ ...good, ...g }] }, themes, known, 3);
  assert.deepEqual([read({})[0].key, read({})[0].entries.length], ['lateBar', 5]);
  assert.equal(read({ entries: [0, 1, 2, 3, 99] }).length, 0); // an entry nobody offered
  assert.equal(read({ entries: [0, 0, 1, 2, 3] }).length, 0); // the same one twice
  assert.equal(read({ theme: 7 }).length, 0);
  assert.equal(read({ intro: 'Bis 5 Uhr offen.' }).length, 0); // a number no fact has
  assert.equal(read({ intro: 'Mehr auf www.haus.example' }).length, 0);
  assert.equal(read({ intro: 'Fang im Weltecho an.' }, ['Weltecho']).length, 0);
  assert.equal(readIdeas({ guides: [good, good] }, themes, [], 3).length, 1);
  assert.deepEqual(readIdeas('nonsense', themes, [], 3), []);
});

test('how sure: a person said it, a source did, the model read it', () => {
  assert.equal(sureOf([{ from: 'us' }, { from: 'place' }]), 'sure');
  assert.equal(sureOf([{ from: 'map' }, { from: 'web' }]), 'fairly');
  assert.equal(sureOf([{ from: 'web' }, { from: 'web' }, { from: 'us' }]), 'unsure');
  assert.ok(Object.keys(THEMES).length > 20);
});
