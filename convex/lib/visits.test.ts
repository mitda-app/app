/// <reference types="node" />
// Run: node --test convex/lib/visits.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { askable, asks, dedupe, duringEvent, revierOf, sure, wasThere, wasAway, isYesterday, jobNight, nightBounds, pick, planGoers, pushes, stronger, wasNear, wentAlong, HINTS, MAX_CARDS } from './visits.ts';

const TZ = 'Europe/Berlin';
const at = (iso: string) => Date.parse(iso);
const HOUR = 3_600_000;

test('only a sure hint gives the push and the plain question; away gives no card', () => {
  assert.deepEqual(HINTS.filter(sure), ['redeem', 'near']);
  assert.deepEqual(HINTS.filter(pushes), ['redeem', 'near']);
  assert.deepEqual(HINTS.filter((h) => !asks(h)), ['away']);
  assert.equal(stronger('saved', 'redeem'), 'redeem');
  assert.equal(stronger('plan', 'calendar'), 'plan');
  // Away outranks the guesses, never the proof: left early after being near still asks.
  assert.equal(stronger('away', 'plan'), 'away');
  assert.equal(stronger('away', 'near'), 'near');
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
  assert.equal(duringEvent(event, event.startsAt + 2 * HOUR), true); // no end: 2 h (EVENT_MS)
  assert.equal(duringEvent(event, event.startsAt + 2 * HOUR + 1), false);
  assert.equal(duringEvent({ ...event, endsAt: event.startsAt + 2 * HOUR }, event.startsAt + 3 * HOUR), false);
  assert.equal(wasNear(event, site, there, event.startsAt + HOUR), true);
  assert.equal(wasNear(event, site, away, event.startsAt + HOUR), false);
  assert.equal(wasNear(event, { ...site, radiusM: 1000 }, away, event.startsAt + HOUR), true); // a big site reaches further
  assert.equal(wasNear(event, site, there, event.startsAt - 2 * HOUR), false);
});

test('away: clearly elsewhere in the first half of the event', () => {
  const event = { startsAt: at('2026-11-27T19:00:00Z'), endsAt: at('2026-11-27T23:00:00Z') };
  const site = { lat: 50.8323, lng: 12.9253 };
  const far = { lat: 50.8523, lng: 12.9253 }; // ~2.2 km
  const close = { lat: 50.8423, lng: 12.9253 }; // ~1.1 km: maybe on the way
  assert.equal(wasAway(event, site, far, event.startsAt + HOUR), true);
  assert.equal(wasAway(event, site, close, event.startsAt + HOUR), false);
  assert.equal(wasAway(event, site, far, event.startsAt - 1), false); // may still be going
  assert.equal(wasAway(event, site, far, event.startsAt + 2 * HOUR), true); // halfway
  assert.equal(wasAway(event, site, far, event.startsAt + 2 * HOUR + 1), false); // may have left
  assert.equal(wasAway({ startsAt: event.startsAt }, site, far, event.startsAt + HOUR), true); // no end: 2 h, so 1 h
  assert.equal(wasAway({ startsAt: event.startsAt }, site, far, event.startsAt + HOUR + 1), false);
  assert.equal(wasAway(event, { ...site, radiusM: 1000 }, far, event.startsAt + HOUR), false); // a big site's edge is closer
});

test('Dein Revier: only nights someone was at, newest place first, the last event per place', () => {
  // Answered counts unless it is "War nicht da"; unanswered only on a sure sign.
  assert.equal(wasThere({ hint: 'saved', rating: 'okay' }), true);
  assert.equal(wasThere({ hint: 'redeem', rating: 'absent' }), false);
  assert.equal(wasThere({ hint: 'near' }), true);
  assert.equal(wasThere({ hint: 'plan' }), false);
  const r = revierOf([
    { placeId: 'a', eventId: 'quiz', day: '2026-11-15', hint: 'plan', rating: 'super' },
    { placeId: 'a', day: '2026-12-06', hint: 'redeem' },
    { placeId: 'a', eventId: 'later', day: '2026-12-01', hint: 'round', rating: 'okay' },
    { placeId: 'b', eventId: 'x', day: '2026-12-06', hint: 'near', rating: 'no' },
    { placeId: 'c', eventId: 'y', day: '2026-12-08', hint: 'saved' }, // only interest: not there
    { placeId: 'd', eventId: 'z', day: '2026-12-09', hint: 'near', rating: 'absent' },
    { eventId: 'gone', day: '2026-12-09', hint: 'near' }, // no place: nothing to list
  ]);
  assert.deepEqual(r.places.map((p) => p.placeId), ['a', 'b']);
  assert.deepEqual({ ...r.places[0], lastEvent: r.places[0].lastEvent?.eventId }, { placeId: 'a', lastDay: '2026-12-06', lastEvent: 'later', loved: true, nights: 3 });
  assert.equal(r.places[1].loved, false);
  assert.equal(r.nights, 3); // 15 Nov, 1 Dec, 6 Dec
  assert.equal(r.deals, 1);
  assert.deepEqual(revierOf([]), { places: [], nights: 0, deals: 0 });
});
