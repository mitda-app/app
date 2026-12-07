/// <reference types="node" />
// Run: node --test convex/lib/lists.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { currentItems, LIST_MAX_ITEMS, toggleItem } from './social.ts';

const over = (startsAt: number) => startsAt < 100;

test('a list keeps what it still shows: places, coming events', () => {
  assert.deepEqual(currentItems(['past', 'place', 'gone', 'coming'], [50, null, undefined, 150], over), ['place', 'coming']);
  assert.deepEqual(currentItems([], [], over), []);
});

test('a list full of past events takes a new save', () => {
  const full = Array.from({ length: LIST_MAX_ITEMS }, (_, i) => ({ kind: 'event' as const, id: String(i) }));
  const fresh = { kind: 'event' as const, id: 'new' };
  assert.throws(() => toggleItem(full, fresh)); // the bug: "Die Liste ist voll" on a list that looks empty
  const shown = currentItems(
    full,
    full.map(() => 50),
    over,
  );
  assert.deepEqual(toggleItem(shown, fresh), [fresh]);
});

test('a list full of things to come is still full', () => {
  const full = Array.from({ length: LIST_MAX_ITEMS }, (_, i) => ({ kind: 'event' as const, id: String(i) }));
  const shown = currentItems(
    full,
    full.map(() => 150),
    over,
  );
  assert.throws(() => toggleItem(shown, { kind: 'event' as const, id: 'new' }));
});
