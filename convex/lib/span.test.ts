/// <reference types="node" />
// Run: node --test convex/lib/span.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cardTime, carried, endingSoon, isLongRun, longRunTime, longUntilOf, running, runUntilOf, stillOn } from './span.ts';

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

test('running: started and not over, two hours without an end', () => {
  const night = { startsAt: at(4, 20), endsAt: at(5, 3) }; // 22:00 to 05:00 in Berlin
  assert.equal(running(night, at(4, 20) + 2 * 60_000), true);
  assert.equal(running(night, at(5, 3)), false);
  assert.equal(running(night, at(4, 19)), false); // not started
  assert.equal(running({ startsAt: at(4, 20) }, at(4, 21)), true);
  assert.equal(running({ startsAt: at(4, 20) }, at(4, 22)), false);
});

test('a long run is a row of each day it is open', () => {
  const TZ = 'Europe/Berlin'; // UTC+2 in June
  const show = { startsAt: at(1, 17), endsAt: at(30, 16) }; // 1 June 19:00 to 30 June 18:00
  assert.equal(isLongRun(show), true);
  assert.equal(isLongRun(festival), false);
  // Tue–Sun 11–18, Monday closed.
  const day = [{ from: 11 * 60, to: 18 * 60 }];
  const museum = { week: [[], day, day, day, day, day, day] };
  const fri = [at(4, 4), at(5, 4)] as const; // Friday 06:00 to Saturday 06:00
  const open = { startsAt: at(4, 9), runsUntil: null, endsAt: at(4, 16), longUntil: show.endsAt };
  assert.deepEqual(longRunTime(show, museum, ...fri, at(3, 12), TZ), open);
  // "Heute" at 14:10: the list starts now, the tile still says when it opened.
  assert.deepEqual(longRunTime(show, museum, at(4, 12), fri[1], at(4, 12), TZ), open);
  // Closed for today, and on Mondays.
  assert.equal(longRunTime(show, museum, at(4, 17), fri[1], at(4, 17), TZ), null);
  assert.equal(longRunTime(show, museum, at(7, 4), at(8, 4), at(4, 12), TZ), null);
  // The weekend: once, at its first opening.
  assert.equal(longRunTime(show, museum, at(4, 15), at(7, 4), at(4, 15), TZ)?.startsAt, at(4, 9));
  assert.equal(longRunTime(show, museum, at(4, 17), at(7, 4), at(4, 17), TZ)?.startsAt, at(5, 9));
  // No hours to go by (none, or a weekday nobody answered): its own clock. Without one (it ends at the time of day it began) it is simply on.
  const whole = { startsAt: at(1, 8), endsAt: at(30, 8) };
  assert.deepEqual(longRunTime(whole, { ...museum, unset: [0] }, ...fri, at(3, 12), TZ), { startsAt: fri[0], runsUntil: whole.endsAt, longUntil: whole.endsAt });
  // A market from 18:00 to midnight (or 02:00) closes the next day: not on at 09:00, a row from 18:00.
  for (const close of [22, 24]) {
    const xmas = { startsAt: at(1, 16), endsAt: at(29, close) };
    assert.deepEqual(longRunTime(xmas, null, ...fri, at(4, 7), TZ), { startsAt: at(4, 16), runsUntil: null, endsAt: at(4, close), longUntil: xmas.endsAt });
    assert.equal(longRunTime(xmas, null, at(4, 7), fri[1], at(4, 7), TZ)?.startsAt, at(4, 16)); // "Heute" at 09:00: tonight's, not last night's
    assert.equal(longRunTime(xmas, null, at(4, close), fri[1], at(4, close), TZ), null); // closed for today
  }
  assert.equal(longUntilOf(show), show.endsAt);
  assert.equal(longUntilOf(festival), undefined);
  assert.equal(longUntilOf({ startsAt: at(4, 20) }), undefined);
  assert.equal(runUntilOf(festival), festival.endsAt);
  for (const e of [show, { startsAt: at(4, 22), endsAt: at(5, 7) }, { startsAt: at(4, 20) }]) assert.equal(runUntilOf(e), null);
  const market = { startsAt: at(1, 8), endsAt: at(30, 19) }; // 10:00 to 21:00
  assert.deepEqual(longRunTime(market, null, ...fri, at(3, 12), TZ), { startsAt: at(4, 8), runsUntil: null, endsAt: at(4, 19), longUntil: market.endsAt });
  // The opening night is an event like any other, also once it has started.
  assert.deepEqual(longRunTime(show, museum, at(1, 4), at(2, 4), at(1, 9), TZ), { startsAt: show.startsAt, runsUntil: null, endsAt: null, longUntil: show.endsAt });
  assert.equal(longRunTime(show, museum, at(1, 18), at(2, 4), at(1, 18), TZ)?.startsAt, show.startsAt);
  // The last day ends with the run.
  assert.equal(longRunTime(show, museum, at(30, 4), at(31, 4), at(29, 12), TZ)?.endsAt, show.endsAt);
});

test('endingSoon: only in the last two weeks', () => {
  const end = at(30, 16);
  assert.equal(endingSoon(end, at(10, 12)), false);
  assert.equal(endingSoon(end, at(17, 12)), true);
  assert.equal(endingSoon(end, at(30, 17)), false); // over
  assert.equal(endingSoon(null, at(17, 12)), false);
});

test('stillOn: running only in its own night, a later list takes runs of several days', () => {
  const TZ = 'Europe/Berlin'; // UTC+2 in June
  const party = { startsAt: at(4, 21), endsAt: at(5, 5) }; // Friday 23:00 to Saturday 07:00
  assert.equal(stillOn(party, at(4, 21) + 2 * 60_000, TZ), true); // "Heute" at 23:02
  assert.equal(stillOn(party, at(5, 1), TZ), true); // "Heute Nacht" at 03:00
  assert.equal(stillOn(party, at(5, 4), TZ), false); // Saturday's list starts at 06:00: not an event of Saturday
  const late = { startsAt: at(5, 2) + 30 * 60_000 }; // 04:30, no end: over at 06:30
  assert.equal(stillOn(late, at(5, 3), TZ), true);
  assert.equal(stillOn(late, at(5, 4), TZ), false); // never copied into the next day
  assert.equal(stillOn(festival, at(5, 4), TZ), true); // a festival is in each of its days
  assert.equal(stillOn(festival, at(7, 4), TZ), false);
});
