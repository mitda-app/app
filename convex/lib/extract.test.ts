/// <reference types="node" />
// Run: node --test convex/lib/extract.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { backed, dataEvents, detailFacts, icalEvents, isIcal, jsonLdEvents, listsEvents, marks, nearestYear, ownWords, siteSaid, websiteFacts, pageMarkup, pageText, parseWhen, readFacts, uniqueFacts } from './extract.ts';
import { EVENTS_ONLY } from './hours.ts';

const TZ = 'Europe/Berlin';
const at = (iso: string) => Date.parse(iso);

test('parseWhen: instants, the city wall clock, days alone, iCal shapes', () => {
  assert.equal(parseWhen('2026-12-05T22:00:00+01:00', TZ)?.at, at('2026-12-05T21:00:00Z'));
  assert.equal(parseWhen('2026-12-05T21:00:00Z', TZ)?.at, at('2026-12-05T21:00:00Z'));
  assert.equal(parseWhen('2026-12-05T22:00', TZ)?.at, at('2026-12-05T21:00:00Z')); // winter: UTC+1
  assert.equal(parseWhen('2026-07-04T22:00', TZ)?.at, at('2026-07-04T20:00:00Z')); // summer: UTC+2
  assert.equal(parseWhen('20261205T220000', TZ)?.at, at('2026-12-05T21:00:00Z'));
  assert.equal(parseWhen('20261205T210000Z', TZ)?.at, at('2026-12-05T21:00:00Z'));
  assert.deepEqual(parseWhen('2026-12-05', TZ), { at: at('2026-12-04T23:00:00Z'), noTime: true });
  assert.equal(parseWhen('next friday', TZ), null);
  assert.equal(parseWhen('2026-13-05', TZ), null);
});

test('pageText drops scripts and tags and decodes entities', () => {
  assert.equal(pageText('<h1>Caf&eacute; &amp; B&auml;r</h1><script>var x = "<p>no</p>"</script><p>Sa&nbsp;22&#58;00</p>'), 'Café & Bär Sa 22:00');
});

test('a date without a year is the nearest one, unless the page says the year', () => {
  const on = (date: string, text: string, today = '2026-12-24') => nearestYear({ title: 'X', date, quote: '' }, text, today).date;
  assert.equal(on('2027-09-12', 'Irischer Abend 12. Sep'), '2026-09-12');
  assert.equal(on('2027-09-12', 'Irischer Abend 12. Sep © Imagine Pub 2024-2027'), '2026-09-12');
  assert.equal(on('2027-09-12', 'Irischer Abend 12. Sep', '2027-01-05'), '2026-09-12'); // the new year changes nothing
  assert.equal(on('2027-09-12', 'September 2027 Irischer Abend 12. Sep'), '2027-09-12');
  assert.equal(on('2027-09-12', 'Irischer Abend 12.09.27 ab 18 Uhr'), '2027-09-12');
  assert.equal(on('2027-01-09', 'Karaoke 9. Januar'), '2027-01-09');
});

test('soft hyphens inside words do not hide a title from the check', () => {
  const html = '<h2>Dou&shy;ble Trou­ble</h2><p>Samstag, 28. November 2026 23.00-5.00 Uhr</p>';
  const text = pageText(html);
  assert.equal(text, 'Double Trouble Samstag, 28. November 2026 23.00-5.00 Uhr');
  for (const title of ['Double Trouble', 'Dou­ble Trou­ble'])
    assert.equal(readFacts([{ title, date: '2026-11-28', time: '23:00', quote: 'Samstag, 28. November 2026 23.00' }], text, pageMarkup(html, 'https://c.example/'), TZ, 'https://c.example/')[0]?.title, 'Double Trouble');
});

