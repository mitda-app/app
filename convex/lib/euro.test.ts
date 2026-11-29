/// <reference types="node" />
// Run: node --test convex/lib/euro.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { euroText, priceText } from './euro.ts';

test('euroText drops ",00" and always shows two cent digits otherwise', () => {
  assert.equal(euroText(600), '6 €');
  assert.equal(euroText(650), '6,50 €');
  assert.equal(euroText(605), '6,05 €');
});

test('priceText: free, from a price, or unknown', () => {
  assert.equal(priceText({ isFree: true, priceMin: 500 }), 'kostenlos');
  assert.equal(priceText({ isFree: false, priceMin: 650 }), 'ab 6,50 €');
  assert.equal(priceText({ isFree: false, priceMin: null }), null);
});
