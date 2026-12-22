/// <reference types="node" />
// Run: node --test convex/lib/audience.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { audienceInput, readLines, topFive, weightsOf, WHO, type Asked, type EventRow, type PlaceRow, type Scene } from './audience.ts';
import { CITY_TZ, fromWallClock } from './time.ts';

const at = (h: number, min = 0) => fromWallClock(2026, 12, 18, h, CITY_TZ, min);
const spot = (_id: string, lat = 50.83, lng = 12.92) => ({ _id, name: `Haus ${_id}`, lat, lng });
const event = (_id: string, h: number, categories: string[], over: Partial<EventRow> = {}): EventRow => ({
  ...{ _id, title: `Event ${_id}`, startsAt: at(h), endsAt: at(h + 2), priceMin: null, isFree: false, tier: 'normal', categories, deal: null, place: spot(`p-${_id}`) },
  ...over,
});
const place = (_id: string, from: number, to: number): PlaceRow => ({ ...spot(_id), tier: 'normal', categories: ['bar'], priceLevel: 2, deal: null, hours: { week: Array.from({ length: 7 }, () => [{ from: from * 60, to: to * 60 }]) } });
const scene: Scene = {
  at: at(15),
  events: [event('quiz', 19, ['quiz']), event('club', 23, ['party'], { endsAt: at(28), ageMin: 18 }), event('play', 20, ['theater']), event('far', 20, ['party'], { place: spot('p-far', 51.05, 13.7) })],
  places: [place('bar', 18, 3), place('lunch', 11, 14), place('cafe', 9, 17)],
  learned: null,
};
const ids = (who: (typeof WHO)[number], s = scene, weights = {}) => topFive(s, who, weights).map((r) => r.id);

test('each sees tonight as the feed would show it to them', () => {
  assert.equal(ids('Greta')[0], 'play'); // what she picked
  assert.ok(!ids('Jonas').includes('club')); // 17: it is greyed out for him, nothing he sees first
  assert.ok(!ids('Deniz').includes('quiz') && !ids('Deniz').includes('play')); // over, or as good as, at 22:00
  for (const who of WHO) {
    assert.ok(!ids(who).includes('lunch')); // closed since 14:00
    assert.ok(!ids(who).includes('cafe')); // open now, closed before the evening
    assert.equal(new Set(ids(who)).size, ids(who).length);
    assert.ok(ids(who).length <= 5);
  }
});

test('a bar whose event is up there is not there twice', () => {
  const s = { ...scene, events: [event('gig', 20, ['music'], { place: spot('bar') })] };
  assert.deepEqual(ids('Tim', s), ['gig']);
});

test('before and after: one signal moves, and what the fit learned is held against the first guesses', () => {
  assert.deepEqual(weightsOf(null, { what: 'near', more: true }), { before: {}, after: { near: 2 } });
  const learned = { weights: { near: 1.4 }, hours: {}, rare: [] };
  assert.deepEqual(weightsOf(learned, { what: 'deal', more: false }), { before: { near: 1.4 }, after: { near: 1.4, deal: 0.5 } });
  assert.deepEqual(weightsOf(learned, { what: 'learned', more: true }), { before: {}, after: { near: 1.4 } });
});

test('a line stands only over rows it was given', () => {
  const rows = topFive(scene, 'Lena', {});
  const asked: Asked[] = [{ who: 'Lena', after: false, rows }, { who: 'Lena', after: true, rows }];
  const say = (over: object = {}) => ({ who: 'Lena', after: false, fits: false, line: 'Zwei sind zu weit draußen.', rows: [0], part: 'line', verdict: '', ...over });
  const read = (...lists: object[]) => readLines({ lists }, asked);
  assert.deepEqual(read(say())[0], { who: 'Lena', after: false, ids: rows.map((r) => r.id), fits: false, line: 'Zwei sind zu weit draußen.', marks: [rows[0].id], part: 'line' });
  assert.equal(read(say())[1], null); // the second list was not answered
  assert.equal(read(say({ rows: [9] }))[0], null);
  assert.equal(read(say({ line: 'Kostet 77 €.' }))[0], null); // no row says 77
  assert.equal(read(say(), say({ after: true, verdict: 'better' }))[1]!.verdict, 'same'); // the lists are the same
  assert.match(audienceInput(scene.at, asked), /who=Lena after=true/);
});
