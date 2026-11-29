/// <reference types="node" />
// Run: node --test convex/lib/trust.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { demoted, demotion, promotion, TRUST_AFTER, trustOf } from './trust.ts';

const venue = (approvedCount: number, more: object = {}) => ({ approvedCount, ...more });

test('the level: house, a set level, the old boolean, then the approvals rule', () => {
  assert.equal(trustOf(venue(0, { isHouse: true, trust: 'new' })), 'partner');
  assert.equal(trustOf(venue(0, { trust: 'partner' })), 'partner');
  assert.equal(trustOf(venue(9, { trust: 'new', trusted: true })), 'new');
  assert.equal(trustOf(venue(0, { trusted: true })), 'trusted');
  assert.equal(trustOf(venue(9, { trusted: false })), 'new');
  assert.equal(trustOf(venue(TRUST_AFTER - 1)), 'new');
  assert.equal(trustOf(venue(TRUST_AFTER)), 'trusted');
});

test('demotion goes one level down, never below new, never for the house', () => {
  assert.equal(demoted('partner'), 'trusted');
  assert.equal(demoted('trusted'), 'new');
  assert.equal(demoted('new'), 'new');
  assert.equal(demotion(venue(0, { trust: 'partner' })), 'trusted');
  assert.equal(demotion(venue(TRUST_AFTER)), 'new');
  assert.equal(demotion(venue(0)), null);
  assert.equal(demotion(venue(0, { isHouse: true })), null);
});

test('promotion: only the approval that reaches the rule, and never over a set level', () => {
  assert.equal(promotion(venue(TRUST_AFTER - 1)), 'trusted');
  assert.equal(promotion(venue(TRUST_AFTER)), null);
  assert.equal(promotion(venue(0)), null);
  assert.equal(promotion(venue(TRUST_AFTER - 1, { trust: 'new' })), null);
  assert.equal(promotion(venue(TRUST_AFTER - 1, { trusted: false })), null);
});