test('a venue website: hours and the events page are checked against the page', () => {
  const html = '<p>Geöffnet Mi bis Sa 18 bis 2 Uhr</p><a href="/programm">Programm</a><a href="https://www.facebook.com/bar/events">Facebook</a>';
  const [text, markup, base] = [pageText(html), pageMarkup(html, 'https://bar.example/'), 'https://bar.example/'];
  const got = websiteFacts({ openingHours: 'We-Sa 18:00-02:00', eventsUrl: '/programm' }, text, markup, base);
  assert.deepEqual(got.hours?.week.map((d) => d.length), [0, 0, 1, 1, 1, 1, 0]);
  assert.equal(got.eventsUrl, 'https://bar.example/programm');
  assert.deepEqual(websiteFacts({ openingHours: 'We-Sa 19:00-02:00', eventsUrl: 'https://www.facebook.com/bar/events' }, text, markup, base), {}); // 19 is not on the page; not Facebook
  assert.deepEqual(websiteFacts({}, text, markup, base), {});
  assert.deepEqual(websiteFacts({ openingHours: 'täglich abends', eventsUrl: 'https://bar.example/invented' }, text, markup, base), {});
  const hall = 'Öffnungszeiten: Wir öffnen nur zu Veranstaltungen. Tickets online.';
  assert.deepEqual(websiteFacts({ eventsOnly: 'Wir öffnen nur zu Veranstaltungen.' }, hall, hall, base), { hours: EVENTS_ONLY });
  assert.deepEqual(websiteFacts({ eventsOnly: 'Nur bei Konzerten offen' }, hall, hall, base), {}); // not on the page
  assert.deepEqual(websiteFacts({ eventsOnly: 'Tickets online.' }, hall, hall, base), {}); // does not say so
  assert.deepEqual(websiteFacts({ eventsOnly: '' }, hall, hall, base), {});
  assert.equal(websiteFacts({ eventsUrl: 'https://bar.example/' }, text, markup, base).eventsUrl, 'https://bar.example/'); // the page itself
  assert.equal(listsEvents('<p>Fr 12.12. Quiz</p><p>Sa 5. Dezember Konzert</p>', TZ, base), true);
  assert.equal(listsEvents('<p>Seit 12.12.1999 für euch da</p>', TZ, base), false);
});

test('what else a venue website says: only with words of the page that say it', () => {
  const html = '<p>Unser Biergarten hat 80 Plätze. Einlass ab 18 Jahren. Kinder bis 6 Jahre frei. Pils 0,5 l 3,20 €. Alkoholfreie Cocktails. Bei uns gibt es Leitungswasser kostenlos.</p><p>Brückenstr. 17<br>09111 Chemnitz, Tel. 0371 / 123-456</p><a href="/reservieren">Tisch reservieren</a>';
  const [text, markup, base] = [pageText(html), pageMarkup(html, 'https://bar.example/'), 'https://bar.example/'];
  const say = (fact: string, value: string, quote = '') => siteSaid([{ fact, value, quote }], text, markup, base);
  assert.deepEqual(say('setting', 'mixed', 'Unser Biergarten hat 80 Plätze'), { setting: 'mixed' });
  const two = (fact: string, a: string, b: string) => siteSaid([{ fact, value: a, quote: 'Alkoholfreie Cocktails' }, { fact, value: b, quote: 'Unser Biergarten' }], text, markup, base);
  assert.deepEqual(two('kind', 'bar', 'beergarden'), { categories: ['bar', 'beergarden'] });
  assert.deepEqual(two('kind', 'bar', 'spaceship'), { categories: ['bar'] });
  assert.deepEqual(say('kind', 'club', 'Unser Club'), {}); // not on the page
  assert.deepEqual(say('setting', 'mixed', 'Einlass ab 18 Jahren'), {});
  assert.deepEqual(say('setting', 'outdoor', 'Wir sitzen im Garten'), {}); // not on the page
  assert.deepEqual(say('priceLevel', '1', 'Pils 0,5 l 3,20 €'), { priceLevel: 1 });
  assert.deepEqual(say('priceLevel', '4', 'Pils 0,5 l 3,20 €'), {});
  assert.deepEqual(say('priceLevel', '0', 'Pils 0,5 l 3,20 €'), {});
  assert.deepEqual(say('tag', 'alcohol_free_friendly', 'Alkoholfreie Cocktails'), { tags: ['alcohol_free_friendly'] });
  assert.deepEqual(say('tag', 'student', 'Alkoholfreie Cocktails'), {});
  assert.deepEqual(say('ageMin', '18', 'Einlass ab 18 Jahren'), { ageMin: 18 });
  assert.deepEqual(say('ageMax', '6', 'Kinder bis 6 Jahre frei'), {}); // a discount, no lock
  assert.deepEqual(say('booking', '/reservieren'), { bookingUrl: 'https://bar.example/reservieren' });
  assert.deepEqual(say('booking', 'https://else.example/'), {});
  assert.deepEqual(say('phone', '0371 / 123-456'), { phone: '+49371123456' });
  assert.deepEqual(say('phone', '0371 999999'), {});
  assert.deepEqual(say('address', 'Brückenstr. 17, 09111 Chemnitz'), { address: 'Brückenstr. 17, 09111 Chemnitz' });
  assert.deepEqual(say('awareness', 'free_water', 'Leitungswasser kostenlos'), { awareness: ['free_water'] });
  assert.deepEqual(say('awareness', 'safe', 'Leitungswasser kostenlos'), {});
  assert.deepEqual(siteSaid(undefined, text, markup, base), {});
  assert.deepEqual(websiteFacts({ openingHours: '24/7' }, text, markup, base), {}); // the page does not say so
  assert.equal(websiteFacts({ openingHours: '24/7' }, 'Der Park ist jederzeit zugänglich.', '', base).hours?.week.length, 7);
});

