/// <reference types="node" />
// Run: node --test convex/lib/cinema.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { aboutOf, cinestarOf, feedTime, moodsOf, readFeed, type FeedFilm } from './cinema.ts';

const TZ = 'Europe/Berlin';
// A real read of CineStar Chemnitz, 2026-12-20, cut to seven films and six showings each.
const feed = JSON.parse(readFileSync(new URL('./fixtures/cinema/cinestar-chemnitz.json', import.meta.url), 'utf8')) as FeedFilm[];
const cinema = { id: 13, cinemaNumber: 47397, slug: 'chemnitz-kino-am-roten-turm', discountDay: 1 };

test('addresses that name a cinema', () => {
  assert.deepEqual(cinestarOf('https://www.cinestar.de/api/cinema/13/show/'), { id: 13 });
  assert.deepEqual(cinestarOf('https://www.cinestar.de/chemnitz-kino-am-roten-turm'), { slug: 'chemnitz-kino-am-roten-turm' });
  assert.equal(cinestarOf('https://weltecho.eu/programm'), undefined);
});

test("the feed's wall clock", () => {
  assert.equal(feedTime('2026-12-21 18:40 CET', TZ), Date.parse('2026-12-21T17:40:00Z'));
  assert.equal(feedTime('2027-06-05 20:00 CEST', TZ), Date.parse('2027-06-05T18:00:00Z'));
  assert.equal(feedTime('soon', TZ), undefined);
});

test('films and special screenings are told apart', () => {
  const { films, showings, specials } = readFeed(feed, cinema, TZ);
  const titles = films.map((f) => f.title);
  assert.ok(titles.includes('Dune: Part Three'));
  assert.ok(titles.includes('Ice Age: Am Siedepunkt'), 'week 0: not started yet, still a film');
  assert.ok(!titles.some((t) => t.startsWith('Live aus der MET')));
  assert.ok(specials.some((s) => s.title.startsWith('Live aus der MET')));
  // The sneak has no showing in the feed yet: nothing at all.
  assert.ok(!specials.some((s) => s.title.includes('Sneak')) && !titles.some((t) => t.includes('Sneak')));
  const dune = films.find((f) => f.title === 'Dune: Part Three')!;
  assert.equal(dune.fsk, 12);
  assert.equal(dune.week, 1);
  assert.deepEqual(dune.moods, ['big']);
  const duneShows = showings.filter((s) => s.film === dune.key);
  assert.equal(duneShows.length, 6);
  assert.ok(duneShows.every((s) => s.ticketUrl?.startsWith('https://webticketing3.cinestar.de/?cinemaId=47397&movieSessionId=')));
  assert.equal(new Set(showings.map((s) => s.key)).size, showings.length);
});

test("the film's own text", () => {
  assert.deepEqual(aboutOf('Paul herrscht.\r\n\r\nNach Herbert.\r\n\r\nQuelle: public insight / warnerbros.de', 'Kurz.'), { about: 'Paul herrscht.\n\nNach Herbert.', aboutBy: 'public insight / warnerbros.de' });
  assert.deepEqual(aboutOf('<p>Eins</p><p>Zwei<br>drei</p>', null), { about: 'Eins\n\nZwei\ndrei', aboutBy: undefined });
  assert.deepEqual(aboutOf(null, 'Ein Adventskalender.'), { about: 'Ein Adventskalender.', aboutBy: undefined });
  assert.deepEqual(aboutOf(undefined, undefined), { about: '', aboutBy: undefined });
});

test('moods', () => {
  assert.deepEqual(moodsOf(['Komödie'], 12, []), ['laugh']);
  assert.deepEqual(moodsOf(['Trickfilm'], 6, ['3D']), ['big', 'kids']);
  assert.deepEqual(moodsOf(['Drama'], 0, []), ['kids']);
  assert.deepEqual(moodsOf(['Drama'], 12, []), []);
  assert.deepEqual(moodsOf(['Trickfilm'], undefined, []), [], 'no age known: not for children by guess');
});
