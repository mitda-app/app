/// <reference types="node" />
// Run: node --test convex/lib/match.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applied, bestEvent, bestPlace, differs, eventMatch, nameMatches, placeByName, placeMatch, titleAlike, wouldNotify } from './match.ts';
import { HOUR, MIN } from './time.ts';

const TZ = 'Europe/Berlin';
const T = Date.parse('2026-12-05T21:00:00Z'); // Sat 22:00 in Chemnitz
const ev = (title: string, startsAt = T, placeId: string | null = 'p1') => ({ title, startsAt, placeId: placeId ?? undefined });

test('loose name match', () => {
  assert.equal(nameMatches('Weltecho', 'Café Weltecho'), true);
  assert.equal(nameMatches('aaltra', 'AALTRA.'), true);
  assert.equal(nameMatches('Weißes Haus', 'Weisses Haus'), true); // ß folds to ss
  assert.equal(nameMatches('Brauclub', 'Brauhaus'), false);
  assert.equal(nameMatches('Bar', 'Barbarossa'), false); // too short to count as "contained"
  assert.equal(nameMatches('', 'x'), false);
});

test('titleAlike: the same words, one inside the other, or half shared', () => {
  assert.equal(titleAlike('Karaoke', 'KARAOKE Night'), true);
  assert.equal(titleAlike('Techno im Keller mit DJ Anna', 'DJ Anna: Techno Keller'), true);
  assert.equal(titleAlike('Pub Quiz', 'Salsa Abend'), false);
});

test('eventMatch: sure only at the same place, close in time, with a like title', () => {
  assert.equal(eventMatch(ev('Karaoke'), ev('Karaoke Night', T + 60 * MIN), TZ), 'same');
  assert.equal(eventMatch(ev('Karaoke'), ev('Salsa Abend', T + 30 * MIN), TZ), 'maybe'); // one place, one time, other name
  assert.equal(eventMatch(ev('Karaoke'), ev('Karaoke', T - 3 * HOUR), TZ), 'maybe'); // same night, other hour
  assert.equal(eventMatch(ev('Karaoke'), ev('Karaoke', T + 7 * 24 * HOUR), TZ), null); // next week's date
  assert.equal(eventMatch(ev('Karaoke'), ev('Karaoke', T, 'p2'), TZ), null); // two places
  assert.equal(eventMatch(ev('Karaoke', T, null), ev('Karaoke'), TZ), 'maybe'); // no place: never sure
  assert.equal(eventMatch(ev('Karaoke', T, null), ev('Salsa'), TZ), null);
});

test('bestEvent prefers a sure match, then the nearest start', () => {
  const hit = bestEvent(ev('Karaoke'), [ev('Salsa', T), ev('Karaoke', T + 80 * MIN), ev('Karaoke Night', T + 10 * MIN)], TZ);
  assert.deepEqual([hit?.verdict, hit?.hit.title], ['same', 'Karaoke Night']);
  assert.equal(bestEvent(ev('Karaoke'), [ev('Quiz', T + 5 * HOUR)], TZ), null);
});

const place = (name: string, lat = 50.83, lng = 12.92) => ({ name, lat, lng });

test('placeMatch: same name on the same spot is sure, nearby or the very same name far away is a question', () => {
  assert.equal(placeMatch(place('Weltecho'), place('Café Weltecho', 50.8302)), 'same'); // ~22 m
  assert.equal(placeMatch(place('Weltecho'), place('Café Weltecho', 50.832)), 'maybe'); // ~220 m
  assert.equal(placeMatch(place('Weltecho'), place('Café Weltecho', 50.85)), null); // 2 km, not the very same name
  assert.equal(placeMatch(place('Weltecho'), place('weltecho!', 50.85)), 'maybe'); // moved, or a branch
  assert.equal(placeMatch(place('Weltecho'), place('Atomino')), null);
  assert.equal(bestPlace(place('Weltecho'), [place('Weltecho', 50.832), place('Weltecho', 50.8301)])?.verdict, 'same');
});

