/// <reference types="node" />
// Run: node --test src/screens/manage/admin/venues/status.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { groups, reachOf, stuckFor } from './status.ts';

test('stuck wording steps from today to days, and says nothing once live', () => {
  assert.deepEqual(stuckFor('profile', 0), { key: 'today', count: 0 });
  assert.deepEqual(stuckFor('review', 1), { key: 'yesterday', count: 1 });
  assert.deepEqual(stuckFor('hidden', 5), { key: 'days', count: 5 });
  assert.equal(stuckFor('live', 40), null);
});

test('groups keep the server order and split at live', () => {
  const rows = [{ stage: 'hidden' as const, n: 1 }, { stage: 'live' as const, n: 2 }, { stage: 'trust' as const, n: 3 }];
  const { stuck, running } = groups(rows);
  assert.deepEqual(stuck.map((r) => r.n), [1, 3]);
  assert.deepEqual(running.map((r) => r.n), [2]);
});

test('a contact is a mail, a phone number or neither', () => {
  assert.deepEqual(reachOf(' lena@bar.de '), { mail: 'lena@bar.de' });
  assert.deepEqual(reachOf('+49 371 / 123-45'), { tel: '+4937112345' });
  assert.deepEqual(reachOf('0371 12'), {});
  assert.deepEqual(reachOf('Instagram @bar'), {});
});