test('dataEvents reads events a shop keeps in embedded data', () => {
  const data = {
    props: {
      i18n: { name: 'not an event' },
      events: [
        { name: 'Hallencup', url: 'hallencup-ab12', start: '2027-01-16T08:30:00.000Z', end: '2027-01-16T20:00:00.000Z', locationName: 'Halle', startingPrice: 3.5, image: 'https://cdn.example/a.png', childEvents: [{ name: 'x', start: '2027-01-17T08:30:00.000Z' }] },
        { name: 'Heimspiel', url: 'heimspiel-cd34', start: '2027-02-16T18:00:00.000Z', end: '2027-02-17T22:59:00.000Z', showStartTime: false, startingPrice: 0 },
      ],
    },
  };
  const html = `<a href="/event/hallencup-ab12">Hallencup</a><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(data)}</script>`;
  const [a, b, ...rest] = dataEvents(html, TZ, 'https://shop.example/section/x');
  assert.equal(rest.length, 0);
  assert.deepEqual(a, {
    key: 'https://shop.example/event/hallencup-ab12',
    title: 'Hallencup',
    startsAt: Date.UTC(2027, 0, 16, 8, 30),
    endsAt: Date.UTC(2027, 0, 16, 20),
    venue: 'Halle',
    url: 'https://shop.example/event/hallencup-ab12',
    isFree: false,
    priceMin: 350,
    priceMax: 350,
    image: 'https://cdn.example/a.png',
  });
  assert.deepEqual(b, { key: 'heimspiel|2027-02-16', title: 'Heimspiel', startsAt: Date.UTC(2027, 1, 16, 18), noTime: true }); // no link on the page, hour hidden, 0 is not a price
  assert.deepEqual(dataEvents('<p>nichts</p>', TZ, 'https://shop.example/'), []);
});

