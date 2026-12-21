import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CATEGORY_KEYS, EVENT_CATEGORIES, PLACE_CATEGORIES } from './categories.ts';

test('categories: one list, one group each', () => {
  assert.equal(new Set(CATEGORY_KEYS).size, CATEGORY_KEYS.length); // none in two groups
  // Every category is a place's, an event's or both; nothing else is offered anywhere.
  assert.deepEqual([...new Set([...PLACE_CATEGORIES, ...EVENT_CATEGORIES])].sort(), [...CATEGORY_KEYS].sort());
});
