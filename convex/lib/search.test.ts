/// <reference types="node" />
// Run: node --test convex/lib/search.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { matches } from './search.ts';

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
