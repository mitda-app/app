/// <reference types="node" />
// Run: node --test convex/lib/recapCsv.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { exportTable, monthsOf, toCsv, toHtml, type ExportLabels, type ExportRow } from './recapCsv.ts';

const labels: ExportLabels = {
  title: 'mitda: Einlösungen',
  place: 'Place',
  month: 'Monat',
  groups: 'Gruppen',
  people: 'Leute',
  weeknights: 'Gruppen Mo.–Do.',
  trials: 'Probeläufe (nicht mitgezählt)',
  struck: 'Stimmt nicht (nicht mitgezählt)',
  columns: { date: 'Datum', time: 'Uhrzeit', night: 'Abend', site: 'Place', deal: 'Deal', tier: 'Stufe', groupSize: 'Gruppengröße', perk: 'Vorteil', trial: 'Probelauf', struck: 'Stimmt nicht' },
  yes: 'ja',
  deletedDeal: 'Gelöschter Deal',
  monthName: (m) => (m === '2026-12' ? 'Dezember 2026' : m),
  weekday: (d) => ['Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.', 'So.'][d - 1],
  german: true,
};
const row = (at: string, day: string, rest: Partial<ExportRow> = {}): ExportRow => ({ at: Date.parse(at), day, place: 'Weltecho', deal: 'Runde aufs Haus', tier: 'ab 4 Personen', groupSize: 4, perk: 'Eine Runde Pfeffi', trial: false, struck: false, ...rest });
const data = {
  venue: 'Weltecho',
  month: '2026-12',
  timezone: 'Europe/Berlin',
  several: false,
  rows: [
    // Saturday 00:30 still belongs to Friday night.
    row('2026-12-04T23:30:00Z', '2026-12-04', { groupSize: 6 }),
    row('2026-12-02T19:05:00Z', '2026-12-02'),
    row('2026-12-03T20:00:00Z', '2026-12-03', { trial: true }),
    row('2026-12-07T21:15:00Z', '2026-12-07', { deal: null, tier: null, perk: '=2+3; "frei"' }),
    row('2026-12-08T21:15:00Z', '2026-12-08', { struck: true }),
  ],
};

test('the header block counts as the recap does: trials listed apart, weeknights are Mon–Thu', () => {
  const t = exportTable(data, labels);
  assert.deepEqual(t.head, [
    ['Place', 'Weltecho'],
    ['Monat', 'Dezember 2026'],
    ['Gruppen', '3'],
    ['Leute', '14'],
    ['Gruppen Mo.–Do.', '2'],
    ['Probeläufe (nicht mitgezählt)', '1'],
    ['Stimmt nicht (nicht mitgezählt)', '1'],
  ]);
});

test('rows are oldest first, in the city’s time, with the night they count for and the trial marked', () => {
  const t = exportTable(data, labels);
  assert.deepEqual(t.columns, ['Datum', 'Uhrzeit', 'Abend', 'Deal', 'Stufe', 'Gruppengröße', 'Vorteil', 'Probelauf', 'Stimmt nicht']);
  assert.deepEqual(t.body[0], ['02.12.2026', '20:05', 'Mi.', 'Runde aufs Haus', 'ab 4 Personen', '4', 'Eine Runde Pfeffi', '', '']);
  assert.deepEqual(t.body[1].slice(0, 3).concat(t.body[1].slice(-2, -1)), ['03.12.2026', '21:00', 'Do.', 'ja']);
  assert.deepEqual(t.body[2].slice(0, 3), ['05.12.2026', '00:30', 'Fr.']);
  assert.equal(t.body[3][3], 'Gelöschter Deal');
});

test('English dates are ISO, and a venue with several Places names each row’s', () => {
  const t = exportTable({ ...data, several: true }, { ...labels, german: false });
  assert.equal(t.body[0][0], '2026-12-02');
  assert.equal(t.columns[3], 'Place');
  assert.equal(t.body[0][3], 'Weltecho');
});

test('the CSV opens in a German Excel: BOM, semicolons, CRLF, quoted cells, no formulas', () => {
  const csv = toCsv(exportTable(data, labels));
  assert.equal(csv.charCodeAt(0), 0xfeff);
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines[0], 'mitda: Einlösungen');
  assert.equal(lines[1], 'Place;Weltecho');
  assert.equal(lines[8], '');
  assert.equal(lines[9], 'Datum;Uhrzeit;Abend;Deal;Stufe;Gruppengröße;Vorteil;Probelauf;Stimmt nicht');
  assert.equal(lines[13], `07.12.2026;22:15;Mo.;Gelöschter Deal;;4;"'=2+3; ""frei""";;`);
  assert.equal(lines.at(-1), '');
  assert.ok(!csv.slice(1).replace(/\r\n/g, '').includes('\n'));
});

test('an English file splits on the comma, as an English Excel does, and quotes cells that hold one', () => {
  const csv = toCsv(exportTable({ ...data, venue: 'Fuchsbau, Club' }, { ...labels, german: false }));
  assert.equal(csv.charCodeAt(0), 0xfeff);
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines[1], 'Place,"Fuchsbau, Club"');
  assert.equal(lines[9], 'Datum,Uhrzeit,Abend,Deal,Stufe,Gruppengröße,Vorteil,Probelauf,Stimmt nicht');
  assert.equal(lines[10], '2026-12-02,20:05,Mi.,Runde aufs Haus,ab 4 Personen,4,Eine Runde Pfeffi,,');
  // A semicolon is plain text there; the cell is quoted for its quotation marks.
  assert.equal(lines[13], `2026-12-07,22:15,Mo.,Gelöschter Deal,,4,"'=2+3; ""frei""",,`);
});

test('a German cell with a comma stays unquoted, one with a semicolon is quoted', () => {
  const second = (venue: string) => toCsv(exportTable({ ...data, venue }, labels)).slice(1).split('\r\n')[1];
  assert.equal(second('Fuchsbau, Club; Keller'), 'Place;"Fuchsbau, Club; Keller"');
  assert.equal(second('Fuchsbau, Club'), 'Place;Fuchsbau, Club');
});

test('the print page escapes what a venue typed', () => {
  const html = toHtml(exportTable({ ...data, venue: 'A <b> & B' }, labels));
  assert.ok(html.includes('A &lt;b&gt; &amp; B'));
  assert.ok(!html.includes('<b>'));
});

test('months with groups, newest first', () => {
  assert.deepEqual(monthsOf([{ day: '2026-11-30', groupSize: 4 }, { day: '2026-12-01', groupSize: 5 }, { day: '2026-12-02', groupSize: 2 }]), [
    { month: '2026-12', groups: 2, people: 7 },
    { month: '2026-11', groups: 1, people: 4 },
  ]);
});
