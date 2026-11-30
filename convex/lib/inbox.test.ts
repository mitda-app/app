/// <reference types="node" />
// Run: node --test convex/lib/inbox.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { changedFields, claimKey, isClaimKey, urgency, type Lane } from './inbox.ts';
import { DAY, HOUR } from './time.ts';

const now = Date.UTC(2026, 10, 29, 12);
const u = (lane: Lane, waitingSince: number, more: { nudged?: boolean; due?: number | null } = {}) => urgency({ lane, waitingSince, ...more }, now);

test('reports come first, even a fresh one over an old message', () => {
  assert.ok(u('report', now - HOUR) > u('message', now - 30 * DAY));
  assert.ok(u('report', now - 2 * DAY) > u('report', now - DAY));
});

test('messages and nudged requests: longest waiting first, both above dated items', () => {
  assert.ok(u('message', now - 2 * DAY) > u('request', now - DAY, { nudged: true }));
  assert.ok(u('request', now - 3 * DAY, { nudged: true }) > u('message', now - DAY));
  assert.ok(u('message', now - HOUR) > u('review', now - 10 * DAY, { due: now + HOUR }));
});

test('an item due within 48 hours beats one further out, soonest first', () => {
  assert.ok(u('review', now - HOUR, { due: now + 47 * HOUR }) > u('review', now - 10 * DAY, { due: now + 49 * HOUR }));
  assert.ok(u('review', now - HOUR, { due: now + HOUR }) > u('review', now - DAY, { due: now + 20 * HOUR }));
  assert.ok(u('review', now - HOUR, { due: now + HOUR }) > u('request', now - 10 * DAY));
  // Already over: no rush.
  assert.ok(u('review', now - HOUR, { due: now - HOUR }) < u('review', now - 2 * HOUR));
});

test('otherwise oldest first, across lanes; a plain request is not a nudged one', () => {
  assert.ok(u('request', now - 2 * DAY) > u('review', now - DAY));
  assert.ok(u('mail', now - 3 * DAY) > u('request', now - 2 * DAY));
  assert.ok(u('request', now - DAY, { nudged: true }) > u('request', now - 5 * DAY));
});

test('look comes last, below everything, even when due soon', () => {
  assert.ok(u('look', now - 30 * DAY, { due: now + HOUR }) < u('mail', now));
  assert.ok(u('look', now - 2 * DAY) > u('look', now - DAY));
});

test('claim keys', () => {
  assert.equal(claimKey('review', 'abc'), 'review:abc');
  assert.equal(claimKey('review', 'abc', 'awareness'), 'review:abc:awareness');
  assert.ok(isClaimKey('look:k17abc_9'));
  assert.ok(isClaimKey('review:abc:awareness'));
  assert.ok(isClaimKey('find:k17abc_9'));
  assert.ok(!isClaimKey('other:abc'));
  assert.ok(!isClaimKey('review:'));
  assert.ok(!isClaimKey('review:a b'));
});

test('changed fields: named once, only what the save sends', () => {
  const old = { title: 'Quiz', priceMin: 500, priceMax: 800, categories: ['quiz'], verifiedAt: 1 };
  assert.deepEqual(changedFields(old, { title: 'Quiz', priceMin: 600, priceMax: 900, categories: ['quiz'], verifiedAt: 2 }), ['Preis']);
  assert.deepEqual(changedFields(old, { title: 'Pubquiz', ageMin: 18 }), ['Titel', 'Alter']);
  assert.deepEqual(changedFields(old, { endsAt: undefined }), []);
});
