/// <reference types="node" />
// Run: node --test convex/lib/hype.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FLOOR, levels, proofOf, tally } from './hype.ts';

const DAY = 86_400_000;
const now = 100 * DAY;
const ids = (n: number) => Array.from({ length: n }, (_, i) => `item${i}`);
const crowd = (t: ReturnType<typeof tally>, id: string, n: number, at?: number) => {
  for (let p = 0; p < n; p++) t.add(id, 'save', `p${p}`, at);
};

test('below the floor nothing is hyped, however much one group does', () => {
  const t = tally(now);
  for (let p = 0; p < FLOOR - 1; p++) for (const s of ['redeem', 'round', 'plan', 'vote'] as const) t.add('item0', s, `p${p}`, now);
  assert.equal(levels(ids(10), t.items).size, 0);
});

test('one person counts once per signal', () => {
  const t = tally(now);
  for (let i = 0; i < 50; i++) t.add('item0', 'vote', 'same', now);
  assert.equal(t.items.get('item0')!.did.score, 1);
});

test('top tenth: fresh signals = angesagt, undated or steady ones = beliebt', () => {
  const t = tally(now);
  crowd(t, 'item0', 8, now - DAY); // all this week
  crowd(t, 'item1', 6); // saves without a date
  crowd(t, 'item2', 5); // enough people, but not in the top tenth
  const out = levels(ids(20), t.items); // 2 slots
  assert.equal(out.get('item0'), 'angesagt');
  assert.equal(out.get('item1'), 'beliebt');
  assert.equal(out.has('item2'), false);
});

test('a busy week that is normal for the place is not a trend', () => {
  const t = tally(now, 14 * DAY);
  for (let p = 0; p < 6; p++) t.add('item0', 'follow', `p${p}`, now - DAY);
  for (let p = 6; p < 40; p++) t.add('item0', 'follow', `p${p}`, now - 20 * DAY);
  assert.equal(levels(ids(5), t.items).get('item0'), 'beliebt');
});

test('opens can at most double what people did, and never lift an item over the floor', () => {
  const t = tally(now);
  t.opens('item0', 10_000, now);
  crowd(t, 'item1', FLOOR, now);
  t.opens('item1', 10_000, now);
  const out = levels(ids(10), t.items);
  assert.equal(out.has('item0'), false);
  assert.equal(out.get('item1'), 'angesagt');
  const e = t.items.get('item1')!;
  assert.equal(e.did.score + Math.min(e.did.score, e.opens.score), 2 * e.did.score);
});

test('proofOf: override wins, listed shows nothing computed, Neu only with a clock', () => {
  const doc = { _creationTime: now - DAY, hype: 'beliebt' as const };
  assert.equal(proofOf(doc, 'normal'), 'beliebt');
  assert.equal(proofOf(doc, 'listed', now), null);
  assert.equal(proofOf({ ...doc, hypeOverride: 'never' }, 'normal'), null);
  assert.equal(proofOf({ ...doc, hypeOverride: 'never' }, 'normal', now), 'neu');
  assert.equal(proofOf({ ...doc, hypeOverride: 'geheimtipp' }, 'listed'), 'geheimtipp');
  assert.equal(proofOf({ _creationTime: now - 30 * DAY }, 'highlight', now), null);
});

test('guest plans and votes count like opens: no people, capped at what accounts did', () => {
  const now = 100 * 86_400_000;
  const t = tally(now);
  for (let i = 0; i < 1000; i++) t.anon('item0', 'plan', now);
  assert.equal(t.items.get('item0')!.people.size, 0);
  assert.equal(levels(['item0'], t.items).size, 0);
});
