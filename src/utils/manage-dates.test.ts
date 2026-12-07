/// <reference types="node" />
// Run: node --test src/utils/manage-dates.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EVENT_MS } from '../../convex/lib/time.ts';
import { DAY, endOfDay, fromHHMM, fromYmd, HOUR, isoWeekday, nextSlotStart, nextWeekSameTime, nightDay, shiftSlots, slotFits, startOfDay, toHHMM, toYmd } from './manage-dates.ts';

// Local wall-clock dates, so the tests pass in any timezone. 2026-11-25 is a Wednesday.
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const now = at(2026, 11, 25, 15, 0);

test('a duplicate lands on the same weekday and time after today', () => {
  assert.equal(nextWeekSameTime(at(2026, 11, 17, 19, 30), now), at(2026, 12, 1, 19, 30)); // Tue → next Tue
  assert.equal(nextWeekSameTime(at(2026, 11, 19, 20, 0), now), at(2026, 11, 26, 20, 0)); // Thu → tomorrow
  assert.equal(nextWeekSameTime(at(2026, 11, 18, 21, 0), now), at(2026, 12, 2, 21, 0)); // Wed = today → next week
  assert.equal(nextWeekSameTime(at(2025, 3, 2, 18, 0), now), at(2026, 11, 29, 18, 0)); // long ago, a Sunday
  assert.equal(nextWeekSameTime(at(2026, 12, 12, 22, 15), now), at(2026, 11, 28, 22, 15)); // a future Saturday
});

test('day bounds', () => {
  assert.equal(startOfDay(now), at(2026, 11, 25));
  assert.equal(endOfDay(now), at(2026, 11, 26) - 1);
  assert.equal(endOfDay(endOfDay(now)), endOfDay(now));
});

test('weekday is 1 = Mon … 7 = Sun', () => {
  assert.equal(isoWeekday(now), 3);
  assert.equal(isoWeekday(at(2026, 11, 29)), 7);
  assert.equal(isoWeekday(at(2026, 11, 30)), 1);
});

test('"HH:MM" round trip', () => {
  assert.equal(toHHMM(at(2026, 11, 25, 9, 5)), '09:05');
  assert.equal(fromHHMM('19:30', now), at(2026, 11, 25, 19, 30));
  assert.equal(toHHMM(fromHHMM('00:00', now)), '00:00');
  assert.equal(toHHMM(fromHHMM('23:59', now)), '23:59');
});

test("'YYYY-MM-DD' round trip", () => {
  assert.equal(toYmd(now), '2026-11-25');
  assert.equal(toYmd(at(2027, 1, 3, 23, 59)), '2027-01-03');
  assert.equal(fromYmd('2026-11-25'), at(2026, 11, 25));
  assert.equal(toYmd(fromYmd('2028-02-29')), '2028-02-29');
});

test('acts move with the event and keep an unset end unset', () => {
  const acts = [{ title: 'A', startsAt: now, endsAt: now + HOUR }, { title: 'B', startsAt: now + HOUR }];
  assert.deepEqual(shiftSlots(acts, 7 * DAY), [{ title: 'A', startsAt: now + 7 * DAY, endsAt: now + 7 * DAY + HOUR }, { title: 'B', startsAt: now + 7 * DAY + HOUR, endsAt: undefined }]);
  assert.deepEqual(shiftSlots(shiftSlots(acts, -HOUR), HOUR)[0], acts[0]);
});

test('a new act starts with the event, then an hour after the last one or at its end', () => {
  assert.equal(nextSlotStart([], now), now);
  assert.equal(nextSlotStart([{ startsAt: now }], now), now + HOUR);
  assert.equal(nextSlotStart([{ startsAt: now, endsAt: now + HOUR / 2 }], now), now + HOUR);
  assert.equal(nextSlotStart([{ startsAt: now }, { startsAt: now + HOUR, endsAt: now + 3 * HOUR }], now), now + 3 * HOUR);
});

test('an act starts while the event runs and ends within a day of its own start', () => {
  const event = { startsAt: now, endsAt: now + 3 * HOUR };
  assert.equal(slotFits({ startsAt: now }, event), true);
  assert.equal(slotFits({ startsAt: now - 1 }, event), false);
  assert.equal(slotFits({ startsAt: now + 3 * HOUR }, event), false); // the event's end is too late
  assert.equal(slotFits({ startsAt: now + 2 * HOUR, endsAt: now + 5 * HOUR }, event), true); // may run past the end
  assert.equal(slotFits({ startsAt: now, endsAt: now }, event), false);
  assert.equal(slotFits({ startsAt: now, endsAt: now + DAY + 1 }, event), false);
  // Without an end the event lasts EVENT_MS, as on the server.
  assert.equal(slotFits({ startsAt: now + EVENT_MS - 1 }, { startsAt: now }), true);
  assert.equal(slotFits({ startsAt: now + EVENT_MS }, { startsAt: now }), false);
});

test('"Deal für heute" after midnight is for the night that is still running', () => {
  const late = new Date(2026, 11, 9, 1, 30).getTime(); // Wed 01:30
  assert.equal(isoWeekday(nightDay(late)), 2); // Tuesday's night
  assert.equal(toYmd(startOfDay(nightDay(late))), '2026-12-08');
  const evening = new Date(2026, 11, 8, 19, 0).getTime();
  assert.equal(toYmd(endOfDay(nightDay(evening))), '2026-12-08');
});
