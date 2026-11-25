/// <reference types="node" />
// Run: node --test src/utils/money.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatEuro, parseEuro } from './money.ts';

test('euro text becomes integer cents', () => {
  assert.equal(parseEuro('12,50'), 1250);
  assert.equal(parseEuro('12.5'), 1250);
  assert.equal(parseEuro('12'), 1200);
  assert.equal(parseEuro(' 0,05 '), 5);
  assert.equal(parseEuro('19,99'), 1999); // no float drift
});

test('anything that is not a price is undefined', () => {
  for (const bad of ['', 'abc', '-5', '-12,50', '12,505', '1,2,3', '12 €']) assert.equal(parseEuro(bad), undefined, bad);
});

test('cents are shown the way they are typed', () => {
  assert.equal(formatEuro(1250), '12,50');
  assert.equal(formatEuro(1200), '12,00');
  assert.equal(formatEuro(5), '0,05');
  assert.equal(parseEuro(formatEuro(1999)), 1999);
});
