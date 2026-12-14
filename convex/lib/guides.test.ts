/// <reference types="node" />
// Run: node --test convex/lib/guides.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkAuthor, checkGuide, checkTip, slugify } from './guides.ts';

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as { data: string }).data;
  }
  return null;
};
const place = (id: string, why?: string) => ({ kind: 'place' as const, id, why });

test('slugify: umlauts, punctuation, length', () => {
  assert.equal(slugify('Fünf Bars auf dem Brühl, die sich lohnen'), 'fuenf-bars-auf-dem-bruehl-die-sich-lohnen');
  assert.equal(slugify('  Café René!  '), 'cafe-rene');
  assert.equal(slugify('Straße'), 'strasse');
  assert.equal(slugify('!!!'), '');
  assert.ok(!slugify('a'.repeat(59) + ' b').endsWith('-'));
});

test('checkGuide: cleans the texts and keeps the order', () => {
  const g = checkGuide({ title: '  Bei   Regen ', intro: ' ', items: [place('a', '  Sofas. '), place('b')] });
  assert.deepEqual(g, { title: 'Bei Regen', intro: undefined, items: [place('a', 'Sofas.'), place('b', undefined)] });
});

test('checkGuide: refuses what a page could not show', () => {
  assert.equal(code(() => checkGuide({ title: 'x', items: [place('a')] })), 'bad title');
  assert.equal(code(() => checkGuide({ title: '???', items: [place('a')] })), 'bad title');
  assert.equal(code(() => checkGuide({ title: 'Bei Regen', items: [] })), 'bad items');
  assert.equal(code(() => checkGuide({ title: 'Bei Regen', items: [place('a'), place('a')] })), 'bad items');
  assert.equal(code(() => checkGuide({ title: 'Bei Regen', items: [place('a', 'x'.repeat(161))] })), 'bad text');
  // The same id as an event and as a place are two entries.
  assert.equal(code(() => checkGuide({ title: 'Bei Regen', items: [place('a'), { kind: 'event', id: 'a' }] })), null);
});

test('checkAuthor: a person needs a role, the house does not; links are https', () => {
  assert.deepEqual(checkAuthor({ name: ' Mara  Lindner ', role: 'Barkeeperin', link: ' https://instagram.com/mara ' }), { name: 'Mara Lindner', role: 'Barkeeperin', bio: undefined, link: 'https://instagram.com/mara' });
  assert.equal(code(() => checkAuthor({ name: 'Mara', role: ' ' })), 'bad text');
  assert.equal(checkAuthor({ name: 'mitda Redaktion', house: true }).role, '');
  assert.equal(code(() => checkAuthor({ name: 'M', role: 'x' })), 'bad name');
  assert.equal(code(() => checkAuthor({ name: 'Mara', role: 'x', link: 'http://a.de' })), 'bad link');
  assert.equal(code(() => checkAuthor({ name: 'Mara', role: 'x', link: 'javascript:alert(1)' })), 'bad link');
});

test('checkTip: one line, empty clears', () => {
  assert.equal(checkTip(' Hinten im\nHof sitzen. '), 'Hinten im Hof sitzen.');
  assert.equal(checkTip('  '), undefined);
  assert.equal(code(() => checkTip('x'.repeat(141))), 'bad text');
});