test('jsonLdEvents reads events from blocks, @graph and lists', () => {
  const html = `
    <script type="application/ld+json">{"@context":"https://schema.org","@graph":[
      {"@type":"WebSite","name":"Club"},
      {"@type":"MusicEvent","name":"Techno &amp; Friends","startDate":"2026-12-05T23:00:00+01:00","endDate":"2026-12-06T06:00:00+01:00",
       "url":"https://club.example/e/1","location":{"@type":"Place","name":"Club X"},
       "image":{"@type":"ImageObject","url":"https://club.example/img/1.jpg","creditText":"Max Muster"},
       "offers":[{"price":"8.00"},{"price":"12"}],"typicalAgeRange":"18-","eventStatus":"https://schema.org/EventScheduled"}]}</script>
    <script type="application/ld+json">{broken</script>
    <script type='application/ld+json'>[{"@type":"Event","name":"Flohmarkt","startDate":"2026-12-06","isAccessibleForFree":true,
       "eventStatus":"https://schema.org/EventCancelled"}]</script>`;
  const [a, b] = jsonLdEvents(html, TZ);
  assert.deepEqual(a, {
    key: 'https://club.example/e/1',
    title: 'Techno & Friends',
    startsAt: at('2026-12-05T22:00:00Z'),
    endsAt: at('2026-12-06T05:00:00Z'),
    venue: 'Club X',
    url: 'https://club.example/e/1',
    isFree: false,
    priceMin: 800,
    priceMax: 1200,
    ageMin: 18,
    categories: ['music'],
    image: 'https://club.example/img/1.jpg',
    imageCredit: 'Max Muster',
  });
  assert.deepEqual(b, { key: 'flohmarkt|2026-12-06', title: 'Flohmarkt', startsAt: at('2026-12-05T23:00:00Z'), noTime: true, isFree: true, cancelled: true });
});

test('icalEvents reads folded lines, escapes, time zones and cancellations', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'UID:abc-1',
    'SUMMARY:Karaoke\\, die',
    '  Dritte',
    'DTSTART;TZID=Europe/Berlin:20261205T200000',
    'DTEND;TZID=Europe/Berlin:20261205T230000',
    'LOCATION:Weltecho\\, Annaberger Str. 24',
    'URL:https://weltecho.example/karaoke',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'SUMMARY:Sommerfest',
    'DTSTART;VALUE=DATE:20260704',
    'STATUS:CANCELLED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  assert.equal(isIcal(ics), true);
  assert.equal(isIcal('<html>'), false);
  const [a, b] = icalEvents(ics, TZ);
  assert.deepEqual(a, {
    key: 'abc-1',
    title: 'Karaoke, die Dritte',
    startsAt: at('2026-12-05T19:00:00Z'),
    endsAt: at('2026-12-05T22:00:00Z'),
    venue: 'Weltecho, Annaberger Str. 24',
    url: 'https://weltecho.example/karaoke',
  });
  assert.deepEqual(b, { key: 'sommerfest|2026-07-04', title: 'Sommerfest', startsAt: at('2026-07-03T22:00:00Z'), noTime: true, cancelled: true });
});

const PAGE = 'Programm Dezember Sa 05.12. 22 Uhr Techno Keller Eintritt 8 € Fr 11. 20:30 Lesung mit Musik frei';

test('backed: only what the page says in its own words', () => {
  const ok = { title: 'Techno Keller', date: '2026-12-05', time: '22:00', quote: 'Sa 05.12. 22 Uhr Techno Keller' };
  assert.equal(backed(ok, PAGE), true);
  assert.equal(backed({ ...ok, quote: 'Sa 05.12. 23 Uhr Techno Keller' }, PAGE), false); // quote not on the page
  assert.equal(backed({ ...ok, title: 'Techno Bunker' }, PAGE), false); // title not on the page
  assert.equal(backed({ ...ok, date: '2026-12-06' }, PAGE), false); // the quote names another day
  assert.equal(backed({ ...ok, time: '23:00' }, PAGE), false); // the quote names another hour
  assert.equal(backed({ ...ok, date: '2026-11-05' }, PAGE), false); // no November anywhere
  // the month stands in a heading, not in the line itself
  assert.equal(backed({ title: 'Lesung mit Musik', date: '2026-12-11', time: '20:30', quote: 'Fr 11. 20:30 Lesung mit Musik' }, PAGE), true);
});

