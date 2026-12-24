/// <reference types="node" />
// Run: node --test convex/lib/reader.test.ts
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { pageText } from './extract.ts';
import { readPage } from './reader.ts';

const today = '2026-11-30';

test('readPage: code reads iCal and JSON-LD without the model', async () => {
  const ics = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nSUMMARY:Quiz\r\nDTSTART:20261205T200000\r\nEND:VEVENT\r\nEND:VCALENDAR';
  const a = await readPage(ics, 'https://bar.example/cal.ics', { today });
  assert.deepEqual([a.reader, a.facts.map((f) => f.title), a.hash], ['ical', ['Quiz'], undefined]);
  const ld = '<script type="application/ld+json">{"@type":"Event","name":"Techno","startDate":"2026-12-05T23:00"}</script>';
  const b = await readPage(ld, 'https://club.example/', { today });
  assert.deepEqual([b.reader, b.facts.map((f) => f.title), b.hash], ['jsonld', ['Techno'], undefined]);
});

test('readPage: an unchanged page with the same brief is not sent to the model', async () => {
  const html = '<p>Sa 5. Dezember 22 Uhr Karaoke</p>';
  // The hash is the reader's version, the brief and the text: changing its shape would read every page once more.
  const hash = createHash('sha256').update(`v8:EDITORS' NOTES about this page (from us, follow them):\nnur Partys${pageText(html)}`).digest('hex');
  const r = await readPage(html, 'https://bar.example/', { today, notes: 'nur Partys', last: hash });
  assert.deepEqual([r.reader, r.unchanged, r.facts, r.hash], ['llm', true, [], hash]);
});

test('readPage: only the memory of its own source has a page read again', async () => {
  const html = '<p>Sa 5. Dezember 22 Uhr Karaoke</p>';
  const hash = (own: string) => createHash('sha256').update(`v8:${own}${pageText(html)}`).digest('hex');
  const read = (key: string, last: string) => readPage(html, 'https://bar.example/', { today, last, memory: { rules: 'RULES', seen: 'SEEN', key } });
  assert.equal((await read('', hash(''))).unchanged, true); // rules for everywhere: the hash of a page without any
  assert.equal((await read('- Hier.', hash('- Hier.'))).unchanged, true);
  await assert.rejects(read('- Hier.', hash('')), /no key/); // a new rule here: the model is asked
});
