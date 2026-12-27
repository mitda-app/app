/// <reference types="node" />
// Run: node --test src/screens/site/hub/core.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hubOf, hubPaths, openNow, pictureOf, postersOf, type Page, type Raw } from './core.ts';

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const TZ = 'Europe/Berlin';
// Wednesday, 13 January 2027, 18:00 in Berlin.
const NOW = Date.UTC(2027, 0, 13, 17);
const week = (from: number, to: number) => ({ week: Array.from({ length: 7 }, () => [{ from, to }]) });

const event = (id: string, startsAt: number, o: object = {}) => ({ _id: id, title: id, startsAt, endsAt: null, runsUntil: null, longUntil: null, isFree: false, priceMin: null, tickets: null, ageMin: null, categories: ['music'], tier: 'normal', noImage: false, image: null, credit: null, crop: null, deal: null, place: { name: 'Halle', town: null }, ...o });
const place = (id: string, o: object = {}) => ({ _id: id, name: id, categories: ['restaurant'], priceLevel: 2, town: null, isFree: false, noImage: false, image: null, credit: null, crop: null, hours: week(11 * 60, 23 * 60), ...o });
const film = (id: string) => ({ _id: id, title: id, showings: [{ startsAt: NOW + HOUR }] });
const raw = (o: Partial<Record<keyof Raw, unknown>> = {}) =>
  ({
    city: { slug: 'chemnitz', name: 'Chemnitz', timezone: TZ, towns: [{ slug: 'mittweida', name: 'Mittweida', listed: false }, { slug: 'frankenberg', name: 'Frankenberg/Sa.', listed: false }] },
    ...{ week: [], soon: [], places: [], films: [null, null], rain: { today: false, saturday: false } },
    ...o,
  }) as unknown as Raw;
const hub = (r: Raw, page: Page = 'all', slug = 'chemnitz') => hubOf(r, slug, page, NOW)!;
const ids = (l: readonly { _id: string }[]) => l.map((x) => x._id);

test('unknown addresses are none; a town has only its own page', () => {
  assert.equal(hubOf(raw(), 'berlin', 'all', NOW), null);
  assert.equal(hubOf(raw(), 'mittweida', 'weekend', NOW), null);
  assert.equal(hub(raw(), 'all', 'frankenberg').where.name, 'Frankenberg');
});

test('each page takes its own time and kind', () => {
  const r = raw({ week: [event('now', NOW + 2 * HOUR), event('thu', NOW + DAY), event('sat', NOW + 3 * DAY, { isFree: true }), event('market', NOW + 3 * DAY, { categories: ['market'] })] });
  assert.deepEqual(ids(hub(r, 'today').events), ['now']);
  assert.deepEqual(ids(hub(r, 'weekend').events), ['sat', 'market']);
  assert.deepEqual(ids(hub(r, 'free').events), ['sat']);
  assert.deepEqual(ids(hub(r, 'markets').events), ['market']);
  assert.equal(hub(r).count, 4);
  assert.equal(hub(r).free, 1);
});

test('an event on several dates stands at the one that falls into the page', () => {
  const r = raw({ week: [event('run', NOW + DAY, { also: [NOW + 3 * DAY] })] });
  assert.equal(hub(r, 'weekend').events[0].startsAt, NOW + 3 * DAY);
  assert.equal(hub(r).events[0].startsAt, NOW + DAY);
});

test('a quiet page shows what comes next, films and open Places; a full one does not', () => {
  const soon = [event('later', NOW + 12 * DAY)];
  const places = [place('a'), place('b'), place('c')];
  const quiet = hub(raw({ soon, places, films: [{ films: [film('f')], cinemas: [] }, null] }), 'weekend');
  assert.deepEqual([quiet.count, ids(quiet.next), ids(quiet.spots), quiet.cinema?.films.length], [0, ['later'], ['a', 'b', 'c'], 1]);
  assert.equal(pictureOf(quiet), 'posters');
  const full = hub(raw({ week: [1, 2, 3, 4].map((n) => event(`e${n}`, NOW + n * HOUR)), soon, places }));
  assert.deepEqual([full.next, full.spots], [[], []]);
});

