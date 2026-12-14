import assert from 'node:assert/strict';
import { test } from 'node:test';

import { authorPath, isStale, moved, paneOf, STALE_AFTER } from './guides-model.ts';

test('only a published list with an old check is stale', () => {
  const now = 1_000 * STALE_AFTER;
  assert.equal(isStale({ status: 'published', checkedAt: now - STALE_AFTER - 1 }, now), true);
  assert.equal(isStale({ status: 'published', checkedAt: now - STALE_AFTER }, now), false);
  assert.equal(isStale({ status: 'draft', checkedAt: 0 }, now), false);
});

test('moved puts one entry at its new place and keeps the rest in order', () => {
  const list = ['a', 'b', 'c', 'd'];
  assert.deepEqual(moved(list, 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(moved(list, 3, 0), ['d', 'a', 'b', 'c']);
  assert.deepEqual(moved(list, 1, 1), list);
  assert.deepEqual(list, ['a', 'b', 'c', 'd']);
});

test('the route id names a list or an author', () => {
  assert.deepEqual(paneOf('new'), { kind: 'guide', id: 'new' });
  assert.deepEqual(paneOf('k57abc'), { kind: 'guide', id: 'k57abc' });
  assert.deepEqual(paneOf(authorPath('new')), { kind: 'author', id: 'new' });
  assert.deepEqual(paneOf(authorPath('j97xyz')), { kind: 'author', id: 'j97xyz' });
});
