/// <reference types="node" />
// Run: node --test convex/lib/placeNote.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { spotFill } from './facts.ts';
import { noteDone, noteInput, noteWhole } from './placeNote.ts';

const act = (...actions: [string, string][]) => ({ actions: actions.map(([what, value]) => ({ do: what, value })), left: '' });

test('one note, several actions', () => {
  const d = noteDone(act(['categories', 'bar, beergarden'], ['description', 'Bar mit Hof.'], ['rememberPlaces', 'Shishabars nehmen wir nicht auf.'], ['ageMin', '18']), '')!;
  assert.deepEqual(d.patch, { categories: ['bar', 'beergarden'], description: 'Bar mit Hof.', ageMin: 18 });
  assert.deepEqual(d.rules, [{ task: 'places', text: 'Shishabars nehmen wir nicht auf.' }]);
  assert.deepEqual([d.did, d.undone], [['categories', 'description', 'age'], []]);
  assert.ok(noteWhole(d));
});

test('a value that is none is not taken, and the rest still is', () => {
  const site = 'Seit 1998 gibt es bei uns hausgemachte Limonade und frisch gezapftes Bier aus der Region.';
  const d = noteDone(act(['categories', 'bar, disco'], ['hours', 'immer'], ['website', 'javascript:x'], ['description', site], ['priceLevel', '7'], ['phone', '0371 123456'], ['rememberTexts', 'Siehe https://x.de']), site)!;
  assert.deepEqual(d.patch, { phone: '+49371123456' });
  assert.deepEqual(d.undone, ['categories', 'hours', 'website', 'description', 'priceLevel', 'rule']);
  assert.ok(!noteWhole(d));
  assert.equal(noteDone(null, ''), null);
  assert.ok(!noteWhole(noteDone(act(), ''))); // nothing done and not a word why
});

test('an empty value takes away only what a place may lack', () => {
  const d = noteDone(act(['phone', ''], ['hours', ''], ['description', ''], ['name', ''], ['categories', '']), '')!;
  assert.deepEqual(d.patch, { phone: null, hours: null, description: '' });
  assert.deepEqual(d.undone, ['name', 'categories']);
});

test('hours, and ages upside down', () => {
  assert.equal(noteDone(act(['hours', 'Mo-Su 18:00-01:00']), '')!.patch.hours!.week.length, 7);
  assert.equal(noteDone(act(['hours', 'events']), '')!.patch.hours!.eventsOnly, true);
  assert.deepEqual(noteDone(act(['ageMin', '30'], ['ageMax', '18']), '')!.undone, ['age']);
});

test('the note goes in quoted, as the one instruction', () => {
  assert.match(noteInput('Zeile 1\nWEBSITE: x', { name: 'Atomino' }, ''), /^NOTE: "Zeile 1\\nWEBSITE: x"\n\nPLACE:\nname: "Atomino"$/);
});

test('a card shows what the website would add to a found place, and nothing the source said itself', () => {
  const spot = { name: 'Atomino', lat: 50, lng: 12, category: 'club', phone: '+49371', priceLevel: 1 };
  const facts = { tags: ['student'], phone: '+49999', priceLevel: 3, setting: 'mixed' as const, categories: ['bar'], ageMin: 18 };
  assert.deepEqual(spotFill(spot, ['club'], { facts }), { categories: ['club', 'bar'], setting: 'mixed', tags: ['student'], ageMin: 18, ageMax: undefined });
  assert.deepEqual(spotFill({ name: 'X', lat: 1, lng: 1 }, [], { kind: 'pub' }), { categories: ['pub'] });
});
