/// <reference types="node" />
// Run: node --test convex/lib/visits.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { askable, dedupe, duringEvent, isYesterday, jobNight, nightBounds, pick, planGoers, pushes, stronger, wasNear, wentAlong, HINTS, MAX_CARDS } from './visits.ts';

const TZ = 'Europe/Berlin';
const at = (iso: string) => Date.parse(iso);
const HOUR = 3_600_000;

test('every hint gives the card, all but a save give the push', () => {
  assert.deepEqual(
    HINTS.filter((h) => !pushes(h)),
    ['saved'],
  );
  assert.equal(stronger('saved', 'redeem'), 'redeem');
  assert.equal(stronger('plan', 'calendar'), 'plan');
});

test('a night runs from 06:00 to 06:00, also across the clock change', () => {
  // Winter: UTC+1.
  assert.deepEqual(nightBounds('2026-11-27', TZ), [at('2026-11-27T05:00:00Z'), at('2026-11-28T05:00:00Z')]);
  // The night the clocks go forward (29 March 2026) is an hour short.
  const [from, to] = nightBounds('2026-03-28', TZ);
  assert.equal((to - from) / HOUR, 23);
});

test('the morning job is about the same night at 05:00 and at 11:00', () => {
  assert.equal(jobNight(at('2026-11-28T04:00:00Z'), TZ), '2026-11-27'); // Sat 05:00
  assert.equal(jobNight(at('2026-11-28T10:00:00Z'), TZ), '2026-11-27'); // Sat 11:00
  // The Sunday the clocks went forward: still Saturday's night.
  assert.equal(jobNight(at('2026-03-29T03:00:00Z'), TZ), '2026-03-28'); // 05:00 CEST
  assert.equal(jobNight(at('2026-03-29T09:00:00Z'), TZ), '2026-03-28'); // 11:00 CEST
});

test('a night is asked about once it is over, for seven days', () => {
  const friday = '2026-11-27';
  assert.equal(askable(friday, at('2026-11-28T03:00:00Z'), TZ), false); // Sat 04:00: still that night
  assert.equal(askable(friday, at('2026-11-28T05:00:00Z'), TZ), true); // Sat 06:00
  assert.equal(isYesterday(friday, at('2026-11-28T10:00:00Z'), TZ), true);
  assert.equal(isYesterday(friday, at('2026-11-29T10:00:00Z'), TZ), false);
  assert.equal(askable(friday, at('2026-12-05T04:00:00Z'), TZ), true); // the 7th morning after, 05:00
  assert.equal(askable(friday, at('2026-12-05T05:00:00Z'), TZ), false);
  assert.equal(askable('2026-11-29', at('2026-11-28T10:00:00Z'), TZ), false); // a calendar entry for tomorrow
});

test('one card per thing and night, surest first, three at most', () => {
  const cards = pick([
    { eventId: 'e1', placeId: 'p1', day: '2026-11-27', hint: 'saved' as const },
    { eventId: 'e1', placeId: 'p1', day: '2026-11-27', hint: 'plan' as const },
    { placeId: 'p1', day: '2026-11-27', hint: 'redeem' as const }, // the place itself is another thing than the event there
    { eventId: 'e2', day: '2026-11-26', hint: 'calendar' as const },
    { eventId: 'e3', day: '2026-11-27', hint: 'calendar' as const },
    { eventId: 'e4', day: '2026-11-25', hint: 'saved' as const },
  ]);
  assert.equal(cards.length, MAX_CARDS);
  assert.deepEqual(
    cards.map((c) => [c.eventId ?? c.placeId, c.hint]),
    [
      ['p1', 'redeem'],
      ['e1', 'plan'],
      ['e3', 'calendar'], // the newer night before the older one
    ],
  );
});

test('dedupe keeps the strongest hint per key', () => {
  const rows = [
    { userId: 'u1', hint: 'saved' as const },
    { userId: 'u1', hint: 'round' as const },
    { userId: 'u2', hint: 'home' as const },
  ];
  assert.deepEqual(
    dedupe(rows, (r) => r.userId).map((r) => r.hint),
    ['round', 'home'],
  );
});

test('a fixed plan speaks for its planner and for who voted for the winner', () => {
  const plan = { creatorId: 'anna', creatorGuest: 'device-anna', winnerId: 'e1' };
  const votes = [
    { userId: 'ben', guestToken: 'device-ben', eventId: 'e1' },
    { userId: 'cem', guestToken: 'device-cem', eventId: 'e2' },
    { guestToken: 'device-guest', eventId: 'e1' },
    { userId: 'dora', guestToken: 'device-dora' }, // "Ich kann diesmal nicht"
  ];
  assert.deepEqual(planGoers(plan, votes), ['anna', 'ben']);
  assert.equal(wentAlong(plan, votes, { guestToken: 'device-guest' }), true);
  assert.equal(wentAlong(plan, votes, { guestToken: 'device-anna' }), true);
  assert.equal(wentAlong(plan, votes, { userId: 'cem', guestToken: 'device-cem' }), false);
  assert.equal(wentAlong(plan, votes, { userId: null }), false);
  // A place that won, and a plan nobody fixed.
  assert.deepEqual(planGoers({ winnerPlaceId: 'p1' }, [{ userId: 'ben', guestToken: 'b', placeId: 'p1' }]), ['ben']);
  assert.deepEqual(planGoers({}, [{ userId: 'ben', guestToken: 'b', eventId: 'e1' }]), []);
});

test('near: at the place while the event runs', () => {
  const event = { startsAt: at('2026-11-27T19:00:00Z') };
  const site = { lat: 50.8323, lng: 12.9253 };
  const there = { lat: 50.8331, lng: 12.9253 }; // ~90 m north
  const away = { lat: 50.8423, lng: 12.9253 }; // ~1.1 km
  assert.equal(duringEvent(event, event.startsAt - 31 * 60_000), false);
  assert.equal(duringEvent(event, event.startsAt - 29 * 60_000), true);
  assert.equal(duringEvent(event, event.startsAt + 6 * HOUR + 1), false); // no end: 6 h
  assert.equal(duringEvent({ ...event, endsAt: event.startsAt + 2 * HOUR }, event.startsAt + 3 * HOUR), false);
  assert.equal(wasNear(event, site, there, event.startsAt + HOUR), true);
  assert.equal(wasNear(event, site, away, event.startsAt + HOUR), false);
  assert.equal(wasNear(event, { ...site, radiusM: 1000 }, away, event.startsAt + HOUR), true); // a big site reaches further
  assert.equal(wasNear(event, site, there, event.startsAt - 2 * HOUR), false);
});
