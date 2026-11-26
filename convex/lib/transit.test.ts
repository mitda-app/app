/// <reference types="node" />
// Run: node --test convex/lib/transit.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { inArea, nightEnd, pickHome, planUrl, type Itinerary } from './transit.ts';

const TZ = 'Europe/Berlin';
const at = (s: string) => Date.parse(s); // ISO with offset
const AFTER = at('2026-11-27T22:00:00+01:00'); // Friday, event ends 22:00

// A ride from Zentralhaltestelle with a walk first; times are local (+01:00).
function ride(dep: string, arr: string, lines: string[], o: { walk?: number; live?: boolean } = {}): Itinerary {
  const d = at(`2026-11-${dep}+01:00`);
  const a = at(`2026-11-${arr}+01:00`);
  const walk = (o.walk ?? 5) * 60;
  return {
    startTime: new Date(d - walk * 1000).toISOString(),
    endTime: new Date(a).toISOString(),
    duration: (a - d) / 1000 + walk,
    transfers: lines.length - 1,
    legs: [
      { mode: 'WALK', startTime: '', endTime: '', duration: walk, from: { name: 'Start' } },
      ...lines.map((l) => ({
        mode: 'REGIONAL_RAIL', routeShortName: l, startTime: new Date(d).toISOString(), endTime: '', duration: 0,
        from: { name: 'Chemnitz, Zentralhaltestelle' }, realTime: o.live,
      })),
    ],
  };
}

test('nightEnd is the next 03:00 local, also when already past midnight', () => {
  assert.equal(nightEnd(AFTER, TZ), at('2026-11-28T03:00:00+01:00'));
  assert.equal(nightEnd(at('2026-11-28T01:30:00+01:00'), TZ), at('2026-11-28T03:00:00+01:00'));
  assert.equal(nightEnd(at('2026-11-28T03:00:00+01:00'), TZ), at('2026-11-29T03:00:00+01:00'));
});

test('last connection is the latest one before the night ends (measured Zwickau case)', () => {
  const r = pickHome(
    [ride('27T22:21:00', '27T23:18:00', ['RB30']), ride('27T23:21:00', '28T00:18:00', ['RB30'], { walk: 12 }), ride('28T04:00:00', '28T04:57:00', ['RB30'])],
    AFTER, TZ,
  );
  assert.equal(r.kind, 'last');
  if (r.kind !== 'last') return;
  assert.equal(r.last.departs, at('2026-11-27T23:21:00+01:00'));
  assert.equal(r.last.walkMin, 12);
  assert.equal(r.last.stop, 'Chemnitz, Zentralhaltestelle');
  assert.deepEqual(r.last.lines, ['RB30']);
  assert.equal(r.last.live, false);
});

test('nothing left tonight gives the first morning connection', () => {
  const late = at('2026-11-28T00:30:00+01:00');
  const r = pickHome([ride('27T23:21:00', '28T00:18:00', ['RB30']), ride('28T04:00:00', '28T04:57:00', ['RB30'])], late, TZ);
  assert.equal(r.kind, 'gone');
  if (r.kind === 'gone') assert.equal(r.first.departs, at('2026-11-28T04:00:00+01:00'));
});

test('too long trips, departures before the event ends and empty answers', () => {
  const tooLong = ride('27T23:00:00', '28T02:00:00', ['RE3', 'RB80']);
  const tooEarly = ride('27T21:30:00', '27T22:30:00', ['C14']);
  assert.deepEqual(pickHome([tooLong, tooEarly], AFTER, TZ), { kind: 'unknown' });
  assert.deepEqual(pickHome([], AFTER, TZ), { kind: 'unknown' });
});

test('walking distance wins; live data and changes are reported', () => {
  const walk: Itinerary = { startTime: '', endTime: '', duration: 20 * 60, transfers: 0, legs: [{ mode: 'WALK', startTime: '', endTime: '', duration: 1200, from: { name: 'Start' } }] };
  assert.deepEqual(pickHome([walk, ride('27T23:00:00', '27T23:10:00', ['4'])], AFTER, TZ), { kind: 'walk', walkMin: 20 });
  const r = pickHome([ride('27T22:15:00', '27T23:48:00', ['C11', 'RB80'], { live: true })], AFTER, TZ);
  assert.ok(r.kind === 'last' && r.last.live && r.last.changes === 1);
});

test('planUrl searches until the morning and inArea rejects nonsense', () => {
  const u = new URL(planUrl('http://motis:8080/', { lat: 50.83, lng: 12.92 }, { lat: 50.72, lng: 12.49 }, AFTER, TZ));
  assert.equal(u.pathname, '/api/v5/plan');
  assert.equal(u.searchParams.get('fromPlace'), '50.83,12.92');
  assert.equal(u.searchParams.get('maxPostTransitTime'), '1800');
  assert.equal(u.searchParams.get('searchWindow'), String((at('2026-11-28T07:00:00+01:00') - AFTER) / 1000));
  assert.ok(inArea({ lat: 50.83, lng: 12.92 }));
  assert.ok(!inArea({ lat: 48.14, lng: 11.58 }));
  assert.ok(!inArea({ lat: NaN, lng: 12 }));
});
