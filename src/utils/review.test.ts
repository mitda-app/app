/// <reference types="node" />
// Run: node --test src/utils/review.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DAY } from '../../convex/lib/time.ts';
import { asked, canAsk, noted, opened, writeReviewUrl, type ReviewState } from './review.ts';

const NOW = 400 * DAY;
const twoDays = opened(opened({}, 'Mon'), 'Tue');
const happy = noted(noted(twoDays, 'super', NOW), 'fixed', NOW);

test('asks on a second day with enough points, in daytime', () => {
  assert.equal(canAsk(happy, NOW, 14, '1.0.0'), true);
  assert.equal(canAsk(happy, NOW, 23, '1.0.0'), false);
  assert.equal(canAsk(happy, NOW, 9, '1.0.0'), false);
});

test('not on the first day of use', () => {
  const firstDay = noted(noted(opened({}, 'Mon'), 'super', NOW), 'deal', NOW);
  assert.equal(canAsk(opened(firstDay, 'Mon'), NOW, 14, '1.0.0'), false);
});

test('a bad moment takes points and rests the ask for three days', () => {
  const s = noted(noted(happy, 'deal', NOW), 'no', NOW);
  assert.ok((s.score ?? 0) >= 5);
  assert.equal(canAsk(s, NOW + DAY, 14, '1.0.0'), false);
  assert.equal(canAsk(s, NOW + 3 * DAY, 14, '1.0.0'), true);
});

test('the score has a floor', () => {
  let s: ReviewState = twoDays;
  for (let i = 0; i < 5; i++) s = noted(s, 'crash', NOW);
  assert.equal(s.score, -5);
});

test('once per version and 120 days', () => {
  const after = noted(noted(asked(happy, NOW, '1.0.0'), 'super', NOW), 'super', NOW);
  assert.equal(after.score, 6);
  assert.equal(canAsk(after, NOW + 200 * DAY, 14, '1.0.0'), false);
  assert.equal(canAsk(after, NOW + 100 * DAY, 14, '1.1.0'), false);
  assert.equal(canAsk(after, NOW + 121 * DAY, 14, '1.1.0'), true);
});

test('days keep the last seven', () => {
  let s: ReviewState = {};
  for (const d of ['1', '2', '3', '4', '5', '6', '7', '8', '8']) s = opened(s, d);
  assert.deepEqual(s.days, ['2', '3', '4', '5', '6', '7', '8']);
});

test('write-review link: App Store only', () => {
  assert.equal(writeReviewUrl('ios', 'https://apps.apple.com/de/app/mitda/id1'), 'https://apps.apple.com/de/app/mitda/id1?action=write-review');
  assert.equal(writeReviewUrl('android', 'https://play.google.com/store/apps/details?id=de.mitda.app'), 'https://play.google.com/store/apps/details?id=de.mitda.app');
  assert.equal(writeReviewUrl('ios', undefined), undefined);
});
