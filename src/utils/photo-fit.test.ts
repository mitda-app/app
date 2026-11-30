/// <reference types="node" />
// Run: node --test src/utils/photo-fit.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { showsWhole } from './photo-fit.ts';

test('photos near the frame shape are cropped to fill it', () => {
  assert.equal(showsWhole(4 / 3, 2), false);
  assert.equal(showsWhole(3 / 2, 16 / 9), false);
  assert.equal(showsWhole(1, 1), false);
  assert.equal(showsWhole(2.4, 2), false);
});

test('portrait flyers, square logos and panoramas show whole', () => {
  assert.equal(showsWhole(0.7, 2), true);
  assert.equal(showsWhole(1, 2), true);
  assert.equal(showsWhole(3 / 4, 1), false);
  assert.equal(showsWhole(9 / 16, 1), true);
  assert.equal(showsWhole(4, 1.6), true);
});

test('unknown shapes keep the default fill', () => {
  for (const s of [0, NaN, Infinity / Infinity, -1]) assert.equal(showsWhole(s, 2), false);
});
