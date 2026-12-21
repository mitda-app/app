/// <reference types="node" />
// Run: node --test convex/lib/surprise.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildEvening, dealCounts, eventPriceLevel, legBetween, placeAgeMin, placeStopType, type Candidate, type Evening, type Options } from './surprise.ts';

const MIN = 60_000;
const NOW = Date.UTC(2026, 10, 27, 17); // 18:00 Berlin
const MIDNIGHT = Date.UTC(2026, 10, 26, 23); // 00:00 Berlin
const at = (h: number, m = 0) => MIDNIGHT + (h * 60 + m) * MIN;
const opts: Options = { now: NOW, windowEnd: NOW + 8 * 60 * MIN, budget: 2, seed: 1, weather: () => 1, midnight: MIDNIGHT };
// ~105 m apart per step east, all walkable.
const place = (id: string, cat: string, i: number, r: Partial<Candidate> = {}): Candidate => ({
  id, kind: 'place', type: placeStopType([cat])!, lat: 50.83, lng: 12.92 + i * 0.0015, start: null, end: null,
  setting: 'indoor', categories: [cat], price: 1, dealAt: () => false, ...r,
});
const event = (id: string, startMin: number, i: number, r: Partial<Candidate> = {}): Candidate => ({
  id, kind: 'event', type: 'event', lat: 50.83, lng: 12.92 + i * 0.0015, start: NOW + startMin * MIN, end: null,
  setting: 'indoor', categories: ['music'], price: 1, dealAt: () => false, ...r,
});
const build = (c: Candidate[], o: Partial<Options> = {}) => buildEvening(c, { ...opts, ...o }) as Evening;

test('builds one bar → event → bar evening around an event, in time order', () => {
  const top = build([place('b1', 'bar', 0), event('e1', 180, 1), place('b2', 'bar', 2)]);
  assert.ok(!Array.isArray(top));
  assert.deepEqual(top.relaxed, []);
  assert.deepEqual(top.stops.map((s) => s.kind), ['place', 'event', 'place']);
  for (let i = 1; i < top.stops.length; i++) assert.ok(top.stops[i].at > top.stops[i - 1].at);
  assert.equal(top.stops[0].leg, undefined);
  assert.ok(top.stops.slice(1).every((s) => s.leg));
});

test('a bar before an event leaves so the group is there ~15 min early', () => {
  const top = build([place('b1', 'bar', 0), event('e1', 180, 1)]);
  const [bar, ev] = top.stops;
  assert.equal(ev.at - bar.end! - ev.leg!.minutes * MIN, 15 * MIN);
  assert.ok(bar.end! - bar.at <= 150 * MIN);
});

test('place starts are on the quarter hour', () => {
  const cands = [0, 1, 2, 3].map((i) => place(`b${i}`, 'bar', i * 3));
  const top = build(cands, { tour: true, now: NOW + 7 * MIN });
  assert.equal(top.stops.length, 4);
  for (const s of top.stops) assert.equal(s.at % (15 * MIN), 0);
  // The leg fits the buffer: the stop before stays until the walk lands on the quarter.
  for (let i = 1; i < 4; i++) assert.equal(top.stops[i - 1].end! + top.stops[i].leg!.minutes * MIN, top.stops[i].at);
});

test('a club is never first at 20:00: a bar fills the gap to 22:30', () => {
  const top = build([place('c1', 'club', 0), place('b1', 'bar', 1)], { now: at(20) });
  assert.deepEqual(top.stops.map((s) => s.id), ['b1', 'c1']);
  assert.ok(top.stops[1].at >= at(22, 30));
});

test('a deal pulls the start to its first quarter and says why', () => {
  const b1 = place('b1', 'bar', 0, { dealAt: (t) => t >= at(20) && t < at(22) });
  const top = build([b1, event('e1', 240, 1)]); // event 22:00
  assert.equal(top.stops[0].at, at(20));
  assert.equal(top.stops[0].why, 'deal');
});

test('a deal that starts after arrival is no reason (the card would show none)', () => {
  const dealAt = (t: number) => t >= at(18, 45) && t < at(20); // half of 18:00–19:43, too late to move the start
  for (let seed = 1; seed <= 10; seed++) {
    const top = build([place('b1', 'bar', 0, { dealAt }), event('e1', 120, 1)], { seed }); // event 20:00
    for (const s of top.stops) if (s.why === 'deal') assert.ok(dealAt(s.at));
  }
});

test('single picks are in time order', () => {
  const top = build([place('b1', 'bar', 0), event('e1', 180, 143)]); // ~15 km apart: nothing combines, the event scores higher
  assert.equal(top.single, true);
  assert.deepEqual(top.stops.map((s) => s.id), ['b1', 'e1']);
});

