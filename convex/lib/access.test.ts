/// <reference types="node" />
// Run: node --test convex/lib/access.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isClaimable, isTrusted, roleCovers } from './access.ts';

test('roles: owner > manager > staff', () => {
  assert.ok(roleCovers('owner', 'manager'));
  assert.ok(roleCovers('manager', 'manager'));
  assert.ok(!roleCovers('staff', 'manager'));
  assert.ok(!roleCovers('manager', 'owner'));
});

test('trust starts at the third approved item', () => {
  assert.ok(!isTrusted({ approvedCount: 2 }));
  assert.ok(isTrusted({ approvedCount: 3 }));
});

test('the admin override beats the approval count, both ways', () => {
  assert.ok(isTrusted({ approvedCount: 0, trusted: true }));
  assert.ok(!isTrusted({ approvedCount: 9, trusted: false }));
  assert.ok(isTrusted({ approvedCount: 3, trusted: undefined }));
});

test('claims: unowned and house places are claimable, the place of a venue is not', () => {
  assert.ok(isClaimable(undefined, null));
  assert.ok(isClaimable('o1', { isHouse: true }));
  assert.ok(!isClaimable('o1', {}));
  assert.ok(!isClaimable('o1', null));
});
