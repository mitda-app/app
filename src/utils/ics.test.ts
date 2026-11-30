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
  assert.ok(ics.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n'));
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
