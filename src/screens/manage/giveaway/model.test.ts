/// <reference types="node" />
// Run: node --test src/screens/manage/giveaway/model.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkGiveaway } from '../../../../convex/lib/giveaway.ts';
import { DAY, HOUR } from '../../../../convex/lib/time.ts';
import { canStart, drawProblem, firstDraw, groupMax, suggestedGroup } from './model.ts';

const at = (day: number, h: number, m = 0) => new Date(2027, 0, day, h, m).getTime();
const now = at(1, 14, 37);

test('the draw is suggested for 18:00 two days before the event', () => {
  assert.equal(firstDraw(now, at(8, 20)), at(6, 18));
  assert.equal(firstDraw(now, at(8, 10)), at(6, 18));
});

test('too close or too far away: the nearest moment the server takes', () => {
  // Two days and a bit: the next full hour after a day.
  assert.equal(firstDraw(now, at(3, 20)), at(2, 15));
  // Two months: the last evening within 30 days.
  assert.equal(firstDraw(now, at(1, 20) + 60 * DAY), at(30, 18));
});

test('every suggestion passes the server’s check, minutes later too', () => {
  for (let h = 48.5; h < 24 * 70; h += 0.5) {
    const startsAt = now + h * HOUR;
    assert.ok(canStart(now, startsAt));
    const drawAt = firstDraw(now, startsAt);
    for (const sent of [now, now + 10 * 60_000]) {
      assert.equal(drawProblem(drawAt, sent, startsAt), undefined, `${h} h`);
      checkGiveaway({ prize: 'Tickets', count: 10, maxGroup: suggestedGroup(10), drawAt }, startsAt, sent);
    }
  }
  assert.equal(canStart(now, now + 2 * DAY), false);
});

test('a refused time says why', () => {
  const startsAt = at(8, 20);
  assert.equal(drawProblem(at(7, 21), now, startsAt), 'late');
  assert.equal(drawProblem(at(2, 14), now, startsAt), 'soon');
  assert.equal(drawProblem(now + 31 * DAY, now, now + 60 * DAY), 'far');
});

test('the largest group: half, never more than there is or ten', () => {
  assert.deepEqual([1, 2, 3, 10, 50].map(suggestedGroup), [1, 1, 2, 5, 10]);
  assert.deepEqual([1, 4, 50].map(groupMax), [1, 4, 10]);
});
