/// <reference types="node" />
// Run: node --test convex/lib/maps.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PLACE_CATEGORIES } from './categories.ts';
import { fullAddress, holidayWeek, isMinor, listItem, mapsCategory, mapsLinkParts, mapsWeek, osmHoursOf, panelProblems, panelTimes, placeKind, SEARCH_WORDS, SEARCHES, searchPlan, searchProblems, TOWN_WORDS, TOWNS_PER_DAY, townsOfDay } from './maps.ts';
import { CITY_TZ, DAY, HOUR, wallClock } from './time.ts';

const item = (lines: string[]) => ({ key: '0x1:0x2', name: 'X', lat: 50.8, lng: 12.9, lines });

test('a list entry as Maps shows it (2026-12-17)', () => {
  assert.deepEqual(listItem(item(['4,5(958)', 'Irish Pub ·  · Brückenstraße 17/Terminal 3 / Stadthalle', 'Irish Pub mit Whiskey und Livemusik', 'Geöffnet · Schließt um 00:00'])), {
    label: 'Irish Pub',
    address: 'Brückenstraße 17/Terminal 3 / Stadthalle',
    rating: 4.5,
    ratings: 958,
    closed: false,
  });
  assert.deepEqual(listItem(item(['4,1(88)', 'Bar · 10–20 € · Hartmannstraße 7d', 'Dauerhaft geschlossen'])), { label: 'Bar', address: 'Hartmannstraße 7d', rating: 4.1, ratings: 88, closed: true, priceLevel: 2 });
  for (const [said, level] of [['1–10 €', 1], ['€€', 2], ['20–30 €', 2], ['30–40 €', 3], ['Mehr als 100 €', 3], ['', undefined]] as const) assert.equal(listItem(item(['4,1(88)', `Bar · ${said} · Weg 7`])).priceLevel, level);
  assert.deepEqual(listItem(item(['Kino', 'Geschlossen · Öffnet Fr um 18:00'])), { label: undefined, address: undefined, ratings: undefined, closed: false });
  // Without a street the label stands alone (2026-12-25).
  assert.deepEqual(listItem(item(['4,5(2.445)', 'Öffentlicher Park', 'Rund um die Uhr geöffnet'])), { label: 'Öffentlicher Park', address: undefined, rating: 4.5, ratings: 2445, closed: false });
  assert.deepEqual(listItem(item(['Keine Rezensionen', 'Park'])), { label: 'Park', address: undefined, ratings: 0, closed: false });
  assert.equal(listItem(item(['4,5(846)', '4-Sterne-Hotel', '120 €'])).label, undefined);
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
    // Seen in the lists of 2026-12-25.
    ['Coffeeshop', 'cafe'], ['Eisdiele', 'cafe'], ['Öffentlicher Park', 'park'], ['Zoo', 'park'], ['Opernhaus', 'theater'], ['Kabarettklub', 'theater'], ['Eissporthalle', 'sport'], ['Kongresszentrum', 'venue'], ['Jazz-Club', 'venue'],
    ['Automobilclub', undefined], ['Skiclub', undefined], ['Tauchclub', undefined], ['Cannabis-Club', undefined], ['Tanzclub', undefined], ['Stripklub', undefined],
    ['Veranstaltungsplaner', undefined], ['Veranstaltungstechnik-Dienstleistung', undefined], ['Shishaladen', undefined], ['Kostenloser Parkplatz', undefined],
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

test('every kind a place can be is searched for, by a word of its own', () => {
  for (const kind of PLACE_CATEGORIES) assert.ok(SEARCHES[kind]?.length, kind);
  assert.equal(new Set(SEARCH_WORDS).size, SEARCH_WORDS.length);
});

test('a kind we no longer have is none', () => {
  assert.deepEqual(['bar', 'food', 'activity', undefined].map(placeKind), ['bar', undefined, undefined, undefined]);
});

test('a park of three ratings is left out, a new bar is not', () => {
  assert.equal(isMinor('park', 3), true);
  assert.equal(isMinor('park', 885), false);
  assert.equal(isMinor('bar', 0), false);
  assert.equal(isMinor('park', undefined), false); // Google writes it another way now: rather too many than none
});

test('several tables of hours: only the first, also for a day it leaves open', () => {
  // Peter Pane on 2026-12-25: its own hours, then the kitchen's, delivery's …
  const holiday = (d: string, v: string) => `${d},${v},Öffnungszeiten an Feiertagen, Öffnungszeiten kopieren`;
  const week = [holiday('Freitag (Erster Weihnachtstag)', 'Geschlossen'), ...['Samstag', 'Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag'].map((d) => row(d, '12:00 bis 22:30'))];
  const kitchen = ['Freitag', 'Samstag', 'Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag'].map((d) => row(d, '12:00 bis 17:00'));
  const got = mapsWeek([...week, ...kitchen]);
  assert.deepEqual(got?.unset, [4]);
  assert.deepEqual(got?.week[0], [{ from: 720, to: 1350 }]);
  assert.equal(holidayWeek(week), true);
  assert.equal(holidayWeek(kitchen), false);
});

test('what was wrong with a read, in words', () => {
  const all = Object.fromEntries(PLACE_CATEGORIES.map((c) => [c, 3]));
  const ok = SEARCH_WORDS.map((q) => ({ q, found: 60, kept: 40 }));
  const but = (q: string, over: object) => ok.map((s) => (s.q === q ? { ...s, ...over } : s));
  assert.deepEqual(searchProblems(ok, all, ok), []);
  assert.deepEqual(searchProblems(but('Bar', { cut: 'limited' }), all, ok), []); // Google's own limit is no fault
  assert.deepEqual(searchProblems(but('Bar', { cut: 'stuck' }), all, ok), ['Liste nicht zu Ende geladen: „Bar“.']);
  assert.deepEqual(searchProblems(but('Bar', { found: 20 }), all, ok), ['Viel weniger Treffer als beim letzten Mal: „Bar“.']);
  assert.deepEqual(searchProblems(ok, { ...all, shisha: 0 }, ok), ['Kein einziger Place für: Shisha.']);
  assert.deepEqual(searchProblems(but('Shisha Bar', { found: 0, error: 'x' }), { ...all, shisha: 0 }, ok), ['Suche fehlgeschlagen: „Shisha Bar“.']);
});

test('what was wrong with a round of panels, in words', () => {
  const round = { round: 1, read: 60, lost: 2, failed: 0, hours: 40, website: 50, phone: 50, photos: 55, address: 60, names: [] };
  assert.deepEqual(panelProblems(round), []);
  assert.deepEqual(panelProblems({ ...round, hours: 0 }), ['Bei 60 Places fehlte überall: Öffnungszeiten. Vielleicht hat Google die Seite umgebaut.']);
  assert.deepEqual(panelProblems({ ...round, read: 3, hours: 0 }), []);
  assert.deepEqual(panelProblems({ ...round, failed: 40 }), ['40 von 102 Places ließen sich nicht lesen.']);
});

test('the towns of the region take turns, the city is searched every day (2026-12-27)', () => {
  const towns = ['Zschopau', 'Augustusburg', 'Flöha', 'Mittweida', 'Oederan'].map((name, i) => ({ name, lat: 50 + i, lng: 13 }));
  const days = Array.from({ length: 5 }, (_, d) => townsOfDay(towns, d * DAY + 12 * HOUR).map((t) => t.name));
  for (const day of days) assert.equal(day.length, TOWNS_PER_DAY);
  assert.deepEqual(days[0], ['Augustusburg', 'Flöha']); // in order of name
  assert.deepEqual(new Set(days.flat()), new Set(towns.map((t) => t.name))); // every town within a few days
  assert.deepEqual(townsOfDay([towns[0]], 0), [towns[0]]); // one town: no double search
  assert.deepEqual(townsOfDay([], 0), []);

  const plan = searchPlan({ lat: 50.83, lng: 12.92 }, towns, 0);
  assert.equal(plan.length, SEARCH_WORDS.length + TOWNS_PER_DAY * TOWN_WORDS.length);
  assert.equal(TOWN_WORDS.length, Object.keys(SEARCHES).length); // one word per kind
  assert.deepEqual(plan.at(-1), { q: `${TOWN_WORDS.at(-1)} · Flöha`, word: TOWN_WORDS.at(-1), lat: 52, lng: 13, radius: 4000 });
  assert.equal(searchPlan({ lat: 50.83, lng: 12.92 }, [], 0).length, SEARCH_WORDS.length);
});
