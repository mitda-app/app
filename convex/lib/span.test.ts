/// <reference types="node" />
// Run: node --test convex/lib/span.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cardTime, carried } from './span.ts';

const H = 3_600_000;
const at = (day: number, hour: number) => Date.UTC(2027, 5, day, hour); // 4 June 2027 is a Friday
const festival = { startsAt: at(4, 14), endsAt: at(6, 23) };

test('carried: only what runs longer than a day and is still on', () => {
  assert.equal(carried(festival, at(5, 6)), true);
  assert.equal(carried(festival, at(4, 12)), false); // not started: it is in the list by its own start
  assert.equal(carried(festival, at(7, 6)), false); // over
  assert.equal(carried({ startsAt: at(4, 22), endsAt: at(5, 7) }, at(5, 6)), false); // a club night past 06:00
  assert.equal(carried({ startsAt: at(4, 22) }, at(4, 23)), false); // no end
});

test('cardTime: own start, the day’s first act, or "on until"', () => {
  const sat = [at(5, 6), at(6, 6)] as const;
  assert.deepEqual(cardTime(festival, at(4, 6), at(5, 6), at(4, 9)), { startsAt: festival.startsAt, runsUntil: null });
  // Saturday, looked at on Friday: no programme = on all day, sorted first.
  assert.deepEqual(cardTime(festival, ...sat, at(4, 9)), { startsAt: sat[0], runsUntil: festival.endsAt });
  const program = [{ startsAt: at(4, 15) }, { startsAt: at(5, 13) }, { startsAt: at(5, 20) }, { startsAt: at(6, 12) }];
  assert.deepEqual(cardTime({ ...festival, program }, ...sat, at(4, 9)), { startsAt: at(5, 13), runsUntil: null });
  // Saturday afternoon, "tonight" (the list starts now): it is on, whatever the next act is.
  const now = at(5, 15);
  assert.deepEqual(cardTime({ ...festival, program }, now, at(6, 6), now), { startsAt: now, runsUntil: festival.endsAt });
  assert.ok(now - cardTime(festival, now, now + H, now).startsAt === 0);
});