test('readFacts: backed events become facts, the rest is dropped', () => {
  const facts = readFacts(
    [
      { title: 'Techno Keller', date: '2026-12-05', time: '22:00', endTime: '05:00', priceMin: 8, url: '/e/techno', quote: 'Sa 05.12. 22 Uhr Techno Keller' },
      { title: 'Erfunden', date: '2026-12-07', time: '20:00', quote: 'Mo 07.12. 20 Uhr Erfunden' },
      { title: 'Lesung mit Musik', date: '2026-12-11', time: '20:30', free: true, quote: 'Fr 11. 20:30 Lesung mit Musik' },
    ],
    PAGE,
    `${PAGE} [Techno Keller](https://club.example/e/techno)`,
    TZ,
    'https://club.example/programm',
  );
  assert.deepEqual(facts, [
    {
      key: 'technokeller|2026-12-05', // never the link: the handle stays what it was before the model saw links
      title: 'Techno Keller',
      startsAt: at('2026-12-05T21:00:00Z'),
      endsAt: at('2026-12-06T04:00:00Z'),
      url: 'https://club.example/e/techno',
      isFree: false,
      priceMin: 800,
      priceMax: 800,
    },
    { key: 'lesungmitmusik|2026-12-11', title: 'Lesung mit Musik', startsAt: at('2026-12-11T19:30:00Z'), isFree: true },
  ]);
});

test('uniqueFacts keeps one of each key and start, soonest first; another date of a key is its own event', () => {
  const f = (key: string, startsAt: number) => ({ key, title: key, startsAt });
  assert.deepEqual(
    uniqueFacts([f('b', 3), f('a', 1), f('b', 2), f('a', 1)]).map((x) => [x.key, x.startsAt]),
    [
      ['a', 1],
      ['b', 2],
      ['b|3', 3],
    ],
  );
});

test('an empty price is no price, not "free"', () => {
  const html = `<script type="application/ld+json">{"@type":"Event","name":"Quiz","startDate":"2026-12-05T20:00","offers":{"price":""}}</script>`;
  assert.equal(jsonLdEvents(html, TZ)[0].isFree, undefined);
});

test('reading a page stays linear on crafted input', () => {
  const pages = ['<meta '.repeat(40000), '<a style '.repeat(40000), '<a style '.repeat(40000) + '>', ' '.repeat(100_000) + 'x', '<style'.repeat(13333), '<script type="application/json">'.repeat(10000), '<a href="/x">'.repeat(20000), '<!--'.repeat(30000), '<img '.repeat(40000)];
  for (const html of pages) {
    const at = performance.now();
    pageText(html);
    pageMarkup(html, 'https://x.example/');
    jsonLdEvents(html, TZ);
    dataEvents(html, TZ, 'https://x.example/');
    assert.ok(performance.now() - at < 800, html.slice(0, 12));
  }
});

test('readFacts: an extra the page does not say is dropped, the event stays', () => {
  const read = { title: 'Techno Keller', date: '2026-12-05', time: '22:00', quote: 'Sa 05.12. 22 Uhr Techno Keller' };
  const one = (over: object) => readFacts([{ ...read, ...over }], PAGE, PAGE, TZ, 'https://club.example/programm')[0];
  assert.equal(one({ priceMin: 8 }).priceMin, 800); // "Eintritt 8 €" is on the page
  assert.equal(one({ priceMin: 15 }).priceMin, undefined); // no 15 anywhere
  assert.equal(one({ priceMin: 15 }).isFree, undefined);
  assert.equal(one({ ageMin: 18 }).ageMin, undefined); // no 18 anywhere
  assert.equal(one({ free: true }).isFree, true); // "frei" is on the page
  assert.equal(one({ cancelled: true }).cancelled, undefined); // nothing says so
  assert.deepEqual(one({ categories: ['party', 'rave', 'music'] }).categories, ['party', 'music']); // only ours
  assert.equal(one({ setting: 'outdoor' }).setting, undefined); // the page says nothing about outside
});

