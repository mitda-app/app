/// <reference types="node" />
// Run: node --test src/utils/plans-tab.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { holdNeeds, linkToken, needOf, READY_MS } from './plans-tab.ts';

const HOUR = 3600_000;
const now = Date.UTC(2026, 11, 7, 12, 0);
const plan = (over: Partial<Parameters<typeof needOf>[0]> = {}) => ({ mine: true, voters: 2, myVotes: ['a'], myOut: false, options: [{ startsAt: now + 30 * HOUR }, { startsAt: now + 100 * HOUR }], ...over });

test('ready to fix: mine, a yes is in, the earliest option within 48 hours', () => {
  assert.equal(needOf(plan(), now), 'fix');
  assert.equal(needOf(plan({ options: [{ startsAt: now + READY_MS }] }), now), 'fix');
  assert.equal(needOf(plan({ options: [{ startsAt: now + READY_MS + 1 }] }), now), 'none');
  // The day itself, also once it has begun.
  assert.equal(needOf(plan({ options: [{ startsAt: now - 2 * HOUR }] }), now), 'fix');
});

test('not ready: nobody said yes, not mine, or the near option is cancelled', () => {
  assert.equal(needOf(plan({ voters: 0 }), now), 'none');
  assert.equal(needOf(plan({ mine: false }), now), 'none');
  assert.equal(needOf(plan({ options: [{ startsAt: now + HOUR, cancelled: true }, { startsAt: now + 100 * HOUR }] }), now), 'none');
  assert.equal(needOf(plan({ options: [] }), now), 'none');
});

test('waits for my answer until I pick or say I cannot come; fixing goes first', () => {
  assert.equal(needOf(plan({ mine: false, myVotes: [] }), now), 'answer');
  assert.equal(needOf(plan({ mine: false, myVotes: [], myOut: true }), now), 'none');
  assert.equal(needOf(plan({ voters: 0, myVotes: [] }), now), 'answer');
  assert.equal(needOf(plan({ myVotes: [] }), now), 'fix');
});

test('on screen a vote keeps its group; away from the tab it is sorted again', () => {
  const held = { a: 'answer', b: 'none' } as const;
  const next = { a: 'none', b: 'fix', c: 'answer' } as const;
  // `a` was answered and stays, `b` became ready and stays, `c` is new and goes where it belongs; a deleted one is gone.
  assert.deepEqual(holdNeeds({ ...held, gone: 'fix' }, next, true), { a: 'answer', b: 'none', c: 'answer' });
  assert.deepEqual(holdNeeds(held, next, false), next);
});

test('the token in a pasted vote link', () => {
  const token = 'Ab3_dEf-9hIjKlMn0pQr';
  assert.equal(linkToken(`https://mitda.de/v/${token}`), token);
  assert.equal(linkToken(`  Was machen wir? 🗳️\nhttps://mitda.de/v/${token}?x=1 `), token);
  assert.equal(linkToken(`https://mitda.de/v/${token}#k=secretsecretsecretsecret`), token);
  assert.equal(linkToken(`https://mitda.de/get?t=${token}`), token);
  assert.equal(linkToken(token), token);
});

test('not a vote link', () => {
  assert.equal(linkToken(''), undefined);
  assert.equal(linkToken('https://mitda.de/e/k57abcdefghijklmnopq'), undefined);
  assert.equal(linkToken('https://mitda.de/v/short'), undefined);
  assert.equal(linkToken('hallo wie gehts'), undefined);
});
