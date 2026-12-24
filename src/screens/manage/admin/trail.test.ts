/// <reference types="node" />
// Run: node --test src/screens/manage/admin/trail.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseTrail, stepTo, thingKey, type Thing } from './trail.ts';

const place: Thing = { kind: 'place', id: 'p1' };
const word: Thing = { kind: 'miss', id: 'rock, pop: 100 %' };

test('a way survives the address, whatever is in an id', () => {
  assert.deepEqual(parseTrail([place, word].map(thingKey).join(',')), [place, word]);
});

test('nonsense in the address is left out', () => {
  assert.deepEqual(parseTrail(undefined), []);
  assert.deepEqual(parseTrail('nothing:x,place:,:y,constructor:z,place:p1'), [place]);
  assert.deepEqual(parseTrail('flag:100%'), [{ kind: 'flag', id: '100%' }]);
});

test('a step goes on, and back to a thing already on the way', () => {
  assert.deepEqual(stepTo([place], word), [place, word]);
  assert.deepEqual(stepTo([place, word], place), [place]);
});