test('placeByName: the one place a venue name means', () => {
  const places = [{ name: 'Weltecho' }, { name: 'Atomino' }, { name: 'Zukunft' }, { name: 'Zukunft Bar' }];
  assert.equal(placeByName('weltecho', places)?.name, 'Weltecho');
  assert.equal(placeByName('Weltecho, Annaberger Str. 24', places)?.name, 'Weltecho');
  assert.equal(placeByName('Zukunft', places)?.name, 'Zukunft'); // the exact name wins over "Zukunft Bar"
  assert.equal(placeByName('Zukunft Bar Chemnitz', places), undefined); // two could be meant
  assert.equal(placeByName('Spinnerei', places), undefined);
});

const shown = { title: 'Karaoke', startsAt: T, endsAt: T + 3 * HOUR, isFree: false, priceMin: 500, priceMax: 500, status: 'published' };
const fact = (over: object = {}) => ({ key: 'k', title: 'Karaoke', startsAt: T, ...over });

test('differs: only what the source states and we show differently', () => {
  assert.deepEqual(differs(shown, fact()), []);
  assert.deepEqual(differs(shown, fact({ startsAt: T + HOUR, isFree: true, ticketUrl: 'https://x.example/t', ageMin: 18 })), ['startsAt', 'price', 'ageMin', 'ticketUrl']);
  assert.deepEqual(differs(shown, fact({ startsAt: T - 22 * HOUR, noTime: true })), []); // a day alone says nothing about the hour
  assert.deepEqual(differs(shown, fact({ cancelled: true })), ['cancelled']);
  assert.deepEqual(differs({ ...shown, status: 'draft' }, fact({ cancelled: true })), []); // nothing public to cancel
  assert.deepEqual(differs({ ...shown, status: 'cancelled' }, fact()), ['cancelled']); // it is on again
});

test('applied: a moved start keeps the length when the source gives no end', () => {
  assert.deepEqual(applied(shown, fact({ startsAt: T + HOUR }), ['startsAt']), { startsAt: T + HOUR, endsAt: T + 4 * HOUR });
  assert.deepEqual(applied(shown, fact({ isFree: true }), ['price']), { isFree: true, priceMin: undefined, priceMax: undefined });
  assert.deepEqual(applied(shown, fact({ cancelled: true }), ['cancelled']), { status: 'cancelled' });
});

test('wouldNotify: cancellations and real moves of a public event', () => {
  assert.equal(wouldNotify(shown, fact({ startsAt: T + HOUR })), true);
  assert.equal(wouldNotify(shown, fact({ startsAt: T + 10 * MIN })), false);
  assert.equal(wouldNotify(shown, fact({ cancelled: true })), true);
  assert.equal(wouldNotify({ ...shown, status: 'cancelled' }, fact()), true); // back on: an admin looks
  assert.equal(wouldNotify(shown, fact({ title: 'Karaoke Night', isFree: true })), false);
  assert.equal(wouldNotify({ ...shown, status: 'draft' }, fact({ startsAt: T + HOUR })), false);
});

test('a split title is still the title of the source: no difference, and a new title comes split', () => {
  const shown = { title: 'Good Feeling', subtitle: 'Die 2010er Party Dez 26', startsAt: 0, isFree: false, status: 'published' };
  const f = { key: 'k', title: 'Good Feeling - Die 2010er Party Dez 26', startsAt: 0 };
  assert.deepEqual(differs(shown, f), []);
  assert.deepEqual(differs({ ...shown, title: f.title, subtitle: undefined }, f), []); // an older event, whole
  assert.deepEqual(differs(shown, { ...f, name: f.title }), []); // the model now reads it as one name: still no change
  const next = { ...f, title: 'Good Feeling - Die 2000er Party' };
  assert.deepEqual(differs(shown, next), ['title']);
  assert.deepEqual(applied(shown, next, ['title']), { title: 'Good Feeling', subtitle: 'Die 2000er Party' });
  assert.deepEqual(applied(shown, { ...next, name: 'Die 2000er Party', subtitle: 'Good Feeling' }, ['title']), { title: 'Die 2000er Party', subtitle: 'Good Feeling' }); // the model's parts first
  // The short title still matches the whole one another source lists.
  assert.ok(titleAlike('Good Feeling', f.title));
  assert.equal(eventMatch({ title: 'Good Feeling', startsAt: 0, placeId: 'p' }, { title: f.title, startsAt: 0, placeId: 'p' }, 'Europe/Berlin'), 'same');
});
