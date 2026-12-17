/// <reference types="node" />
// Run: node --test convex/lib/hype.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { alsoLiked, FLOOR, heirsOf, levels, proofOf, tally } from './hype.ts';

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

test('series hype: the upcoming date draws on its recent dates, each person once', () => {
  const upcoming = [{ _id: 'quiz3', seriesId: 'quiz' }, { _id: 'quiz4', seriesId: 'quiz' }, { _id: 'gig' }];
  const dates = [
    { _id: 'quiz1', seriesId: 'quiz', startsAt: now - 14 * DAY },
    { _id: 'quiz2', seriesId: 'quiz', startsAt: now - 7 * DAY },
    { _id: 'quiz3', seriesId: 'quiz', startsAt: now - 1 }, // running: a candidate itself, and it hands on to the next
    { _id: 'quiz5', seriesId: 'quiz', startsAt: now + 21 * DAY }, // further out than the candidates: not a recent date
    { _id: 'old', seriesId: 'gone', startsAt: now - 7 * DAY }, // a series without an upcoming date
  ];
  const heirs = heirsOf(upcoming, dates, now);
  assert.deepEqual([...heirs], [['quiz1', ['quiz3', 'quiz4']], ['quiz2', ['quiz3', 'quiz4']], ['quiz3', ['quiz4']]]);

  // Five regulars planned the last two weeks: the next date is "Beliebt", and nobody counts twice.
  const t = tally(now);
  for (const past of ['quiz1', 'quiz2']) for (let p = 0; p < FLOOR; p++) for (const heir of heirs.get(past)!) t.add(heir, 'plan', `p${p}`, now - 7 * DAY);
  assert.equal(t.items.get('quiz3')!.people.size, FLOOR);
  assert.equal(t.items.get('quiz3')!.did.score, FLOOR * 3);
  assert.equal(levels(['quiz3', ...ids(9)], t.items).get('quiz3'), 'beliebt');
});

test('alsoLiked: a pair needs FLOOR people in common, and the closest crowd comes first', () => {
  const t = tally(0);
  const people = (n: number, from = 0) => Array.from({ length: n }, (_, i) => `u${from + i}`);
  for (const u of people(5)) for (const p of ['a', 'b']) t.add(p, 'save', u);
  for (const u of people(4)) t.add('c', 'save', u); // one short of the floor with a and b
  for (const u of people(40)) t.add('big', 'save', u); // everybody's place
  const also = alsoLiked(['a', 'b', 'c', 'big'], t.items);
  assert.deepEqual(also.get('a'), ['b', 'big']);
  assert.equal(also.has('c'), false);
});