const HTML = `<nav><a href="/">Start</a> <a href="#top">nach oben</a></nav>
<article><a href="/e/techno?a=1&amp;b=2"><img data-src="/img/techno.jpg" alt="Flyer [neu]"><h2>Techno Keller</h2></a>
<div class="hero" style="background-image:url('/img/bg (1).jpg')"></div><img src="/logo.svg"><img src="data:image/png;base64,AAAA">
<p>Sa 05.12. 22 Uhr, Eintritt 8 €, ab 18 Jahren. <a href="https://tickets.example/t/1">Tickets</a> <a href="mailto:a@b.example">Mail</a></p></article>`;
const BASE = 'https://club.example/programm';

test('pageMarkup keeps links and pictures as absolute addresses, pageText stays what a visitor reads', () => {
  const markup = pageMarkup(HTML, BASE);
  assert.equal(
    markup,
    '[Start](https://club.example/) nach oben [ ![Flyer neu](https://club.example/img/techno.jpg) Techno Keller ](https://club.example/e/techno?a=1&b=2) ![](https://club.example/img/bg%20%281%29.jpg) Sa 05.12. 22 Uhr, Eintritt 8 €, ab 18 Jahren. [Tickets](https://tickets.example/t/1) Mail',
  );
  assert.equal(pageText(HTML), 'Start nach oben Techno Keller Sa 05.12. 22 Uhr, Eintritt 8 €, ab 18 Jahren. Tickets Mail');
});

test('readFacts: link, ticket link and picture only when they are the page\'s own', () => {
  const read = { title: '[Techno Keller](https://club.example/e/techno?a=1&b=2)', date: '2026-12-05', time: '22:00', quote: 'Sa 05.12. 22 Uhr' };
  const one = (over: object) => readFacts([{ ...read, ...over }], pageText(HTML), pageMarkup(HTML, BASE), TZ, BASE)[0];
  assert.equal(one({}).title, 'Techno Keller'); // link notation in the model's title is taken off
  assert.equal(one({ url: '/e/techno?a=1&b=2' }).url, 'https://club.example/e/techno?a=1&b=2');
  assert.equal(one({ url: 'https://club.example/e/invented' }).url, 'https://club.example/e/techno?a=1&b=2'); // not the invented one: the link on the title
  assert.equal(one({ ticketUrl: 'https://tickets.example/t/1' }).ticketUrl, 'https://tickets.example/t/1');
  assert.equal(one({ ticketUrl: 'https://evil.example/t' }).ticketUrl, undefined);
  assert.equal(one({ image: 'https://club.example/img/techno.jpg' }).image, 'https://club.example/img/techno.jpg');
  const lone = (over: object) => readFacts([{ ...read, title: 'Sa 05.12.', ...over }], pageText(HTML), pageMarkup(HTML, BASE), TZ, BASE)[0]; // a title no link carries
  assert.equal(lone({ image: 'https://club.example/logo.svg' }).image, undefined); // not offered as a picture
  assert.equal(lone({ image: 'https://tickets.example/t/1' }).image, undefined); // a link is not a picture
  assert.equal(one({ ageMin: 18 }).ageMin, 18);
  assert.equal(one({ free: true }).isFree, undefined); // no such word on this page
});

test('"frei" is not read out of "Freitag"', () => {
  const read = { title: 'Lesung', date: '2026-12-11', quote: 'Freitag 11.12. Lesung', free: true };
  assert.equal(readFacts([read], 'Freitag 11.12. Lesung', '', TZ, BASE)[0].isFree, undefined);
  assert.equal(readFacts([read], 'Freitag 11.12. Lesung, freier Eintritt', '', TZ, BASE)[0].isFree, true);
});

