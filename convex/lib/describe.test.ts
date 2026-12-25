/// <reference types="node" />
// Run: node --test convex/lib/describe.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { draftInput, draftText, eventsOnlyFromText, hoursFromText, translation } from './describe.ts';

test('translation: lang is the language of the stored text', () => {
  assert.deepEqual(translation({ lang: 'de', translation: 'Quiz night.' }, 'Quizabend.'), { lang: 'en', text: 'Quiz night.' });
  assert.deepEqual(translation({ lang: 'en', translation: 'Quizabend.' }, 'Quiz night.'), { lang: 'de', text: 'Quizabend.' });
  assert.deepEqual(translation({ lang: 'other', translation: 'Quizabend.' }, 'Soirée quiz.'), { lang: 'de', text: 'Quizabend.' });
  assert.equal(translation({ lang: 'fr', translation: 'x' }, 'y'), null);
  assert.equal(translation({ lang: 'de', translation: '' }, 'y'), null);
  assert.equal(translation({ lang: 'de', translation: 'Same.' }, 'Same.'), null);
  assert.equal(translation({ lang: 'de', translation: 'see www.example.com' }, 'y'), null);
  assert.equal(translation(null, 'y'), null);
});

test('draft input: one bounded line per given fact', () => {
  const s = draftInput({ kind: 'event', title: 'Quiz', categories: ['quiz'], startsAt: Date.UTC(2026, 11, 4, 19, 0), priceMin: 500, priceMax: 800, program: ['A'.repeat(200)], lang: 'de' });
  assert.match(s, /^LANG: de\nKIND: event\nTITLE: Quiz\nCATEGORIES: quiz\nWHEN: Freitag, 4\. Dezember um 20:00\nPROGRAMME: A{80}\nPRICE: 5 € to 8 €$/);
  assert.match(draftInput({ kind: 'place', title: 'Bar', categories: [], isFree: true, lang: 'en', current: ' Ours. ' }), /NAME: Bar\nPRICE: free entry\nCURRENT: Ours\.$/);
});

test('draft text: checked like a venue text', () => {
  assert.equal(draftText({ text: '  Komm vorbei. ' }), 'Komm vorbei.');
  assert.equal(draftText({ text: '' }), null);
  assert.equal(draftText({ text: 'x'.repeat(801) }), null);
  assert.equal(draftText({}), null);
});

test('hours from text: open, closed, unknown; bad answers are refused', () => {
  const open = (from: string, to: string) => ({ answer: 'open', spans: [{ from, to }] });
  const u = { answer: 'unknown' };
  assert.deepEqual(hoursFromText({ week: [u, open('18:00', '02:00'), open('24:00', '24:00'), u, u, u, { answer: 'closed' }] }), [
    null,
    [{ from: 1080, to: 120 }],
    [{ from: 0, to: 0 }],
    null,
    null,
    null,
    [],
  ]);
  assert.equal(hoursFromText({ week: [u, u, u, u, u, u, u] }), null); // says nothing
  assert.equal(hoursFromText({ week: [u, u, u, u, u, u] }), null); // six days
  assert.equal(hoursFromText({ week: [open('25:00', '02:00'), u, u, u, u, u, u] }), null);
  assert.equal(hoursFromText({ week: [{ answer: 'open', spans: [] }, u, u, u, u, u, u] }), null);
  assert.equal(hoursFromText(null), null);
  assert.equal(eventsOnlyFromText({ week: [u, u, u, u, u, u, u], eventsOnly: true }), true);
  assert.equal(eventsOnlyFromText({ week: [open('18:00', '02:00'), u, u, u, u, u, u], eventsOnly: true }), false); // days win
  assert.equal(eventsOnlyFromText(null), false);
});

test('draft input: a change only with a text to change; the note is bounded', () => {
  const f = { kind: 'place' as const, title: 'Bar', categories: [], lang: 'de' as const };
  assert.match(draftInput({ ...f, current: 'Alt.', change: 'shorter', note: 'Live-Band  ab 21 Uhr' }), /CURRENT: Alt\.\nCHANGE: shorter\nNOTE: Live-Band ab 21 Uhr$/);
  assert.doesNotMatch(draftInput({ ...f, change: 'shorter' }), /CHANGE/);
  assert.equal(draftInput({ ...f, note: 'x'.repeat(900) }).split('NOTE: ')[1].length, 500);
});
