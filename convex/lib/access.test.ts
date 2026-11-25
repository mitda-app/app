/// <reference types="node" />
// Run: node --test convex/lib/access.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isTrusted, roleCovers } from './access.ts';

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
