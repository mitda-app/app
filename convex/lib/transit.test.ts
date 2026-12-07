/// <reference types="node" />
// Run: node --test convex/lib/transit.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clockAt, geocodeUrl, leaveAt, inArea, legUrl, nextDoor, nightEnd, pickHome, pickLeg, pickWay, planUrl, publishedUntil, toHome, toSpots, unpublished, wayWindow, type Itinerary } from './transit.ts';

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

test('nightEnd: 03:00 after the night `after` belongs to (noon to noon)', () => {
  assert.equal(nightEnd(AFTER, TZ), at('2026-11-28T03:00:00+01:00'));
  assert.equal(nightEnd(at('2026-11-28T01:30:00+01:00'), TZ), at('2026-11-28T03:00:00+01:00'));
  assert.equal(nightEnd(at('2026-11-28T04:00:00+01:00'), TZ), at('2026-11-28T03:00:00+01:00')); // night already over
  assert.equal(nightEnd(at('2026-11-28T12:00:00+01:00'), TZ), at('2026-11-29T03:00:00+01:00'));
});

test('an event ending after 03:00 gets the first morning connection, not the next evening', () => {
  const end = at('2026-11-28T04:00:00+01:00');
  const r = pickHome([ride('28T04:30:00', '28T05:27:00', ['RB30']), ride('28T23:21:00', '29T00:18:00', ['RB30'])], end, TZ);
  assert.equal(r.kind, 'gone');
  if (r.kind === 'gone') assert.equal(r.first.departs, at('2026-11-28T04:30:00+01:00'));
  const u = new URL(planUrl('http://m', { lat: 50.83, lng: 12.92 }, { lat: 50.72, lng: 12.49 }, end, TZ));
  assert.equal(u.searchParams.get('searchWindow'), String(4 * 3600));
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

// "Wann willst du los?": the trains of the measured Friday night, seen at 20:00.
const NIGHT = [ride('27T21:52:00', '27T22:20:00', ['4']), ride('27T22:41:00', '27T23:10:00', ['4']), ride('27T23:41:00', '28T00:10:00', ['4']), ride('28T02:45:00', '28T03:10:00', ['N14']), ride('28T05:12:00', '28T05:40:00', ['4'])];
const SEEN = at('2026-11-27T20:00:00+01:00');
const way = (moment: string, rides = NIGHT, now = SEEN) => pickWay(rides, wayWindow(at(moment), now, TZ));

const hours = (w: { since: number; until: number }) => (w.until - w.since) / 3_600_000;

test('wayWindow: from four hours before the moment (or now) to 03:00, searched into the morning', () => {
  const w = wayWindow(at('2026-11-27T23:30:00+01:00'), SEEN, TZ);
  assert.deepEqual(w, { at: at('2026-11-27T23:30:00+01:00'), since: SEEN, end: at('2026-11-28T03:00:00+01:00'), until: at('2026-11-28T07:00:00+01:00') });
  // Seen at 15:00 for an event ending 23:00: the search starts at 19:00, not at 14:55 (12 h, not 16).
  const early = wayWindow(at('2026-11-27T23:00:00+01:00'), at('2026-11-27T15:00:00+01:00'), TZ);
  assert.equal(early.since, at('2026-11-27T19:00:00+01:00'));
  assert.equal(hours(early), 12);
  // Days ahead: the same window on that night. After midnight it is still that night.
  assert.equal(wayWindow(at('2026-12-01T23:30:00+01:00'), SEEN, TZ).since, at('2026-12-01T19:30:00+01:00'));
  assert.equal(wayWindow(at('2026-11-28T01:30:00+01:00'), SEEN, TZ).end, at('2026-11-28T03:00:00+01:00'));
  // A moment in the past is now.
  assert.equal(wayWindow(SEEN - 3_600_000, SEEN, TZ).at, SEEN);
  assert.equal(wayWindow(SEEN - 60_000, SEEN, TZ).since, SEEN);
});

test('wayWindow: a moment from 03:00 to noon is morning, four hours from it and nothing "tonight"', () => {
  // 06:30 picked at 22:00 the night before, a club night ending 06:00 or 05:00, a brunch until 11:00, "Jetzt" at 04:00.
  for (const [moment, now] of [['2026-11-28T06:30:00+01:00', '2026-11-27T22:00:00+01:00'], ['2026-11-28T06:00:00+01:00', '2026-11-27T20:00:00+01:00'], ['2026-11-28T05:00:00+01:00', '2026-11-27T20:00:00+01:00'], ['2026-11-28T11:00:00+01:00', '2026-11-27T20:00:00+01:00'], ['2026-11-28T04:00:00+01:00', '2026-11-28T04:00:00+01:00'], ['2026-11-28T03:00:00+01:00', '2026-11-27T20:00:00+01:00']]) {
    const w = wayWindow(at(moment), at(now), TZ);
    assert.deepEqual([w.since, w.end, hours(w)], [at(moment), at(moment), 4], moment);
  }
  // 02:59 is still the night, noon the next one.
  assert.equal(wayWindow(at('2026-11-28T02:59:00+01:00'), SEEN, TZ).end, at('2026-11-28T03:00:00+01:00'));
  assert.equal(wayWindow(at('2026-11-28T12:00:00+01:00'), SEEN, TZ).end, at('2026-11-29T03:00:00+01:00'));
});

test('pickWay: the first ride at or after the moment, the last one of the night as the deadline', () => {
  const end = way('2026-11-27T23:30:00+01:00');
  assert.ok(end.kind === 'next' && end.next.departs === at('2026-11-27T23:41:00+01:00') && end.last?.departs === at('2026-11-28T02:45:00+01:00'));
  const now = way('2026-11-27T20:00:00+01:00');
  assert.ok(now.kind === 'next' && now.next.departs === at('2026-11-27T21:52:00+01:00'));
  // The reminder may call a ride "the last" only when it is.
  assert.deepEqual(toHome(end), { kind: 'last', last: end.next, more: true });
  const last = way('2026-11-28T02:00:00+01:00');
  assert.ok(last.kind === 'next' && last.next === last.last);
  assert.deepEqual(toHome(last), { kind: 'last', last: last.next });
});

test('pickWay: nothing after the moment gives the last one before it and the first in the morning', () => {
  // The concert goes until 23:30, the last tram leaves 22:41.
  const r = way('2026-11-27T23:30:00+01:00', [NIGHT[0], NIGHT[1], NIGHT[4]]);
  assert.ok(r.kind === 'before' && r.last.departs === at('2026-11-27T22:41:00+01:00') && r.first?.departs === at('2026-11-28T05:12:00+01:00'));
  assert.deepEqual(toHome(r), { kind: 'last', last: r.last });
  // Morning moments (a club night until 05:00, a picked 06:30): the next ride, and never the next night's last one as a deadline.
  const club = way('2026-11-28T05:00:00+01:00');
  assert.ok(club.kind === 'next' && club.next.departs === at('2026-11-28T05:12:00+01:00') && club.last === null);
  const nextNight = ride('28T23:41:00', '29T00:10:00', ['4']);
  const picked = way('2026-11-28T06:30:00+01:00', [...NIGHT, ride('28T06:42:00', '28T07:10:00', ['4']), nextNight], at('2026-11-27T22:00:00+01:00'));
  assert.ok(picked.kind === 'next' && picked.next.departs === at('2026-11-28T06:42:00+01:00') && picked.last === null);
  assert.deepEqual(way('2026-11-28T05:20:00+01:00'), { kind: 'none' });
  // Seen at 01:00 with the last one gone: only the morning is left.
  const gone = way('2026-11-28T01:00:00+01:00', [NIGHT[2], NIGHT[4]], at('2026-11-28T01:00:00+01:00'));
  assert.ok(gone.kind === 'gone' && gone.first.departs === at('2026-11-28T05:12:00+01:00'));
  // At 04:00 the night is over: the 05:12 is simply the next one, with no deadline.
  const morning = way('2026-11-28T04:00:00+01:00', NIGHT, at('2026-11-28T04:00:00+01:00'));
  assert.ok(morning.kind === 'next' && morning.next.departs === at('2026-11-28T05:12:00+01:00') && morning.last === null);
  assert.deepEqual(way('2026-11-27T23:30:00+01:00', []), { kind: 'none' });
  assert.deepEqual(toHome({ kind: 'none' }), { kind: 'unknown' });
  assert.deepEqual(toHome({ kind: 'down' }), { kind: 'unknown' });
});

// The moment is when the person leaves the venue: the walk to the stop starts then (seen on a place page, 2026-12-07:
// "Uhrzeit" 23:05 answered "22:57 Spätestens los" for a 23:22 ride 25 minutes away).
test('pickWay: leaving for the ride is never before the moment, whatever the walk to its stop', () => {
  const far = ride('27T23:22:00', '27T23:50:00', ['RB30'], { walk: 25 }); // leave 22:57
  const near = ride('27T23:27:00', '27T23:55:00', ['4'], { walk: 8 }); // leave 23:19
  const farLater = ride('27T23:52:00', '28T00:20:00', ['RB30'], { walk: 25 }); // leave 23:27
  const all = [ride('27T22:10:00', '27T22:40:00', ['4'], { walk: 8 }), far, near, farLater, NIGHT[3]];
  const leaves = (moment: string, now = SEEN) => {
    const r = way(moment, all, now);
    assert.ok(r.kind === 'next' && leaveAt(r.next) >= at(moment), moment);
    return r.kind === 'next' ? r.next.departs : 0;
  };
  // A picked time: 23:05 skips the 23:22 (leave 22:57) and takes the 23:27 from the near stop.
  assert.equal(leaves('2026-11-27T23:05:00+01:00'), at('2026-11-27T23:27:00+01:00'));
  // Exactly its leave time still fits; a minute later does not.
  assert.equal(leaves('2026-11-27T22:57:00+01:00'), at('2026-11-27T23:22:00+01:00'));
  assert.equal(leaves('2026-11-27T22:58:00+01:00'), at('2026-11-27T23:27:00+01:00'));
  // "Zum Ende": the event ends 23:20, the 23:27 would mean leaving at 23:19.
  assert.equal(leaves('2026-11-27T23:20:00+01:00'), at('2026-11-27T23:52:00+01:00'));
  // "Jetzt" at 23:00: leaving cannot be in the past, so not the 23:22 (leave 22:57), also with a phone's clock behind.
  const now = at('2026-11-27T23:00:00+01:00');
  assert.equal(leaves('2026-11-27T23:00:00+01:00', now), at('2026-11-27T23:27:00+01:00'));
  const behind = way('2026-11-27T22:56:00+01:00', all, now);
  assert.ok(behind.kind === 'next' && behind.next.departs === at('2026-11-27T23:27:00+01:00') && leaveAt(behind.next) >= now);
  // The last one before the moment must still be reachable from now: at 23:00, only the far 23:22 before a 23:10 end is no answer.
  const before = way('2026-11-27T23:10:00+01:00', [far, NIGHT[4]], now);
  assert.ok(before.kind === 'gone' && before.first.departs === at('2026-11-28T05:12:00+01:00'));
});

test('clockAt: a picked time of day is the first one from the anchor on', () => {
  assert.equal(clockAt(SEEN, 23, 30, TZ), at('2026-11-27T23:30:00+01:00'));
  assert.equal(clockAt(SEEN, 0, 30, TZ), at('2026-11-28T00:30:00+01:00'));
  assert.equal(clockAt(SEEN, 20, 0, TZ), SEEN);
});

test('walking distance wins; live data and changes are reported', () => {
  const walk: Itinerary = { startTime: '', endTime: '', duration: 20 * 60, transfers: 0, legs: [{ mode: 'WALK', startTime: '', endTime: '', duration: 1200, from: { name: 'Start' } }] };
  assert.deepEqual(pickHome([walk, ride('27T23:00:00', '27T23:10:00', ['4'])], AFTER, TZ), { kind: 'walk', walkMin: 20 });
  const r = pickHome([ride('27T22:15:00', '27T23:48:00', ['C11', 'RB80'], { live: true })], AFTER, TZ);
  assert.ok(r.kind === 'last' && r.last.live && r.last.changes === 1);
  assert.deepEqual(pickWay([walk], wayWindow(AFTER, SEEN, TZ)), { kind: 'walk', walkMin: 20 });
});

test('next door is a walk without asking the planner', () => {
  const home = { lat: 50.8325, lng: 12.9235 };
  assert.deepEqual(nextDoor(home, home), { kind: 'walk', walkMin: 1 });
  assert.equal(nextDoor({ lat: 50.8327, lng: 12.9236 }, home)?.kind, 'walk'); // a few houses down the street
  assert.equal(nextDoor({ lat: 50.85, lng: 12.92 }, home), null); // 2 km: ask the planner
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

test('geocodeUrl: the text, and a lean toward a spot only when given', () => {
  assert.equal(geocodeUrl('eul'), '/api/v1/geocode?text=eul&language=de');
  assert.equal(geocodeUrl('eul', { lat: 50.83, lng: 12.92 }), '/api/v1/geocode?text=eul&language=de&place=50.83%2C12.92');
});

test('toSpots: kinds, town names, no repeats, nothing outside the area, addresses first', () => {
  const area = (name: string) => [{ name: 'Sachsen' }, { name, default: true }];
  const spots = toSpots([
    { type: 'ADDRESS', name: 'Reichenhainer Straße 70', lat: 50.81, lon: 12.93, areas: area('Chemnitz') },
    { type: 'STOP', name: 'Zwickau, Zentrum', lat: 50.71, lon: 12.49, areas: area('Zwickau') },
    { type: 'ADDRESS', name: 'Bahnhofstraße', lat: 50.81, lon: 12.53, areas: area('Glauchau') },
    { type: 'ADDRESS', name: 'Bahnhofstraße', lat: 50.82, lon: 12.54, areas: area('Glauchau') },
    { type: 'PLACE', name: 'München', lat: 48.14, lon: 11.58, areas: area('München') },
  ]);
  assert.deepEqual(spots.map((s) => [s.kind, s.name, s.area]), [
    ['address', 'Reichenhainer Straße 70', 'Chemnitz'],
    ['address', 'Bahnhofstraße', 'Glauchau'],
    ['stop', 'Zwickau, Zentrum', ''],
  ]);
});

test('publishedUntil: end of the latest lastDay; unreadable metrics give null', () => {
  const until = publishedUntil([{ idx: 0, firstDay: '2026-11-24', lastDay: '2026-12-22' }, { lastDay: '2026-12-12' }], TZ);
  assert.equal(until, at('2026-12-23T00:00:00+01:00'));
  assert.equal(publishedUntil({ error: 'x' }, TZ), null);
  assert.equal(publishedUntil([{ lastDay: 'soon' }], TZ), null);
  assert.equal(publishedUntil([], TZ), null);
});

test('unpublished: nights starting after the last published day, not its late trips', () => {
  const until = at('2026-12-23T00:00:00+01:00'); // last day 22.12.
  assert.ok(!unpublished(at('2026-12-22T23:00:00+01:00'), until, TZ));
  assert.ok(!unpublished(at('2026-12-23T01:30:00+01:00'), until, TZ)); // still the night of the 22nd
  assert.ok(unpublished(at('2026-12-23T22:00:00+01:00'), until, TZ));
  assert.ok(unpublished(at('2027-03-01T20:00:00+01:00'), until, TZ));
});

test('legUrl: arriving by, street-only for walk and car, transit with walking ends', () => {
  const p = { lat: 50.83, lng: 12.92 };
  const walk = new URL(legUrl('http://m/', p, p, AFTER, 'walk'));
  assert.equal(walk.pathname, '/api/v5/plan');
  assert.equal(walk.searchParams.get('arriveBy'), 'true');
  assert.equal(walk.searchParams.get('time'), new Date(AFTER).toISOString());
  assert.equal(walk.searchParams.get('transitModes'), '');
  assert.equal(walk.searchParams.get('directModes'), 'WALK');
  assert.equal(new URL(legUrl('http://m', p, p, AFTER, 'car')).searchParams.get('directModes'), 'CAR');
  const transit = new URL(legUrl('http://m', p, p, AFTER, 'transit'));
  assert.equal(transit.searchParams.get('transitModes'), null); // MOTIS default: all transit
  assert.equal(transit.searchParams.get('directModes'), 'WALK');
});

test('pickLeg: direct walk and car leave early enough, nothing direct is "none"', () => {
  assert.deepEqual(pickLeg({ direct: [{ duration: 610 }], itineraries: [] }, AFTER, 'walk'), {
    kind: 'ok', mode: 'walk', minutes: 11, leaves: AFTER - 11 * 60_000, departs: AFTER - 11 * 60_000, arrives: AFTER, lines: [], stop: null, walkMin: 11, live: false,
  });
  const car = pickLeg({ direct: [{ duration: 300 }] }, AFTER, 'car');
  assert.ok(car.kind === 'ok' && car.mode === 'car' && car.walkMin === 0 && car.minutes === 5);
  assert.deepEqual(pickLeg({ direct: [] }, AFTER, 'car'), { kind: 'none' });
});

test('pickLeg transit: latest arrival by the time, else the walk, else none', () => {
  const early = ride('27T21:20:00', '27T21:35:00', ['4']);
  const late = ride('27T21:40:00', '27T21:55:00', ['C13'], { walk: 3, live: true });
  const tooLate = ride('27T21:50:00', '27T22:05:00', ['5']);
  const r = pickLeg({ direct: [{ duration: 1500 }], itineraries: [early, tooLate, late] }, AFTER, 'transit');
  assert.deepEqual(r, {
    kind: 'ok', mode: 'transit', minutes: 18, leaves: at('2026-11-27T21:37:00+01:00'), departs: at('2026-11-27T21:40:00+01:00'), arrives: at('2026-11-27T21:55:00+01:00'),
    lines: ['C13'], stop: 'Chemnitz, Zentralhaltestelle', walkMin: 3, live: true,
  });
  const w = pickLeg({ direct: [{ duration: 240 }], itineraries: [] }, AFTER, 'transit');
  assert.ok(w.kind === 'ok' && w.mode === 'walk' && w.minutes === 4);
  assert.deepEqual(pickLeg({ itineraries: [tooLate] }, AFTER, 'transit'), { kind: 'none' });
});

test('legUrl with leaveAfter: transit departs from then on, walk and car keep arriving by', () => {
  const p = { lat: 50.83, lng: 12.92 };
  const t = new URL(legUrl('http://m', p, p, AFTER, 'transit', AFTER - 40 * 60_000));
  assert.equal(t.searchParams.get('arriveBy'), 'false');
  assert.equal(t.searchParams.get('time'), new Date(AFTER - 40 * 60_000).toISOString());
  assert.equal(t.searchParams.get('searchWindow'), String(40 * 60 + 1800));
  assert.equal(new URL(legUrl('http://m', p, p, AFTER, 'walk', AFTER - 40 * 60_000)).searchParams.get('arriveBy'), 'true');
});

test('pickLeg with leaveAfter: never before it, latest on-time ride, else the first late one; walks get late too', () => {
  const early = ride('27T21:20:00', '27T21:35:00', ['4']);
  const late = ride('27T21:40:00', '27T21:55:00', ['C13']);
  const tooLate = ride('27T21:50:00', '27T22:05:00', ['5']);
  const after = at('2026-11-27T21:30:00+01:00');
  const r = pickLeg({ itineraries: [early, late, tooLate] }, AFTER, 'transit', after);
  assert.ok(r.kind === 'ok' && r.lines[0] === 'C13');
  const missed = pickLeg({ itineraries: [early, tooLate] }, AFTER, 'transit', after);
  assert.ok(missed.kind === 'ok' && missed.lines[0] === '5' && missed.arrives > AFTER);
  // 20 min walk, but the stop before ends 10 min before: leaves then, 10 min late; distance passed on.
  const w = pickLeg({ direct: [{ duration: 1200, legs: [{ distance: 1503.4 }] }] }, AFTER, 'walk', AFTER - 10 * 60_000);
  assert.ok(w.kind === 'ok' && w.leaves === AFTER - 10 * 60_000 && w.arrives === AFTER + 10 * 60_000 && w.meters === 1503);
});
