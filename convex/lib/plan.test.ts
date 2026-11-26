/// <reference types="node" />
// Run: node --test convex/lib/plan.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkName, checkToken, isOver, isTonight, leading, minutesUntil, newShareToken, nextUp, planState } from './plan.ts';

test('share tokens are url-safe, 22 chars and unique', () => {
  const tokens = new Set(Array.from({ length: 1000 }, newShareToken));
  assert.equal(tokens.size, 1000);
  for (const t of tokens) assert.match(t, /^[\w-]{22}$/);
});

test('names are trimmed and bounded', () => {
  assert.equal(checkName('  Lena   M. '), 'Lena M.');
  assert.throws(() => checkName('   '));
  assert.throws(() => checkName('x'.repeat(31)));
});

test('guest tokens must look like tokens', () => {
  const t = newShareToken();
  assert.equal(checkToken(t), t);
  assert.throws(() => checkToken('short'));
  assert.throws(() => checkToken('has spaces and is long enough'));
});

// --- The life of a plan ---
const H = 3_600_000;
const NOW = Date.UTC(2026, 10, 27, 17); // Fri 18:00 in Berlin
const opt = (_id: string, startsAt: number, votes: number, cancelled = false) => ({ _id, startsAt, votes, cancelled });

test('the leading option has the most votes; ties go to the earlier start; cancelled never leads', () => {
  assert.equal(leading([opt('a', NOW + 2 * H, 1), opt('b', NOW + 3 * H, 3)])?._id, 'b');
  assert.equal(leading([opt('a', NOW + 3 * H, 2), opt('b', NOW + 2 * H, 2)])?._id, 'b');
  assert.equal(leading([opt('a', NOW + 2 * H, 5, true), opt('b', NOW + 3 * H, 0)])?._id, 'b');
  assert.equal(leading([]), null);
});

test('a plan is voting, then fixed, then over', () => {
  const options = [opt('a', NOW + 2 * H, 1), opt('b', NOW - 7 * H, 3)];
  assert.equal(planState({ status: 'open', winnerId: null, options }, NOW), 'voting');
  assert.equal(planState({ status: 'locked', winnerId: 'a', options }, NOW), 'fixed');
  assert.equal(planState({ status: 'locked', winnerId: 'b', options }, NOW), 'over');
  // The winner's event was taken down, or every option has passed.
  assert.equal(planState({ status: 'locked', winnerId: 'gone', options }, NOW), 'over');
  assert.equal(planState({ status: 'open', winnerId: null, options }, NOW + 9 * H), 'over');
  assert.equal(planState({ status: 'open', winnerId: null, options: [] }, NOW), 'over');
});

test('next up is the earliest thing that is still ahead and not cancelled', () => {
  const things = [
    { id: 'late', startsAt: NOW + 30 * H },
    { id: 'gone', startsAt: NOW - 7 * H },
    { id: 'off', startsAt: NOW + H, cancelled: true },
    { id: 'running', startsAt: NOW - H },
    { id: 'soon', startsAt: NOW + 2 * H },
  ];
  assert.equal(nextUp(things, NOW)?.id, 'running');
  assert.equal(nextUp([], NOW), null);
  assert.equal(isOver(NOW - 6 * H, NOW), false);
});

test('tonight runs until 06:00 the next morning', () => {
  const tz = 'Europe/Berlin';
  assert.equal(isTonight(NOW + 3 * H, NOW, tz), true); // 21:00
  assert.equal(isTonight(NOW + 8 * H, NOW, tz), true); // 02:00 the same night
  assert.equal(isTonight(NOW + 13 * H, NOW, tz), false); // 07:00 tomorrow
  assert.equal(isTonight(NOW + 27 * H, NOW, tz), false); // tomorrow evening
});

test('minutes until the start never go below zero', () => {
  assert.equal(minutesUntil(NOW + 90 * 60_000, NOW), 90);
  assert.equal(minutesUntil(NOW + 30_001, NOW), 1);
  assert.equal(minutesUntil(NOW - H, NOW), 0);
});