test('detailFacts: checked like a listing, plus the ages it suits', () => {
  const d = (over: object) => detailFacts(over, pageText(HTML), pageMarkup(HTML, BASE), BASE);
  assert.deepEqual(d({ ageMin: 18, priceMin: 8, ticketUrl: 'https://tickets.example/t/1', image: 'https://club.example/img/techno.jpg', fitAgeMin: 18, fitAgeMax: 30 }), {
    ticketUrl: 'https://tickets.example/t/1',
    isFree: false,
    priceMin: 800,
    priceMax: 800,
    ageMin: 18,
    image: 'https://club.example/img/techno.jpg',
    fitAgeMin: 18,
    fitAgeMax: 30,
  });
  assert.deepEqual(d({ ageMin: 16, fitAgeMin: 40, fitAgeMax: 20 }), {}); // no 16 on the page; a range upside down
  assert.deepEqual(detailFacts({ fitAgeMin: 30, ageMin: 18 }, '', '', ''), { fitAgeMin: 30, fitAgeMax: undefined }); // no page: the judgement only
  assert.deepEqual(detailFacts({ categories: ['party', 'rave', 'music', 'quiz', 'culture'] }, '', '', '').categories, ['party', 'music', 'quiz']); // ours, at most 3, also without a page
});

test('readFacts: what the model leaves out, code finds by the title', () => {
  const read = { title: 'Techno Keller', date: '2026-12-05', time: '22:00', quote: 'Sa 05.12. 22 Uhr' };
  const one = (html: string, over: object = {}) => readFacts([{ ...read, ...over }], pageText(html), pageMarkup(html, BASE), TZ, BASE)[0];
  const got = one(HTML); // the picture sits inside the link whose text is the title
  assert.equal(got.url, 'https://club.example/e/techno?a=1&b=2');
  assert.equal(got.image, 'https://club.example/img/techno.jpg');
  // picture and title in two links: the picture is found by its description
  const two = one('<a href="/e/1"><img src="/1.jpg" alt="Techno Keller"></a> <a href="/e/1">Techno Keller</a> Sa 05.12. 22 Uhr <a href="/e/1">Tickets</a>', { ticketUrl: '/e/1' });
  assert.deepEqual([two.url, two.image, two.ticketUrl], ['https://club.example/e/1', 'https://club.example/1.jpg', undefined]); // "Tickets" to the event's own page is no ticket link
  assert.equal(one('<p>Techno Keller Sa 05.12. 22 Uhr</p><a href="/x">Anderes</a>').url, undefined);
});

test('backed: brackets in a quote, and a day heading quoted with the hour of the event', () => {
  const page = '<h2>Mi. 02.12.2026</h2><p>Tür 19:00</p><p>20:00 Uhr Loriot Abend</p><h2>Do. 03.12.2026</h2><p>21:00 Uhr Jazz Session</p>';
  const text = pageText(page);
  assert.equal(backed({ title: 'Loriot Abend', date: '2026-12-02', time: '20:00', quote: '20:00 Uhr [ Loriot Abend ]' }, text), false); // no day in it
  assert.equal(backed({ title: 'Loriot Abend', date: '2026-12-02', time: '20:00', quote: 'Mi. 02.12.2026 [ 20:00 Uhr Loriot Abend ]' }, text), true);
  assert.equal(backed({ title: 'Jazz Session', date: '2026-12-03', time: '21:00', quote: 'Do. 03.12.2026 21:00 Uhr' }, text), true);
  assert.equal(backed({ title: 'Loriot Abend', date: '2026-12-03', time: '20:00', quote: 'Do. 03.12.2026 20:00 Uhr' }, text), false); // the hour stands before that day, not under it
  assert.equal(backed({ title: 'Jazz Session', date: '2026-12-04', time: '21:00', quote: 'Fr. 04.12.2026 21:00 Uhr' }, text), false); // a day the page does not have
});

test('readFacts: two showings on one day are two events, the earliest keeps the plain handle', () => {
  const html = '<p>02.12.2026 10:00 Uhr Der Feuervogel</p><p>02.12.2026 13:00 Uhr Der Feuervogel</p>';
  const read = (time: string) => ({ title: 'Der Feuervogel', date: '2026-12-02', time, quote: `02.12.2026 ${time} Uhr` });
  const facts = uniqueFacts(readFacts([read('13:00'), read('10:00'), read('10:00')], pageText(html), pageMarkup(html, 'https://t.example/'), 'Europe/Berlin', 'https://t.example/'));
  assert.equal(facts.length, 2);
  assert.equal(facts[0].key, 'derfeuervogel|2026-12-02');
  assert.notEqual(facts[1].key, facts[0].key);
});

