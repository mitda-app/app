/// <reference types="node" />
// Run: node --test src/utils/recent-searches.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { forget, NO_RECENT, ownedBy, parseRecent, RECENT_MAX, remember } from './recent-searches.ts';

test('the newest search leads, the same words move up, five at most', () => {
  assert.deepEqual(remember(['techno', 'weltecho'], ' Weltecho '), ['Weltecho', 'techno']);
  assert.deepEqual(remember(['techno'], '  '), ['techno']);
  const full = ['a', 'b', 'c', 'd', 'e'];
  assert.equal(full.length, RECENT_MAX);
  assert.deepEqual(remember(full, 'f'), ['f', 'a', 'b', 'c', 'd']);
  assert.deepEqual(forget(full, 'c'), ['a', 'b', 'd', 'e']);
});

test('signing out or another account empties the list, signing in keeps a guest\'s', () => {
  const guest = { by: null, list: ['techno'] };
  assert.equal(ownedBy(guest, null), guest);
  assert.deepEqual(ownedBy(guest, 'u1'), { by: 'u1', list: ['techno'] });
  assert.deepEqual(ownedBy({ by: 'u1', list: ['techno'] }, null), NO_RECENT);
  assert.deepEqual(ownedBy({ by: 'u1', list: ['techno'] }, 'u2'), { by: 'u2', list: [] });
});

test('a broken or foreign value on the device reads as empty', () => {
  assert.equal(parseRecent(null), NO_RECENT);
  assert.equal(parseRecent({ list: 'techno' }), NO_RECENT);
  assert.deepEqual(parseRecent({ by: 7, list: ['a', 1, 'b', 'c', 'd', 'e', 'f'] }), { by: null, list: ['a', 'b', 'c', 'd', 'e'] });
});
