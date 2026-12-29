/// <reference types="node" />
// Run: node --test convex/lib/nudges.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { freeEvening, keepSent, monthLine, pickNudge, restAgain, resting, REST, type Facts } from './nudges.ts';
import { DAY, fromWallClock } from './time.ts';

const TZ = 'Europe/Berlin';
const at = (d: number, h = 20, m = 12, y = 2026) => fromWallClock(y, m, d, h, TZ);
const now = at(29, 18); // a Tuesday
const event = (title: string, startsAt: number, over = {}) => ({ title, startsAt, status: 'published', review: null, seriesId: null, ...over });

test('the next empty evening is offered what ran there last', () => {
  const past = [event('friday', at(25)), event('friday before', at(18)), event('saturday', at(26, 23))];
  assert.deepEqual(freeEvening(past, [], now, TZ), { event: past[0], startsAt: at(1, 20, 1, 2027) });
  // Friday is taken, whatever is on: Saturday is next. What was called off takes nothing.
  assert.equal(freeEvening(past, [event('x', at(1, 15, 1, 2027))], now, TZ)?.event.title, 'saturday');
  assert.equal(freeEvening(past, [event('x', at(1, 15, 1, 2027), { status: 'cancelled' })], now, TZ)?.event.title, 'friday');
});

test('the same hour on the clock, also across the change to summer time', () => {
  const spring = fromWallClock(2027, 3, 24, 18, TZ);
  assert.deepEqual(freeEvening([event('sunday', fromWallClock(2027, 3, 21, 20, TZ))], [], spring, TZ)?.startsAt, fromWallClock(2027, 3, 28, 20, TZ));
});

test('no tip from a series, from what was called off or refused, or from long ago', () => {
  const none = [event('series', at(25), { seriesId: 's' }), event('off', at(25), { status: 'cancelled' }), event('refused', at(25), { review: 'rejected' }), event('old', at(20, 20, 11))];
  assert.equal(freeEvening(none, [], now, TZ), null);
});

test('"Nicht jetzt" rests a tip for a week, the second time for good', () => {
  const once = restAgain(null, now);
  assert.equal(resting(undefined, now), false);
  assert.equal(resting(once, now + REST - 1), true);
  assert.equal(resting(once, now + REST), false);
  assert.equal(resting(restAgain(once, now + REST), now + 100 * REST), true);
});

test('the month only says what is true and near', () => {
  assert.deepEqual(monthLine(34, 28, 36), { key: 'near', count: 3 });
  assert.deepEqual(monthLine(37, 28, 36), { key: 'best', count: 37 });
  assert.deepEqual(monthLine(20, 14, 36), { key: 'more', count: 6 });
  assert.equal(monthLine(10, 14, 36), null);
  assert.equal(monthLine(0, 0, 3), null); // nobody yet: no goal
  assert.equal(monthLine(4, 0, 0), null); // the first month has no best to beat
});

const facts = (over: Partial<Facts> = {}): Facts => ({ weekday: 1, month: '2026-12', monthAt: (ms) => new Date(ms).toISOString().slice(0, 7), last: 0, groups: 0, best: 0, repeat: false, sign: false, ...over });

test('one nudge a morning, news before a question, and nothing when nothing is true', () => {
  assert.equal(pickNudge([], facts(), now), null);
  assert.equal(pickNudge([], facts({ last: 2 }), now), null); // a small night is no news
  assert.equal(pickNudge([], facts({ last: 5, groups: 34, best: 36, repeat: true, sign: true }), now), 'morning');
  assert.equal(pickNudge([], facts({ groups: 34, best: 36, repeat: true }), now), 'near');
  assert.equal(pickNudge([], facts({ groups: 2, best: 4 }), now), null); // too small a month for a goal
  assert.equal(pickNudge([], facts({ groups: 40, best: 36 }), now), null); // reached: nothing left to go
  assert.equal(pickNudge([], facts({ repeat: true, sign: true }), now), 'repeat');
  assert.equal(pickNudge([], facts({ weekday: 3, repeat: true }), now), null); // that one is Monday's
});

test('at most two a week, each only as often as it stays news', () => {
  const sent = (kind: 'morning' | 'near' | 'sign' | 'first', days: number) => ({ kind, at: now - days * DAY });
  assert.equal(pickNudge([sent('first', 1), sent('sign', 6)], facts({ last: 9 }), now), null);
  assert.equal(pickNudge([sent('morning', 3)], facts({ last: 9 }), now), null);
  assert.equal(pickNudge([sent('morning', 7)], facts({ last: 9 }), now), 'morning');
  assert.equal(pickNudge([sent('near', 10)], facts({ groups: 34, best: 36 }), now), null); // once a month
  assert.equal(pickNudge([sent('near', 40)], facts({ groups: 34, best: 36 }), now), 'near');
  assert.equal(pickNudge([sent('sign', 300)], facts({ sign: true }), now), null); // once
});

test('what was sent stays short and still knows the last of each kind', () => {
  const kept = keepSent([{ kind: 'sign', at: now - 300 * DAY }, { kind: 'morning', at: now - 20 * DAY }, { kind: 'morning', at: now - 9 * DAY }, { kind: 'near', at: now - 2 * DAY }], { kind: 'morning', at: now });
  assert.deepEqual(kept.map((s) => [s.kind, Math.round((now - s.at) / DAY)]), [['sign', 300], ['near', 2], ['morning', 0]]);
});
