/// <reference types="node" />
// Run: node --test src/utils/kept-night.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fixedOf, parseDeal, parsePlans, parseWays, running, wayTonight, withWay, type KeptWay } from './kept-night.ts';

const HOUR = 3600_000;
const now = Date.UTC(2026, 11, 27, 21, 14); // 22:14 in the city
const A = { lat: 50.8, lng: 12.9 };
const B = { lat: 50.9, lng: 12.8 };
const ride = (departs: number, stop = 'Zentralhaltestelle') => ({ departs, arrives: departs + HOUR, stop, walkMin: 4, changes: 0, lines: ['C13'], live: false });

test('fixedOf keeps what stands, soonest first, without pending, cancelled or past things', () => {
  const option = (over: object = {}) => ({ _id: 'e1', kind: 'event', title: 'Konzert', startsAt: now + 2 * HOUR, cancelled: false, voters: ['Lena'], votes: 1, categories: [], ...over });
  const plan = (token: string, over: object = {}) => ({ token, status: 'locked', winnerId: 'e1', options: [option(over)], evening: null });
  const round = (id: string, over: object = {}) => ({ _id: id, eventId: 'e2', title: 'Quiz', startsAt: now + HOUR, cancelled: false, my: 'accepted', names: [], people: 3, categories: [], ...over });
  const got = fixedOf([plan('p1'), plan('p2', { cancelled: true }), plan('p3', { startsAt: now - 7 * HOUR }), { ...plan('p4'), status: 'open', winnerId: null }] as never, [round('r1'), round('r2', { my: 'pending' })] as never, now);
  assert.deepEqual(got.map((x) => x.key), ['r1', 'p1']);
  assert.equal(got[0]._id, 'e2'); // a round goes to its event
});

test('a deal is kept only while its deadline is ahead', () => {
  assert.equal(running({ state: 'claimed', claimedUntil: now + 1, showUntil: 0 }, now), true);
  assert.equal(running({ state: 'claimed', claimedUntil: now, showUntil: 0 }, now), false);
  assert.equal(running({ state: 'live', claimedUntil: null, showUntil: now + 1 }, now), true);
  assert.equal(running({ state: 'done', claimedUntil: null, showUntil: now + 1 }, now), false);
});

test('ways: one per spot and night, a failed answer keeps the old one, "nothing runs" drops it', () => {
  let ways: readonly KeptWay[] = withWay([], A, now, { kind: 'last', last: ride(now + 2 * HOUR) }, now);
  ways = withWay(ways, A, now + 24 * HOUR, { kind: 'last', last: ride(now + 26 * HOUR) }, now); // tomorrow, same place
  ways = withWay(ways, B, now, { kind: 'next', next: ride(now + HOUR), last: ride(now + 3 * HOUR, 'Bahnhof') }, now);
  assert.equal(ways.length, 3);
  assert.equal(wayTonight(ways, '50.8,12.9', now)?.departs, now + 2 * HOUR);
  assert.equal(wayTonight(ways, undefined, now)?.stop, 'Bahnhof'); // the newest, and the night's last ride
  assert.equal(wayTonight(ways, '50.8,12.9', now + 4 * HOUR), undefined); // gone, and tomorrow's is not tonight's
  assert.equal(withWay(ways, A, now, { kind: 'unknown' }, now), ways);
  assert.equal(withWay(ways, A, now, { kind: 'gone', first: ride(now + 7 * HOUR) }, now).length, 2);
});

test('odd storage is nothing kept, and so is an answer from the future (the clock was turned back)', () => {
  const r = { _id: 'x', perk: 'Shot', state: 'live', groupSize: 4, time: now, showUntil: now + 1, rules: [] };
  assert.ok(parseDeal({ at: now, r }, now));
  assert.equal(parseDeal({ at: now + 1, r }, now), null);
  assert.equal(parseDeal({ at: now, r: { ...r, rules: undefined } }, now), null);
  for (const odd of [null, 3, 'x', [], {}, { at: now }, { at: now, items: [null, { key: 'a' }] }]) {
    assert.equal(parsePlans(odd, now), null);
    assert.equal(parseDeal(odd, now), null);
    assert.deepEqual(parseWays(odd, now), []);
  }
  assert.equal(parsePlans({ at: now, items: [{ key: 'a', _id: 'b', title: 'c', startsAt: now, people: 1, names: [], categories: [] }] }, now)?.items.length, 1);
});
