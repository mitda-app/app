/// <reference types="node" />
// Run: node --test src/screens/site/shots.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dry, realShots } from './shots.ts';

const e = (id: string, ...categories: string[]) => ({ id, categories });
const ids = (list: readonly { id: string }[]) => list.map((x) => x.id);

test('real events: the first ones in order, never one that is only a bar or a club', () => {
  assert.deepEqual(ids(realShots([e('a', 'club'), e('b', 'quiz'), e('c', 'bar', 'music'), e('d'), e('e', 'music')], 3)), ['b', 'c', 'd']);
});

test('fewer than two events to show: none, so stand-ins take the whole screen', () => {
  assert.deepEqual(realShots([e('a', 'quiz'), e('b', 'bar')], 3), []);
  assert.deepEqual(realShots([], 3), []);
});

test('an event keeps only the categories the page may name', () => {
  assert.deepEqual(dry(['bar', 'music', 'beergarden', 'quiz']), ['music', 'quiz']);
  assert.deepEqual(dry(['club']), []);
});
