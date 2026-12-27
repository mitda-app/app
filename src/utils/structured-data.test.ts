/// <reference types="node" />
// Run: node --test src/utils/structured-data.test.ts src/utils/sitemap.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { authorLd, clip, eventLd, eventLine, forHtml, guideLd, hubLd, placeLd, siteLd, snippet } from './structured-data.ts';

const place = { name: 'Atomino', address: 'Zietenstraße 32', lat: 50.84, lng: 12.93, town: null };
const event = {
  _id: 'e1',
  title: 'Kneipenquiz',
  startsAt: Date.UTC(2026, 10, 27, 19), // Fr 20:00 in Berlin
  endsAt: null,
  isFree: false,
  priceMin: 1200,
  priceMax: null,
  ticketUrl: null,
  cancelled: false,
  image: 'https://x.test/a.jpg',
  place,
  organizer: null,
};

test('event line: when, where, price', () => {
  assert.equal(eventLine(event), 'Fr., 27.11., 20:00 · Atomino · ab 12 €');
  assert.equal(eventLine({ ...event, isFree: true, place: null }), 'Fr., 27.11., 20:00 · kostenlos');
  // Cents as everywhere on cards: "6,50 €", never "6,5 €".
  assert.equal(eventLine({ ...event, priceMin: 650 }), 'Fr., 27.11., 20:00 · Atomino · ab 6,50 €');
});

test('event JSON-LD has what Google requires for event listings', () => {
  const ld = eventLd(event);
  assert.equal(ld['@type'], 'Event');
  assert.equal(ld.startDate, '2026-11-27T19:00:00.000Z');
  assert.equal(ld.eventStatus, 'https://schema.org/EventScheduled');
  assert.equal(ld.location?.address.addressLocality, 'Chemnitz');
  assert.equal(ld.offers?.price, 12);
  assert.equal(ld.organizer, undefined);
});

test('a cancelled, free event without a place', () => {
  const ld = eventLd({ ...event, cancelled: true, isFree: true, priceMin: null, place: null });
  assert.equal(ld.eventStatus, 'https://schema.org/EventCancelled');
  assert.equal(ld.offers?.price, 0);
  assert.equal(ld.location, undefined);
});

test('no price known: no offer', () => {
  assert.equal(eventLd({ ...event, priceMin: null }).offers, undefined);
});

test('place JSON-LD', () => {
  const ld = placeLd({ _id: 'p1', ...place, town: 'Flöha', image: null, priceLevel: 2 });
  assert.equal(ld.address.addressLocality, 'Flöha');
  assert.equal(ld.priceRange, '€€');
  assert.equal(ld.image, undefined);
});

test('clip keeps a short description and cuts a long one at a word', () => {
  assert.equal(clip('Kurz.'), 'Kurz.');
  const out = clip('Wort, '.repeat(40));
  assert.ok(out.length <= 140);
  assert.match(out, /Wort…$/);
});

test('siteLd names the site and its publisher', () => {
  const [org, site] = siteLd()['@graph'];
  assert.equal(org.name, 'mitda');
  assert.deepEqual(org.sameAs, ['https://www.instagram.com/mitda.de', 'https://www.tiktok.com/@mitda.de']);
  assert.equal((site.publisher as { '@id': string })['@id'], org['@id']);
});

test('the description: one line for search, clipped; none without one', () => {
  assert.equal(snippet('Erster Absatz.\n\nZweiter  Absatz. '), 'Erster Absatz. Zweiter Absatz.');
  const long = 'Wort '.repeat(100);
  const ld = eventLd({ ...event, description: long });
  assert.ok(ld.description!.length <= 300 && ld.description!.endsWith('…'));
  assert.equal(eventLd(event).description, undefined);
  assert.equal(placeLd({ _id: 'p1', ...place, image: null, description: 'Kneipe\nmit Garten' }).description, 'Kneipe mit Garten');
});

const mara = { slug: 'mara-lindner', name: 'Mara Lindner', house: false, role: 'Barkeeperin', bio: 'Steht seit 2019 hinter dem Tresen.', image: null, link: 'https://instagram.com/mara' };
const house = { slug: 'redaktion', name: 'mitda Redaktion', house: true, role: '', bio: null, image: null, link: null };
const checkedAt = Date.UTC(2026, 11, 10, 9);

test('list JSON-LD: the entries in order with their own pages, the author as a person, the last check', () => {
  const ld = guideLd({
    slug: 'bars-bruehl',
    title: 'Fünf Bars auf dem Brühl',
    intro: null,
    checkedAt,
    author: mara,
    rows: [
      { kind: 'place', place: { _id: 'p1', name: 'Kiosk 23' } },
      { kind: 'event', event: { _id: 'e1', title: 'Kneipenquiz' } },
    ],
  });
  assert.ok(ld['@type'].includes('ItemList'));
  assert.equal(ld.description, undefined);
  assert.equal(ld.dateModified, '2026-12-10T09:00:00.000Z');
  assert.equal(ld.numberOfItems, 2);
  assert.deepEqual(ld.itemListElement.map((x) => [x.position, x.name, x.url]), [[1, 'Kiosk 23', '/p/p1'], [2, 'Kneipenquiz', '/e/e1']]);
  assert.deepEqual(ld.author, { '@type': 'Person', name: 'Mara Lindner', url: '/by/mara-lindner', jobTitle: 'Barkeeperin', description: 'Steht seit 2019 hinter dem Tresen.', sameAs: ['https://instagram.com/mara'] });
});

test("the server's HTML leaves out a brand's round with alcohol, and only that", () => {
  const item = (deal: { ageMin: number | null; brand?: object | null } | null) => ({ title: 'x', deal });
  assert.equal(forHtml(null), null);
  assert.deepEqual(forHtml(item({ ageMin: 16, brand: {} })), item(null));
  for (const deal of [null, { ageMin: 18, brand: null }, { ageMin: null, brand: {} }]) assert.deepEqual(forHtml(item(deal)), item(deal));
});

test('hub JSON-LD: the crumbs always, the list only with events', () => {
  const page = { path: '/in/chemnitz/today', title: 'Heute', crumbs: [{ name: 'Chemnitz', path: '/in/chemnitz' }, { name: 'Heute', path: '/in/chemnitz/today' }] };
  assert.deepEqual(hubLd({ ...page, events: [] })['@graph'].map((x) => x['@type']), ['BreadcrumbList']);
  const [crumbs, list] = hubLd({ ...page, events: [{ _id: 'e1', title: 'Quiz' }] })['@graph'];
  assert.deepEqual(crumbs.itemListElement[1], { '@type': 'ListItem', position: 2, name: 'Heute', item: '/in/chemnitz/today' });
  assert.deepEqual(list.itemListElement, [{ '@type': 'ListItem', position: 1, name: 'Quiz', url: '/e/e1' }]);
});

test('author JSON-LD: a profile page of a person; the house is an organization', () => {
  const ld = authorLd({ ...mara, guides: [{ checkedAt: checkedAt - 1000 }, { checkedAt }] });
  assert.equal(ld['@type'], 'ProfilePage');
  assert.equal(ld.url, '/by/mara-lindner');
  assert.equal(ld.dateModified, '2026-12-10T09:00:00.000Z');
  assert.equal(ld.mainEntity['@type'], 'Person');
  const ours = authorLd({ ...house, guides: [] });
  assert.deepEqual(ours.mainEntity, { '@type': 'Organization', name: 'mitda Redaktion', url: '/by/redaktion' });
  assert.equal(ours.dateModified, undefined);
});