test('nothing at all: the picture falls back from posters to films to lit windows to none', () => {
  const films = [null, { films: [film('f')], cinemas: [] }];
  const places = [place('a'), place('b'), place('c')];
  assert.equal(pictureOf(hub(raw({ films, places }), 'today')), 'films');
  assert.equal(hub(raw({ films, places }), 'today').cinema?.offset, 1);
  assert.equal(pictureOf(hub(raw({ places }), 'today')), 'windows');
  assert.equal(pictureOf(hub(raw(), 'today')), null);
});

test('search engines get a page only when it has something of its own', () => {
  const places = [place('a'), place('b'), place('c')];
  assert.deepEqual(hubPaths(raw(), NOW), []);
  // Today's live state: Places, no events, no films.
  assert.deepEqual(hubPaths(raw({ places }), NOW), ['/in/chemnitz', '/in/chemnitz/open-late']);
  assert.deepEqual(hub(raw({ places })).topics, ['open-late']);
  assert.equal(hub(raw({ places }), 'weekend').index, false);
  const r = raw({ places, week: [event('m', NOW + HOUR, { place: { name: 'Markt', town: 'Mittweida' } })] });
  assert.deepEqual(hubPaths(r, NOW), ['/in/chemnitz', '/in/chemnitz/today', '/in/chemnitz/concerts', '/in/chemnitz/open-late', '/in/mittweida']);
});

test('a kind with nothing in it leads on to what else is on, then to films, then to any open Place', () => {
  const places = [place('a'), place('hall', { categories: ['venue'] })];
  const other = hub(raw({ places, week: [event('quiz', NOW + HOUR, { categories: ['quiz'] })] }), 'concerts');
  assert.deepEqual([ids(other.near), pictureOf(other), ids(postersOf(other, TZ)), ids(other.spots), other.index], [['quiz'], 'posters', ['quiz'], ['hall'], false]);
  assert.equal(pictureOf(hub(raw({ places, films: [{ films: [film('f')], cinemas: [] }, null] }), 'concerts')), 'films');
  const bare = hub(raw({ places }), 'concerts');
  assert.deepEqual([ids(bare.spots), bare.open, pictureOf(bare)], [['hall', 'a'], 2, 'windows']);
});

test('a quiet town leads to the evening around it', () => {
  const h = hub(raw({ week: [event('quiz', NOW + HOUR)] }), 'all', 'mittweida');
  assert.deepEqual([h.count, ids(h.near), pictureOf(h), h.index], [0, ['quiz'], 'line', false]);
});

test('still open: longest first, closed ones by when they open, no parks, no unknown hours', () => {
  const places = [place('early', { hours: week(8 * 60, 19 * 60) }), place('late', { hours: week(17 * 60, 2 * 60) }), place('bar', { hours: week(20 * 60, 60) }), place('park', { categories: ['park'], hours: week(0, 0) }), place('unknown', { hours: null })];
  const h = hub(raw({ places }), 'open-late');
  assert.deepEqual(ids(h.spots), ['late', 'early', 'bar']);
  assert.equal(h.spots[0].until, NOW + 8 * HOUR);
  assert.equal(h.spots[2].opens, NOW + 2 * HOUR);
  // The clock moves on: at 19:30 the early one is dark.
  assert.deepEqual(ids(openNow(h.spots, NOW + 1.5 * HOUR)), ['late']);
});

test('posters: the best of three evenings, in time order', () => {
  const r = raw({ week: [event('a', NOW + HOUR), event('top', NOW + 2 * HOUR, { tier: 'highlight' }), event('b', NOW + DAY), event('c', NOW + 2 * DAY), event('d', NOW + 3 * DAY)] });
  assert.deepEqual(ids(postersOf(hub(r), TZ)), ['top', 'b', 'c']);
  const one = raw({ week: [event('a', NOW + HOUR)], soon: [event('z', NOW + 9 * DAY)] });
  assert.deepEqual(ids(postersOf(hub(one, 'today'), TZ)), ['a', 'z']);
});

test("a brand's round with alcohol never reaches the page's HTML", () => {
  const deal = { ageMin: 18, brand: { name: 'X' }, alcoholFree: null, firstTier: null };
  assert.equal(hub(raw({ week: [event('a', NOW + HOUR, { deal })] })).events[0].deal, null);
});
