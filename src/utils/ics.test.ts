/// <reference types="node" />
// Run: node --test src/utils/ics.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { icsFor, notesFor } from './ics.ts';

const entry = {
  id: 'k57abc',
  title: 'Jazz; Funk, Soul\nund mehr \\ live',
  // 27.11.2026 20:00 in Chemnitz (CET) = 19:00 UTC
  startsAt: Date.UTC(2026, 10, 27, 19, 0),
  endsAt: Date.UTC(2026, 10, 27, 22, 0),
  location: 'Weltecho, Annaberger Str. 24, 09111 Chemnitz',
  url: 'https://mitda.de/e/k57abc',
};
const stamp = Date.UTC(2026, 10, 26, 8, 5, 9);

test('one event with UTC times and CRLF line ends', () => {
  const ics = icsFor(entry, stamp);
  assert.ok(ics.endsWith('END:VALARM\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n'));
  // No bare line feed anywhere.
  assert.ok(!/(^|[^\r])\n/.test(ics));
  const lines = ics.split('\r\n');
  assert.equal(lines[0], 'BEGIN:VCALENDAR');
  assert.ok(lines.includes('VERSION:2.0'));
  assert.ok(lines.includes('DTSTAMP:20261126T080509Z'));
  assert.ok(lines.includes('DTSTART:20261127T190000Z'));
  assert.ok(lines.includes('DTEND:20261127T220000Z'));
  assert.ok(lines.includes('URL:https://mitda.de/e/k57abc'));
  assert.ok(lines.includes('DESCRIPTION:https://mitda.de/e/k57abc'));
});

test('text is escaped: backslash, semicolon, comma, line break', () => {
  const lines = icsFor(entry, stamp).split('\r\n');
  assert.ok(lines.includes('SUMMARY:Jazz\\; Funk\\, Soul\\nund mehr \\\\ live'));
  assert.ok(lines.includes('LOCATION:Weltecho\\, Annaberger Str. 24\\, 09111 Chemnitz'));
});

test('the UID is the event, whenever it is downloaded', () => {
  const uid = (s: string) => s.split('\r\n').find((l) => l.startsWith('UID:'));
  assert.equal(uid(icsFor(entry, stamp)), 'UID:k57abc@mitda.de');
  assert.equal(uid(icsFor({ ...entry, title: 'Neu', startsAt: entry.startsAt + 3600_000 }, stamp + 1)), 'UID:k57abc@mitda.de');
});

test('one reminder two hours before, inside the event', () => {
  const lines = icsFor(entry, stamp).split('\r\n');
  const [from, to] = [lines.indexOf('BEGIN:VALARM'), lines.indexOf('END:VALARM')];
  assert.ok(lines.indexOf('BEGIN:VEVENT') < from && to < lines.indexOf('END:VEVENT'));
  assert.deepEqual(lines.slice(from + 1, to), ['ACTION:DISPLAY', 'DESCRIPTION:Jazz\\; Funk\\, Soul\\nund mehr \\\\ live', 'TRIGGER:-PT120M']);
  assert.equal(lines.filter((l) => l === 'BEGIN:VALARM').length, 1);
});

test('an evening plan: one entry from the first stop to the last, the stops in the notes before the plan link', () => {
  const evening = {
    id: 'tok123',
    title: 'Aaltra → Lienau’s Pub',
    startsAt: entry.startsAt,
    endsAt: entry.endsAt + 3600_000,
    location: 'Aaltra, Hainstr. 1',
    url: 'https://mitda.de/v/tok123',
    description: '20:00 Aaltra\n21:30 Lienau’s Pub',
  };
  const lines = icsFor(evening, stamp).split('\r\n');
  assert.ok(lines.includes('DTSTART:20261127T190000Z'));
  assert.ok(lines.includes('DTEND:20261127T230000Z'));
  assert.ok(lines.includes('LOCATION:Aaltra\\, Hainstr. 1'));
  assert.ok(lines.includes('DESCRIPTION:20:00 Aaltra\\n21:30 Lienau’s Pub\\n\\nhttps://mitda.de/v/tok123'));
  assert.equal(lines.filter((l) => l === 'BEGIN:VEVENT').length, 1);
});

test('no place, no LOCATION line', () => {
  assert.ok(!icsFor({ ...entry, location: undefined }, stamp).includes('LOCATION'));
});

test('the description goes first in the notes, clipped, a blank line before the link', () => {
  const lines = icsFor({ ...entry, description: 'Live, laut; gut' }, stamp).split('\r\n');
  assert.ok(lines.includes('DESCRIPTION:Live\\, laut\\; gut\\n\\nhttps://mitda.de/e/k57abc'));
  const notes = notesFor({ url: entry.url, description: 'Wort '.repeat(300) });
  assert.ok(notes.endsWith('…\n\nhttps://mitda.de/e/k57abc'));
  assert.ok(notes.length <= 600 + 2 + entry.url.length);
});
