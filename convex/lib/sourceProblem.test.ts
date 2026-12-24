/// <reference types="node" />
// Run: node --test convex/lib/sourceProblem.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { errorParts, isAlarm, isPaused, problemText } from './sourceProblem.ts';

test('errorParts splits the code from its own words', () => {
  assert.deepEqual(errorParts(new Error('maps 500: Timeout waiting for panel')), { code: 'maps 500', detail: 'Timeout waiting for panel' });
  assert.deepEqual(errorParts(new Error('maps blocked')), { code: 'maps blocked' });
  assert.deepEqual(errorParts('http 403'), { code: 'http 403' });
});

test('problemText says it in words, with the detail', () => {
  assert.equal(problemText('maps blocked', 'Suche „Bar“'), 'Google Maps hält uns für einen Bot. Suche „Bar“.');
  assert.equal(problemText('http 404'), 'Die Seite antwortet mit Fehler 404.');
  assert.equal(problemText('ai 429'), 'Die KI ist ausgelastet (429).');
  assert.equal(problemText('gemini 429'), 'Die KI ist ausgelastet (429).'); // stored before the move to Claude
  assert.equal(problemText('ai 529'), 'Die KI antwortet mit Fehler 529.');
  assert.equal(problemText('ai refusal'), 'Die KI konnte die Seite nicht lesen (refusal).');
  assert.equal(problemText('Cannot read properties of undefined'), 'Fehler: Cannot read properties of undefined');
});

test('a page that did not answer once is no alarm yet', () => {
  assert.deepEqual([isAlarm('unreachable', 0), isAlarm('unreachable', 1), isAlarm('http 503', 1), isAlarm('unreachable', 2)], [false, false, false, true]);
  assert.deepEqual([isAlarm('no events', 1), isAlarm('maps unreachable', 1), isAlarm('ai 429', 1)], [true, true, true]);
});

test('our own stop is told apart from a failure', () => {
  assert.deepEqual([new Error('ai cap'), 'ai off', new Error('ai 429'), new Error('no key')].map(isPaused), [true, true, false, false]);
  assert.equal(problemText('ai cap'), 'Das Tageslimit der KI ist erreicht. Morgen geht es weiter.');
});
