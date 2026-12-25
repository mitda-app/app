/// <reference types="node" />
// Run: node --test convex/lib/description.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkDescription, copiedFrom, hasLink, MAX_DESCRIPTION } from './description.ts';

test('descriptions: paragraphs kept, spaces squeezed, blank = unset', () => {
  assert.equal(checkDescription('  Live  Jazz\r\n\r\n\r\n\r\nim   Keller  '), 'Live Jazz\n\nim Keller');
  assert.equal(checkDescription('a\nb'), 'a\nb');
  assert.equal(checkDescription('   \n '), undefined);
  assert.equal(checkDescription(undefined), undefined);
  assert.equal(checkDescription('x'.repeat(MAX_DESCRIPTION))?.length, MAX_DESCRIPTION);
  assert.throws(() => checkDescription('x'.repeat(MAX_DESCRIPTION + 1)), /bad description/);
});

test('descriptions: no links', () => {
  for (const bad of ['Mehr auf https://x.de', 'www.club.de', 'Tickets: club.com', 'Infos bei bit.ly/abc'])
    assert.throws(() => checkDescription(bad), /description link/, bad);
  for (const ok of ['Einlass 19.30 Uhr, Eintritt 5 €.', 'Mit Dr. Jazz u.a. am Klavier', 'Ende ca. 2 Uhr'])
    assert.equal(checkDescription(ok), ok);
});

test('copiedFrom: a run of 8 words from the source is a copy', () => {
  const source = 'Die Band aus Leipzig spielt am Freitag ihr neues Album live im Atomino vor Publikum';
  assert.equal(copiedFrom('Am Freitag: die Band aus Leipzig spielt am Freitag ihr neues Album live.', source), true);
  assert.equal(copiedFrom('Eine Leipziger Band stellt im Atomino ihr neues Album vor.', source), false);
  assert.equal(copiedFrom('anything at all here', 'too short'), false);
});

test('hasLink: whatever a mail program would make clickable', () => {
  for (const s of ['evil.xyz', 'casino.cc', 't.me/x', 'Konto gesperrt: mitda-login.de', 'https://a.b']) assert.equal(hasLink(s), true, s);
  for (const s of ['Bar 1. Mai', 'St. Pauli', 'z.B. heute', 'Café Moskau', '']) assert.equal(hasLink(s), false, s);
});
