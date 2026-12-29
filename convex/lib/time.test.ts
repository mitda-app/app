/// <reference types="node" />
// Run: node --test convex/lib/time.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { deDate, deDateTime, deTime, deWhen, endOf, EVENT_MS, feedWindow, fromWallClock, hhmm, localDate, mondayOf, nightDay, nightOf, rangeOf, sameDay, wallClock } from './time.ts';

const TZ = 'Europe/Berlin';
const iso = (ms: number) => new Date(ms).toISOString();

test('wallClock says what Intl says: both DST switches, random times, zones off the whole hour', () => {
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  for (const tz of [TZ, 'UTC', 'America/St_Johns', 'Asia/Kathmandu', 'Australia/Lord_Howe', 'Pacific/Chatham']) {
    const plain = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' });
    const same = (ms: number) => {
      const p = Object.fromEntries(plain.formatToParts(ms).map((x) => [x.type, x.value]));
      assert.deepEqual(wallClock(ms, tz), { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute, weekday: DAYS.indexOf(p.weekday) + 1 }, `${tz} ${iso(ms)}`);
    };
    // Every 5 minutes around Berlin's switches (01:00 UTC), and the last and first millisecond at each.
    for (const day of ['2026-03-29', '2026-10-25']) {
      const at = Date.parse(`${day}T01:00:00Z`);
      for (let m = -180; m <= 180; m += 5) same(at + m * 60_000);
      same(at - 1);
      same(at + 1);
    }
    // More quarter hours than are kept, from a fixed seed so a failure comes back.
    let seed = 1;
    for (let i = 0; i < 6000; i++) {
      seed = (seed * 48271) % 2147483647;
      same(Date.parse('2024-01-01T00:00:00Z') + Math.floor((seed / 2147483647) * 5 * 365 * 86_400_000));
    }
  }
  assert.throws(() => wallClock(NaN, TZ), RangeError);
});

test('fromWallClock handles winter and summer offsets', () => {
  assert.equal(iso(fromWallClock(2026, 1, 15, 20, TZ)), '2026-01-15T19:00:00.000Z');
  assert.equal(iso(fromWallClock(2026, 7, 15, 20, TZ)), '2026-07-15T18:00:00.000Z');
  // DST switch night (29 Mar 2026): 06:00 is already CEST
  assert.equal(iso(fromWallClock(2026, 3, 29, 6, TZ)), '2026-03-29T04:00:00.000Z');
});

test('tonight ends 06:00 next morning, or this morning after midnight', () => {
  const wed20 = Date.parse('2026-11-25T19:00:00Z'); // Wed 20:00 Berlin
  assert.deepEqual(feedWindow('tonight', wed20, TZ).map(iso), [iso(wed20), '2026-11-26T05:00:00.000Z']);
  const thu02 = Date.parse('2026-11-26T01:00:00Z'); // Thu 02:00 Berlin
  assert.equal(iso(feedWindow('tonight', thu02, TZ)[1]), '2026-11-26T05:00:00.000Z');
});

test('weekend is Fri 17:00 → Mon 06:00, starting now once it has begun', () => {
  const wed = Date.parse('2026-11-25T10:00:00Z');
  assert.deepEqual(feedWindow('weekend', wed, TZ).map(iso), ['2026-11-27T16:00:00.000Z', '2026-11-30T05:00:00.000Z']);
  const sat = Date.parse('2026-11-28T12:00:00Z');
  assert.deepEqual(feedWindow('weekend', sat, TZ).map(iso), [iso(sat), '2026-11-30T05:00:00.000Z']);
  const sun = Date.parse('2026-11-29T12:00:00Z');
  assert.equal(iso(feedWindow('weekend', sun, TZ)[1]), '2026-11-30T05:00:00.000Z');
});

test('tomorrow starts where tonight ends; week runs seven nights', () => {
  const wed20 = Date.parse('2026-11-25T19:00:00Z'); // Wed 20:00 Berlin
  assert.deepEqual(feedWindow('tomorrow', wed20, TZ).map(iso), ['2026-11-26T05:00:00.000Z', '2026-11-27T05:00:00.000Z']);
  const thu02 = Date.parse('2026-11-26T01:00:00Z'); // Thu 02:00 Berlin: still Wednesday night
  assert.equal(iso(feedWindow('tomorrow', thu02, TZ)[0]), '2026-11-26T05:00:00.000Z');
  assert.deepEqual(feedWindow('week', wed20, TZ).map(iso), [iso(wed20), '2026-12-02T05:00:00.000Z']);
});

