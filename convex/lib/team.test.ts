/// <reference types="node" />
// Run: node --test convex/lib/team.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isLastOwner } from './team.ts';

const owner = { _id: 'a', role: 'owner' };
const manager = { _id: 'b', role: 'manager' };

test('the only owner is the last owner, with or without other members', () => {
  assert.equal(isLastOwner([owner], 'a'), true);
  assert.equal(isLastOwner([owner, manager, { _id: 'c', role: 'staff' }], 'a'), true);
});

test('an owner next to another owner is not the last one', () => {
  const two = [owner, { _id: 'c', role: 'owner' }, manager];
  assert.equal(isLastOwner(two, 'a'), false);
  assert.equal(isLastOwner(two, 'c'), false);
});

test('non-owners and unknown ids are never the last owner', () => {
  assert.equal(isLastOwner([owner, manager], 'b'), false);
  assert.equal(isLastOwner([manager], 'b'), false);
  assert.equal(isLastOwner([owner], 'zzz'), false);
  assert.equal(isLastOwner([], 'a'), false);
});
