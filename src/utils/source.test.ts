/// <reference types="node" />
// Run: node --test src/utils/source.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { sourceOf } from './source.ts';

test('a guest never reads an internal source value', () => {
  assert.equal(sourceOf('manual'), null);
  assert.deepEqual(sourceOf('manual', 'https://www.weltecho.eu/programm/42'), { name: 'weltecho.eu' });
  assert.equal(sourceOf('manual', 'not a link'), null);
  assert.deepEqual(sourceOf('organizer', 'https://example.org'), { kind: 'organizer' });
  assert.deepEqual(sourceOf('sample'), { kind: 'sample' });
  assert.deepEqual(sourceOf('Stadt Chemnitz'), { name: 'Stadt Chemnitz' });
  assert.equal(sourceOf(''), null);
});
