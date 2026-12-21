/// <reference types="node" />
// Run: node --test convex/lib/maps.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fullAddress, listItem, mapsCategory, mapsLinkParts, mapsWeek, osmHoursOf, panelTimes } from './maps.ts';
import { CITY_TZ, wallClock } from './time.ts';

const item = (lines: string[]) => ({ key: '0x1:0x2', name: 'X', lat: 50.8, lng: 12.9, lines });

test('a list entry as Maps shows it (2026-12-17)', () => {
  assert.deepEqual(listItem(item(['4,5(958)', 'Irish Pub ·  · Brückenstraße 17/Terminal 3 / Stadthalle', 'Irish Pub mit Whiskey und Livemusik', 'Geöffnet · Schließt um 00:00'])), {
    label: 'Irish Pub',
    address: 'Brückenstraße 17/Terminal 3 / Stadthalle',
    closed: false,
  });
  assert.deepEqual(listItem(item(['4,1(88)', 'Bar · 10–20 € · Hartmannstraße 7d', 'Dauerhaft geschlossen'])), { label: 'Bar', address: 'Hartmannstraße 7d', closed: true });
  assert.deepEqual(listItem(item(['Kino', 'Geschlossen · Öffnet Fr um 18:00'])), { label: undefined, address: undefined, closed: false });
});

test("Google's categories as ours", () => {
  const cases: [string, string | undefined][] = [
    ['Irish Pub', 'pub'], ['Cocktailbar', 'bar'], ['Shisha-Bar', 'shisha'], ['Bar', 'bar'], ['Kneipe', 'pub'], ['Sportsbar', 'pub'],
    ['Diskothek', 'club'], ['Nachtclub', 'club'], ['Biergarten', 'beergarden'], ['Café', 'cafe'], ['Kino', 'film'],
    ['Kulturzentrum', 'culture'], ['Theater', 'theater'], ['Kunstmuseum', 'museum'], ['Veranstaltungshalle', 'venue'],
    ['Italienisches Restaurant', 'restaurant'], ['Döner-Imbiss', 'snack'], ['Burger-Restaurant', 'snack'],
    ['Kletterhalle', 'sport'], ['Klettern', 'sport'], ['Hallenschwimmbad', 'sport'], ['Stadtpark', 'park'],
    ['Escape-Room-Zentrum', 'play'], ['Freizeitzentrum', 'play'], ['Freizeitpark', 'play'], ['Indoorspielplatz', 'play'], ['Lasergamezentrum', 'play'],
    ['Bowlingbahn', 'play'], ['Minigolfplatz', 'play'], ['Go-Kart-Bahn', 'play'], ['Billardhalle', 'play'],
    ['Parkhaus', undefined], ['Spielplatz', undefined], ['Spielhalle', undefined], ['Kegelverein', undefined], ['Bowlingklub', undefined], ['Einkaufszentrum', undefined],
    ['Hotel', undefined], ['Supermarkt', undefined], ['Barbier', undefined],
  ];
  for (const [label, kind] of cases) assert.equal(mapsCategory(label), kind, label);
});

const h = (from: number, to: number) => ({ from: from * 60, to: to * 60 });
const row = (day: string, value: string) => `${day},${value}, Öffnungszeiten kopieren`;

test('a full week as the panel shows it (seen on Brauclub, 2026-12-17)', () => {
  const rows = [
    row('Donnerstag', 'Geschlossen'),
    row('Freitag', '23:00 bis 05:00'),
    row('Samstag', '23:00 bis 05:00'),
    row('Sonntag', 'Geschlossen'),
    row('Montag', 'Geschlossen'),
    row('Dienstag', '11:30 bis 14:00, 17:00 bis 22:30'),
    row('Mittwoch', '24 Stunden geöffnet'),
    'Adresse kopieren',
  ];
  assert.deepEqual(mapsWeek(rows), { week: [[], [{ from: 690, to: 840 }, { from: 1020, to: 1350 }], [{ from: 0, to: 0 }], [], [h(23, 5)], [h(23, 5)], []] });
});

test('a day with a holiday note or unreadable hours is unset, not closed', () => {
  const rows = ['Montag', 'Dienstag', 'Mittwoch', 'Freitag', 'Samstag', 'Sonntag'].map((d) => row(d, '18:00 bis 24:00'));
  rows.push(row('Donnerstag (Heiligabend)', '10:00 bis 14:00'));
  const got = mapsWeek(rows);
  assert.deepEqual(got?.unset, [3]);
  assert.deepEqual(got?.week[0], [{ from: 1080, to: 0 }]);
  assert.deepEqual(mapsWeek([...rows.slice(0, 5), row('Sonntag', 'Nach Vereinbarung')])?.unset, [3, 6]); // Donnerstag missing, Sonntag unreadable
});

