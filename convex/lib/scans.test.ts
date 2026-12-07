/// <reference types="node" />
// Run: node --test convex/lib/scans.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { step } from './rateLimit.ts';
import { isBot, newSignCode, parseSign, scanOnceKey, SIGN_COPY, signLine, signPath, sumScans } from './scans.ts';

test('a code and its two printed paths round-trip', () => {
  const code = newSignCode(() => 0.5);
  assert.equal(code.length, 5);
  assert.deepEqual(parseSign(signPath(code, 'door').slice(3)), { code, source: 'door' });
  assert.deepEqual(parseSign(signPath(code, 'table').slice(3)), { code, source: 'table' });
});

test('a door code that ends in t is still the door; typed in capitals works', () => {
  assert.deepEqual(parseSign('abcdt'), { code: 'abcdt', source: 'door' });
  assert.deepEqual(parseSign('ABCDTT'), { code: 'abcdt', source: 'table' });
});

test('anything else is no sign address', () => {
  for (const bad of ['', 'abc', 'abcdefg', 'abcd0', 'abcdex', 'ab/de', 'abcd1t']) assert.equal(parseSign(bad), null, bad);
});

test('previews, crawlers and scripts are not scans; phones are', () => {
  assert.equal(isBot(null), true);
  assert.equal(isBot('WhatsApp/2.23.20.0'), true);
  assert.equal(isBot('facebookexternalhit/1.1'), true);
  assert.equal(isBot('Mozilla/5.0 (compatible; Googlebot/2.1)'), true);
  assert.equal(isBot('curl/8.4.0'), true);
  assert.equal(isBot('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'), false);
  assert.equal(isBot('Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'), false);
});

test('scans are summed per sign from the first day of the window', () => {
  const rows = [
    { source: 'door' as const, day: '2026-11-07', count: 9 },
    { source: 'door' as const, day: '2026-11-08', count: 2 },
    { source: 'table' as const, day: '2026-12-01', count: 3 },
    { source: 'door' as const, day: '2026-12-07', count: 1 },
  ];
  assert.deepEqual(sumScans(rows, '2026-11-08'), { door: 3, table: 3 });
  assert.deepEqual(sumScans([], '2026-11-08'), { door: 0, table: 0 });
});

test('the line on the paper puts the name first, so no article can be wrong', () => {
  assert.equal(SIGN_COPY.de.line('Bar Satir'), 'Bar Satir: Programm und Öffnungszeiten. Ohne App.');
  assert.equal(SIGN_COPY.de.line('Die Fabrik'), 'Die Fabrik: Programm und Öffnungszeiten. Ohne App.');
  assert.equal(SIGN_COPY.en.line('Fuchsbau e. V.'), 'Fuchsbau e. V.: programme and opening hours. No app needed.');
});

test('a long name is set smaller, a very long one is cut with an ellipsis, a short one keeps its size', () => {
  assert.deepEqual(signLine('de', 'Bar Satir'), { text: 'Bar Satir: Programm und Öffnungszeiten. Ohne App.', small: false });
  assert.equal(signLine('de', 'Studentenclub „Fuchsbau“ der Technischen Universität Chemnitz e. V.').small, true);
  assert.equal(signLine('de', 'x'.repeat(200)).text, `${'x'.repeat(79)}…: Programm und Öffnungszeiten. Ohne App.`);
  // After a whole word, without the comma before the ellipsis.
  assert.equal(signLine('de', `${'Kulturhaus '.repeat(6)}am Schlossteich, Chemnitz-Kaßberg`).text, `${'Kulturhaus '.repeat(6)}am…: Programm und Öffnungszeiten. Ohne App.`);
});

test('one visitor counts once per sign and day: a reload is no second scan, the other sign and the next day are', () => {
  const key = scanOnceKey('2026-12-07', 'p1', 'door', 'ip');
  assert.equal(key, scanOnceKey('2026-12-07', 'p1', 'door', 'ip'));
  for (const other of [scanOnceKey('2026-12-08', 'p1', 'door', 'ip'), scanOnceKey('2026-12-07', 'p1', 'table', 'ip'), scanOnceKey('2026-12-07', 'p2', 'door', 'ip'), scanOnceKey('2026-12-07', 'p1', 'door', 'ip2')])
    assert.notEqual(other, key);
  // The limit the mutation puts on that key: the first hit counts, the second within the day does not.
  const first = step(null, 0, 1, 86_400_000);
  assert.ok(first);
  assert.equal(step(first, 60_000, 1, 86_400_000), null);
});