test('after midnight (minutes > 1440) a bar open till 02:00 is still offered', () => {
  const b1 = place('b1', 'bar', 0, { open: (_f, to) => to <= at(26) });
  const top = build([b1], { now: at(24, 30), windowEnd: at(26) });
  assert.deepEqual(top.stops.map((s) => [s.id, s.at, s.end]), [['b1', at(24, 30), at(26)]]);
});

test('legs: walk up to 15 min, transit beyond, routed walks win', () => {
  const a = place('a', 'bar', 0);
  assert.deepEqual(legBetween(a, place('b', 'bar', 1)), { mode: 'walk', minutes: 2 });
  assert.deepEqual(legBetween(a, place('b', 'bar', 20)), { mode: 'transit', minutes: 20 }); // ~2.1 km
  assert.deepEqual(legBetween(a, place('b', 'bar', 20), () => 12), { mode: 'walk', minutes: 12 });
});

test('far stops relax the distance first (transit up to 45 min), never beyond', () => {
  const far = build([place('b1', 'bar', 0), place('c1', 'club', 90)]); // ~9.5 km: 40 min transit
  assert.deepEqual(far.relaxed, ['distance']);
  assert.deepEqual(far.stops[1].leg, { mode: 'transit', minutes: 40 });
  assert.equal(build([place('b1', 'bar', 0), place('c1', 'club', 143)]).single, true); // ~15 km
});

test('near stops say so', () => {
  const top = build([place('b1', 'bar', 0), place('c1', 'club', 1)]);
  assert.equal(top.stops[1].why, 'near');
});

test('same seed, same evening; deals win', () => {
  const cands = [place('b1', 'bar', 0), place('b2', 'bar', 1, { dealAt: () => true }), event('e1', 60, 2)];
  assert.deepEqual(build(cands), build(cands));
  assert.ok(build(cands).stops.some((s) => s.id === 'b2'));
});

test('budget is a constraint until relaxed', () => {
  const pricey = [place('b1', 'bar', 0, { price: 3 }), place('c1', 'club', 1, { price: 3 })];
  assert.deepEqual(build(pricey).relaxed, ['distance', 'budget']);
});

test('Kneipentour: only bars, starts at the given bar', () => {
  const cands = [place('b1', 'bar', 0), place('b2', 'bar', 1), place('b3', 'bar', 2), place('b4', 'beergarden', 3), place('c1', 'club', 4), place('k1', 'cafe', 1), event('e1', 60, 5)];
  const top = build(cands, { tour: true, startId: 'b3' });
  assert.equal(top.stops.length, 4);
  assert.equal(top.stops[0].id, 'b3');
  assert.ok(top.stops.every((s) => s.id.startsWith('b')));
});

test('rain pushes the outdoor beer garden out', () => {
  const cands = [place('g1', 'beergarden', 0, { setting: 'outdoor' }), place('b1', 'bar', 1), place('c1', 'club', 2)];
  const rain = (_f: number, _t: number, s: string) => (s === 'outdoor' ? 0.3 : 1.3);
  assert.ok(!build(cands, { weather: rain }).stops.some((s) => s.id === 'g1'));
});

test('nothing combines → best single picks; nothing at all → null', () => {
  const top = build([place('b1', 'bar', 0)]);
  assert.equal(top.single, true);
  assert.equal(top.stops.length, 1);
  assert.equal(buildEvening([], opts), null);
});

// Opening hours: `open` set = hours known.
const always = { open: () => true };
const never = { open: () => false };

test('a place that is closed for the stop is never picked', () => {
  const cands = [place('b1', 'bar', 0, never), place('b2', 'bar', 1, always), place('c1', 'club', 2, always)];
  const top = build(cands);
  assert.ok(!top.single && top.stops.every((s) => s.id !== 'b1'));
  // Closing early counts too: open only for the first hour is not open for a 90-minute stop.
  const early = [place('b1', 'bar', 0, { open: (_from, to) => to <= NOW + 60 * MIN }), place('c1', 'club', 1, always)];
  assert.equal(build(early).single, true);
});

test('unknown hours are skipped when the known places are enough', () => {
  const cands = [place('b1', 'bar', 0), place('b2', 'bar', 1, always), place('c1', 'club', 2, always)];
  for (let seed = 1; seed <= 20; seed++) assert.ok(build(cands, { seed }).stops.every((s) => s.id !== 'b1'));
});

test('too few known hours for an evening → unknown places count as open, closed ones stay out', () => {
  const top = build([place('b1', 'bar', 0), place('c1', 'club', 1), place('b2', 'bar', 2, never)]);
  assert.deepEqual(top.stops.map((s) => s.id), ['b1', 'c1']);
});

test('a tour keeps its start even with unknown hours', () => {
  const cands = [place('b1', 'bar', 0), ...[1, 2, 3].map((i) => place(`k${i}`, 'bar', i, always))];
  const top = build(cands, { tour: true, startId: 'b1' });
  assert.equal(top.stops[0].id, 'b1');
  assert.equal(top.stops.length, 4);
});