test('a holiday row that only warns the hours may differ shows the usual hours', () => {
  // Brauclub's panel on 2026-12-21, as scripts/maps-browser.mjs reports it.
  const rows = [
    'Montag,Geschlossen, Öffnungszeiten kopieren',
    'Dienstag,Geschlossen, Öffnungszeiten kopieren',
    'Mittwoch,Geschlossen, Öffnungszeiten kopieren',
    'Donnerstag (Heiligabend),Geschlossen,Die Öffnungszeiten können abweichen., Öffnungszeiten kopieren',
    'Freitag (Erster Weihnachtstag),23:00 bis 05:00,Die Öffnungszeiten können abweichen., Öffnungszeiten kopieren',
    'Samstag (Zweiter Weihnachtstag),23:00 bis 05:00,Die Öffnungszeiten können abweichen., Öffnungszeiten kopieren',
    'Sonntag,Geschlossen, Öffnungszeiten kopieren',
  ];
  assert.deepEqual(mapsWeek(rows), { week: [[], [], [], [], [h(23, 5)], [h(23, 5)], []] });
});

test('too little to go on: nothing', () => {
  assert.equal(mapsWeek([row('Donnerstag', 'Geschlossen')]), null);
  assert.equal(mapsWeek([]), null);
  assert.equal(mapsWeek(['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'].map((d) => row(d, '25:00 bis 26:00'))), null);
});

test('a week as OpenStreetMap writes it', () => {
  const h = (from: number, to: number) => ({ from: from * 60, to: to * 60 });
  assert.equal(osmHoursOf([[], [], [], [], [h(23, 5)], [h(23, 5)], []]), 'Mo-Th off; Fr,Sa 23:00-05:00; Su off');
  assert.equal(osmHoursOf([[], [], [], [], [h(23, 5)], [h(23, 5)], []], [3]), 'Mo-We off; Th unknown; Fr,Sa 23:00-05:00; Su off');
  assert.equal(osmHoursOf([[h(18, 0)], [{ from: 690, to: 840 }, h(17, 22)], [], [], [], [], [{ from: 0, to: 0 }]]), 'Mo 18:00-24:00; Tu 11:30-14:00,17:00-22:00; We-Sa off; Su 00:00-24:00');
});

test('the town from the Plus Code instead of the district', () => {
  assert.equal(fullAddress('Annaberger Str. 73, 09111 Altchemnitz', 'RWHC+94 Chemnitz'), 'Annaberger Str. 73, 09111 Chemnitz');
  assert.equal(fullAddress('Markt 1, 09337 Hohenstein-Ernstthal', 'Q6V2+3C Hohenstein-Ernstthal, Sachsen'), 'Markt 1, 09337 Hohenstein-Ernstthal');
  assert.equal(fullAddress('Neumarkt 2, 09111 Zentrum', undefined), 'Neumarkt 2, 09111 Zentrum');
  assert.equal(fullAddress('Neumarkt 2', 'RWMC+8C Chemnitz'), 'Neumarkt 2');
  assert.equal(fullAddress(undefined, 'RWMC+8C Chemnitz'), undefined);
});

test('panelTimes reads the panels from 14:00, Berlin, at most a minute apart', () => {
  const hour = (ms: number) => wallClock(ms, CITY_TZ).h;
  const morning = Date.UTC(2026, 11, 18, 9, 35); // 10:35 in Berlin
  const times = panelTimes(250, morning, 25_000, () => 0.5);
  assert.equal(hour(times[0]), 14);
  assert.equal(hour(times[249]), 18); // 250 a minute apart: done a little after 18:00, not at 23:00
  const few = panelTimes(10, morning, 25_000, () => 0);
  assert.equal(few[9] - few[0], 9 * 60_000);
  assert.ok(times.every((t, i) => i === 0 || t > times[i - 1]));
  const late = panelTimes(2, Date.UTC(2026, 11, 18, 21, 30), 25_000, () => 0); // 22:30: tomorrow's window
  assert.equal(wallClock(late[0], CITY_TZ).d, 19);
  assert.equal(hour(late[0]), 14);
  const tight = panelTimes(3, Date.UTC(2026, 11, 18, 13, 0), 25_000, () => 0); // 14:00, inside: from now
  assert.equal(tight[0], Date.UTC(2026, 11, 18, 13, 0));
});

test('a Maps link: name, pin and id; anything else is none', () => {
  const href = 'https://www.google.com/maps/place/Brauclub+Chemnitz/@50.8301,12.9188,17z/data=!3m1!4b1!4m6!3m5!1s0x47a7470c3e2a1b2f:0x8d66a1b2c3d4e5f6!8m2!3d50.8305!4d12.9201!16s';
  assert.deepEqual(mapsLinkParts(href), { name: 'Brauclub Chemnitz', at: { lat: 50.8305, lng: 12.9201 }, key: '0x47a7470c3e2a1b2f:0x8d66a1b2c3d4e5f6' });
  assert.deepEqual(mapsLinkParts(`https://consent.google.com/ml?continue=${encodeURIComponent(href)}`)?.name, 'Brauclub Chemnitz');
  assert.deepEqual(mapsLinkParts('https://www.google.de/maps/place/Caf%C3%A9+Moskau/@50.1,12.2,15z'), { name: 'Café Moskau', at: { lat: 50.1, lng: 12.2 } });
  assert.equal(mapsLinkParts('https://www.google.com/maps/@50.1,12.2,15z'), null); // a map, no place
  assert.equal(mapsLinkParts('https://brauclub.de/maps/place/x'), null);
  assert.equal(mapsLinkParts('not a link'), null);
});
