/// <reference types="node" />
// Run: node --test convex/lib/terms.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FIRST_TERMS, termsDue, USER_TERMS } from './terms.ts';

test('an account is asked only when the version in force is newer than the one it agreed to', () => {
  assert.equal(termsDue({ terms: { version: '2026-12' } }, '2027-03'), true);
  assert.equal(termsDue({ terms: { version: '2027-03' } }, '2027-03'), false);
  // Accounts from before versions were stored count as the first version.
  assert.equal(termsDue({}, FIRST_TERMS), false);
  assert.equal(termsDue({}, '2027-03'), true);
});

test('nobody is asked until the version is raised', () => {
  assert.equal(termsDue({}), FIRST_TERMS < USER_TERMS);
});