test('backed: a title the page shows cut off counts when a link spells it out', () => {
  const html = '<p>Do. 03.12.2026 20:00 Uhr <a href="/e/1" title="x">FLOWERS feat. Babett ...</a><img src="/a.jpg" alt="FLOWERS feat. Babett Niclas"></p>';
  const r = { title: 'FLOWERS feat. Babett Niclas', date: '2026-12-03', time: '20:00', quote: 'Do. 03.12.2026 20:00 Uhr' };
  assert.equal(backed(r, pageText(html)), false);
  assert.equal(backed(r, pageText(html), pageMarkup(html, 'https://w.example/')), true);
  assert.equal(backed({ ...r, title: 'FLOWERS feat. Someone Else' }, pageText(html), pageMarkup(html, 'https://w.example/')), false);
});

test('ownWords: a summary is a draft only in its own words, short, without links', () => {
  const page = 'Die Band aus Leipzig spielt am Samstag ihre neuen Songs zwischen Punk und Pop vor heimischem Publikum';
  assert.equal(ownWords('  Leipziger Band mit Punk-Pop.  ', page), 'Leipziger Band mit Punk-Pop.');
  assert.equal(ownWords('Die Band aus Leipzig spielt am Samstag ihre neuen Songs live.', page), undefined); // 8 words of the page
  assert.equal(ownWords('Mehr auf band.de', page), undefined);
  assert.equal(ownWords('x'.repeat(900), page), undefined);
  assert.equal(ownWords(null, page), undefined);
  assert.equal(ownWords('   ', page), undefined);
});

test('readFacts and detailFacts: the summary becomes the draft description, outside the check', () => {
  const read = { title: 'Techno Keller', date: '2026-12-05', time: '22:00', quote: 'Sa 05.12. 22 Uhr Techno Keller', summary: 'Eine lange Nacht mit harten Beats im Keller.' };
  assert.equal(readFacts([read], PAGE, PAGE, TZ, 'https://club.example/programm')[0].description, 'Eine lange Nacht mit harten Beats im Keller.');
  assert.equal(readFacts([{ ...read, summary: 'Siehe www.club.example' }], PAGE, PAGE, TZ, 'https://club.example/programm')[0].description, undefined); // the event stays
  assert.equal(detailFacts({ summary: 'Harte Beats im Keller.' }, pageText(HTML), pageMarkup(HTML, BASE), BASE).description, 'Harte Beats im Keller.');
  assert.equal(detailFacts({ summary: 'Harte Beats im Keller.' }, '', '', '').description, undefined); // no page: nothing to sum up
});

test('readFacts: the split of the title the model gives rides on the fact, the title and the key stay whole', () => {
  const read = { title: 'Techno Keller', date: '2026-12-05', time: '22:00', quote: 'Sa 05.12. 22 Uhr Techno Keller' };
  const one = (over: object) => readFacts([{ ...read, ...over }], PAGE, PAGE, TZ, 'https://club.example/programm')[0];
  const plain = one({});
  const cut = one({ name: 'Keller', subtitle: 'Techno' });
  assert.deepEqual([cut.title, cut.key, cut.name, cut.subtitle], [plain.title, plain.key, 'Keller', 'Techno']);
  assert.deepEqual([plain.name, plain.subtitle], [undefined, undefined]);
  assert.equal(one({ name: 'Keller', subtitle: 'Die beste Nacht' }).name, undefined); // words the title does not have
});

test('a hostile page costs no more than its length', () => {
  const start = Date.now();
  for (const s of ['![', '](', '[!', '[']) marks(s.repeat(50_000));
  jsonLdEvents(`<script type="application/ld+json">${JSON.stringify({ '@type': 'Event', name: 'Quiz', startDate: '2027-01-01T20:00', url: `https://${'.'.repeat(160_000)} x` })}</script>`, 'Europe/Berlin');
  assert.ok(Date.now() - start < 2000, `${Date.now() - start} ms`); // took over 30 s before
});
