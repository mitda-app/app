/// <reference types="node" />
// Run: node --test convex/lib/findStats.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { edited, tally } from './findStats.ts';
import { HOUR } from './time.ts';

const T = Date.UTC(2026, 11, 5, 19);
const found = { title: 'Karaoke', startsAt: T, isFree: false, categories: ['party'], placeId: 'p1' as never, ageMin: 16 };
const as = (over: object) => ({ ...found, ...over });

test('a draft saved as found changes nothing', () => {
  assert.deepEqual(edited(found, { ...found, categories: ['party'] }, {}), []);
  assert.deepEqual(edited(as({ title: 'Karaoke  Nacht', priceMin: 800 }), as({ title: 'Karaoke Nacht', priceMin: 800, priceMax: 800 }), {}), []); // tidied by the form
});

test('a value the event had is corrected, one it lacked is filled in', () => {
  assert.deepEqual(edited(found, as({ startsAt: T + HOUR, ticketUrl: 'https://t.de', priceMin: 800 }), {}), ['time', '+price', '+ticket']);
  assert.deepEqual(edited(found, as({ ageMin: 18, placeId: undefined }), {}), ['place', 'age']);
});

test('our stand-ins count as gaps: a start without a time, the source default categories', () => {
  assert.deepEqual(edited(found, as({ startsAt: T + HOUR, categories: ['concert'] }), { noTime: true }), ['+time', '+categories']);
  assert.deepEqual(edited(found, as({ categories: ['concert'] }), { categories: ['party'] }), ['categories']);
});

test('a field is marked once: filled in and changed again stays filled in', () => {
  const first = edited(found, as({ ticketUrl: 'https://a.de' }), {});
  assert.deepEqual(edited(as({ ticketUrl: 'https://a.de' }), as({ ticketUrl: 'https://b.de', title: 'Karaoke!' }), {}, first), ['+ticket', 'title']);
});

test('an approval counts the event once, corrected only when a given value changed', () => {
  let s = tally(undefined, T, { outcome: 'live', marks: ['+age', '+ticket'] });
  assert.deepEqual(s, { since: T, live: 1, fixed: 0, fields: { '+age': 1, '+ticket': 1 }, misread: 0, discarded: 0 });
  s = tally(s, T + 1, { outcome: 'live', marks: ['time', 'price', '+age'] });
  s = tally(s, T + 2, { outcome: 'misread' });
  s = tally(s, T + 3, { outcome: 'discarded' });
  assert.deepEqual(s, { since: T, live: 2, fixed: 1, fields: { '+age': 2, '+ticket': 1, time: 1, price: 1 }, misread: 1, discarded: 1 });
});

test('a live event edited later adds only what is new, and counts as corrected once', () => {
  let s = tally(undefined, T, { outcome: 'live' });
  s = tally(s, T, { marks: ['+ticket'], counted: [] });
  s = tally(s, T, { marks: ['+ticket', 'time'], counted: ['+ticket'] });
  s = tally(s, T, { marks: ['+ticket', 'time', 'title'], counted: ['+ticket', 'time'] });
  assert.deepEqual(s, { since: T, live: 1, fixed: 1, fields: { '+ticket': 1, time: 1, title: 1 }, misread: 0, discarded: 0 });
});
