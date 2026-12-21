/// <reference types="node" />
// Run: node --test convex/lib/outreach.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CODE_LENGTH, isDue, logged, LOG_MAX, newCode, parseCode, stageOf, todayPicks } from './outreach.ts';

const DAY = 24 * 60 * 60 * 1000;
const now = 100 * DAY;

test('stage: an account wins over every answer', () => {
  assert.equal(stageOf(null, false), 'open');
  assert.equal(stageOf({ askedAt: 1 }, false), 'asked');
  assert.equal(stageOf({ askedAt: 1, answer: 'yes' }, false), 'yes');
  assert.equal(stageOf({ answer: 'no' }, false), 'no');
  assert.equal(stageOf({ answer: 'no' }, true), 'account');
});

test('due: only asked and silent for five days', () => {
  assert.equal(isDue({ askedAt: now - 4 * DAY }, false, now), false);
  assert.equal(isDue({ askedAt: now - 5 * DAY }, false, now), true);
  assert.equal(isDue({ askedAt: now - 9 * DAY, answer: 'no' }, false, now), false);
  assert.equal(isDue(null, false, now), false);
});

test('today: yes without account, then due, then open by anchor and events; never a no or a fresh ask', () => {
  const rows = [
    { id: 'open-small', events: 1, hasAccount: false },
    { id: 'no', answer: 'no' as const, events: 9, hasAccount: false },
    { id: 'due', askedAt: now - 6 * DAY, events: 0, hasAccount: false },
    { id: 'fresh', askedAt: now - DAY, events: 9, hasAccount: false },
    { id: 'open-anchor', anchor: true, events: 0, hasAccount: false },
    { id: 'yes', answer: 'yes' as const, events: 0, hasAccount: false },
    { id: 'open-big', events: 7, hasAccount: false },
    { id: 'partner', answer: 'yes' as const, events: 9, hasAccount: true },
  ];
  assert.deepEqual(
    todayPicks(rows, now).map((r) => r.id),
    ['yes', 'due', 'open-anchor', 'open-big', 'open-small'],
  );
  assert.equal(todayPicks(rows, now, 2).length, 2);
});

test('codes: long, typed in capitals works, anything else is no code', () => {
  let i = 0;
  const code = newCode(() => (i++ % 31) / 31);
  assert.equal(code.length, CODE_LENGTH);
  assert.equal(parseCode(` ${code.toUpperCase()} `), code);
  for (const bad of ['', 'abc', code + 'a', code.slice(1) + '0', code.slice(1) + '/']) assert.equal(parseCode(bad), null, bad);
});

test('log: keeps the newest entries', () => {
  let log: number[] | undefined;
  for (let n = 0; n < LOG_MAX + 3; n++) log = logged(log, n);
  assert.equal(log!.length, LOG_MAX);
  assert.equal(log![0], 3);
});