test('dinner opens the evening, never later: food → event → bar', () => {
  const top = build([place('f1', 'restaurant', 0), event('e1', 150, 1), place('b1', 'bar', 2)]); // event 20:30
  assert.deepEqual(top.stops.map((s) => s.id), ['f1', 'e1', 'b1']);
  assert.ok(top.stops[0].at >= at(17, 30));
  assert.equal(placeStopType(['bar', 'restaurant']), 'bar');
});

test('no dinner after the kitchens close', () => {
  const top = build([place('f1', 'restaurant', 0), place('b1', 'bar', 1), place('c1', 'club', 2)], { now: at(22) });
  assert.ok(top.stops.every((s) => s.id !== 'f1'), JSON.stringify(top.stops));
});

test('price levels', () => {
  assert.equal(eventPriceLevel(true, null), 1);
  assert.equal(eventPriceLevel(false, 800), 1);
  assert.equal(eventPriceLevel(false, 2000), 2);
  assert.equal(eventPriceLevel(false, 4000), 3);
  assert.equal(placeStopType(['market']), null);
});

test('one venue is never two stops: no club night at the club the event was in', () => {
  const night = build([event('e1', 240, 0, { venue: 'c1' }), place('c1', 'club', 0, { venue: 'c1' }), place('c2', 'club', 3, { venue: 'c2' })]);
  assert.ok(night.stops.every((s) => s.id !== 'c1'), JSON.stringify(night.stops));
});

test('kept stops stay through a reshuffle, budget and vibe aside; unworkable ones are let go', () => {
  const cands = [place('b1', 'bar', 0), event('e1', 180, 1), place('b2', 'bar', 2), place('b3', 'bar', 3, { price: 3 })];
  for (const seed of [1, 2, 3, 4, 5]) assert.ok(build(cands, { seed, keep: ['b3'] }).stops.some((s) => s.id === 'b3'));
  assert.ok(build(cands, { keep: ['gone'] }).stops.length > 1);
});

test('"Weniger davon": a turned-down category is a stop only when the evening needs it', () => {
  const quiz = event('e1', 180, 1, { less: true });
  // Another event does the job: the turned-down one stays out, whatever the shuffle.
  for (const seed of [1, 2, 3, 4, 5]) {
    const top = build([place('b1', 'bar', 0), quiz, event('e2', 180, 2), place('b2', 'bar', 3)], { seed });
    assert.ok(top.stops.every((s) => s.id !== 'e1'), JSON.stringify(top.stops));
  }
  // Without it there is no evening: it is taken rather than leaving single picks.
  const only = build([place('b1', 'bar', 0, { less: true }), event('e2', 180, 1)]);
  assert.equal(only.single, undefined);
  assert.ok(only.stops.some((s) => s.id === 'b1'));
  // What the guest kept stays.
  const kept = build([place('b1', 'bar', 0), quiz, event('e2', 180, 2), place('b2', 'bar', 3)], { keep: ['e1'] });
  assert.ok(kept.stops.some((s) => s.id === 'e1'));
});

test('a place stands in for its age rule: club from 18, bar and beer garden from 16', () => {
  assert.equal(placeAgeMin(['club', 'bar']), 18);
  assert.equal(placeAgeMin(['bar']), 16);
  assert.equal(placeAgeMin(['beergarden', 'restaurant']), 16);
  assert.equal(placeAgeMin(['cafe']), undefined);
  assert.equal(placeAgeMin(['restaurant']), undefined);
});

test('a deal counts by the age of the planner:the alcohol-free variant when too young, none without one', () => {
  const shots = { ageMin: 18, tiers: [{ minGroupSize: 4 }] };
  assert.equal(dealCounts(shots, 4, undefined), true); // unknown sees everything
  assert.equal(dealCounts(shots, 4, 19), true);
  assert.equal(dealCounts(shots, 3, 19), false); // the group is too small
  assert.equal(dealCounts(shots, 4, 15), false);
  assert.equal(dealCounts({ requiresAge18: true, tiers: [{ minGroupSize: 2 }] }, 4, 17), false); // rows from before `ageMin`
  // The variant holds only the tiers that have one.
  const both = { ageMin: 16, titleAlcoholFree: 'Limo für alle', tiers: [{ minGroupSize: 4 }, { minGroupSize: 6, perkAlcoholFree: 'Limo' }] };
  assert.equal(dealCounts(both, 4, 15), false);
  assert.equal(dealCounts(both, 6, 15), true);
  assert.equal(dealCounts(both, 4, 16), true);
  assert.equal(dealCounts({ tiers: [{ minGroupSize: 2 }] }, 2, 14), true); // no alcohol: for everyone
});