test('single days follow tomorrow: 06:00 → 06:00, counted from tonight', () => {
  const wed20 = Date.parse('2026-11-25T19:00:00Z'); // Wed 20:00 Berlin
  assert.deepEqual(feedWindow('day2', wed20, TZ).map(iso), ['2026-11-27T05:00:00.000Z', '2026-11-28T05:00:00.000Z']);
  assert.equal(feedWindow('day2', wed20, TZ)[0], feedWindow('tomorrow', wed20, TZ)[1]);
  // Over the month's end.
  assert.deepEqual(feedWindow('day6', wed20, TZ).map(iso), ['2026-12-01T05:00:00.000Z', '2026-12-02T05:00:00.000Z']);
  assert.equal(feedWindow('day6', wed20, TZ)[1], feedWindow('week', wed20, TZ)[1]);
  const thu02 = Date.parse('2026-11-26T01:00:00Z'); // Thu 02:00 Berlin: still Wednesday night
  assert.deepEqual(feedWindow('day2', thu02, TZ), feedWindow('day2', wed20, TZ));
  // Across the switch to summer time (29 Mar 2026) the night still ends at 06:00 local.
  const fri = Date.parse('2026-03-27T19:00:00Z');
  assert.deepEqual(feedWindow('day2', fri, TZ).map(iso), ['2026-03-29T04:00:00.000Z', '2026-03-30T04:00:00.000Z']);
});

test('nightDay names the day a night starts on', () => {
  const wed20 = Date.parse('2026-11-25T19:00:00Z');
  assert.equal(iso(nightDay(0, wed20, TZ)), '2026-11-25T11:00:00.000Z');
  assert.equal(iso(nightDay(3, wed20, TZ)), '2026-11-28T11:00:00.000Z'); // Saturday
  const thu02 = Date.parse('2026-11-26T01:00:00Z'); // after midnight it is still Wednesday's night
  assert.equal(nightDay(0, thu02, TZ), nightDay(0, wed20, TZ));
});

test('sameDay: the picked date stays when the clock moves on', () => {
  const [wed20, thu02, thu12, sat12, mon12] = ['2026-11-25T19:00:00Z', '2026-11-26T01:00:00Z', '2026-11-26T11:00:00Z', '2026-11-28T11:00:00Z', '2026-11-30T11:00:00Z'].map((x) => Date.parse(x));
  assert.equal(sameDay('day3', wed20, thu12, TZ), 'day2'); // Saturday
  assert.equal(sameDay('day3', wed20, sat12, TZ), 'tonight');
  assert.equal(sameDay('tomorrow', wed20, thu12, TZ), 'tonight');
  assert.equal(sameDay('day3', wed20, thu02, TZ), 'day3'); // still Wednesday's night
  assert.equal(sameDay('tonight', wed20, thu12, TZ), 'tonight'); // over: today
  assert.equal(sameDay('day2', wed20, mon12, TZ), 'tonight');
  assert.equal(sameDay('weekend', wed20, sat12, TZ), 'weekend');
  assert.equal(sameDay('weekend', sat12, mon12, TZ), 'tonight');
  assert.equal(rangeOf(sat12, wed20, TZ), 'day3');
  assert.equal(rangeOf(Date.parse('2026-12-02T11:00:00Z'), wed20, TZ), null); // past the strip
});

test('nightOf: before 06:00 is last night, also on DST nights', () => {
  assert.equal(nightOf(Date.parse('2026-11-26T01:00:00Z'), TZ), '2026-11-25'); // Thu 02:00 → Wed's night
  assert.equal(nightOf(Date.parse('2026-11-26T05:00:00Z'), TZ), '2026-11-26'); // Thu 06:00 → Thu
  assert.equal(nightOf(Date.parse('2026-03-29T03:30:00Z'), TZ), '2026-03-28'); // 05:30 CEST on the switch night
  assert.equal(nightOf(Date.parse('2026-10-25T04:30:00Z'), TZ), '2026-10-24'); // 05:30 CET after the fall-back hour
  assert.equal(localDate(Date.parse('2026-11-25T23:30:00Z'), TZ), '2026-11-26');
});

test('endOf, hhmm and the German formatters', () => {
  assert.equal(endOf({ startsAt: 1000 }), 1000 + EVENT_MS);
  assert.equal(endOf({ startsAt: 1000, endsAt: 5000 }), 5000);
  assert.equal(hhmm(9 * 60 + 5), '09:05');
  const sat20 = Date.parse('2026-12-05T19:00:00Z');
  assert.equal(deTime(sat20, TZ), '20:00');
  assert.equal(deDate(sat20, TZ), 'Sa., 5.12.');
  assert.equal(deDateTime(sat20, TZ), 'Sa., 5.12., 20:00');
  assert.equal(deWhen(sat20, TZ), 'Sa., 20:00');
});

test('mondayOf: the city’s week, also right after midnight', () => {
  assert.equal(mondayOf(Date.parse('2026-12-24T12:00:00Z'), TZ), '2026-12-21');
  assert.equal(mondayOf(Date.parse('2026-12-20T23:30:00Z'), TZ), '2026-12-21'); // Monday 00:30 in Chemnitz
  assert.equal(mondayOf(Date.parse('2026-12-20T22:30:00Z'), TZ), '2026-12-14');
});
