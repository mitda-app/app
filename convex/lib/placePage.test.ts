import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkColor, checkHandle, checkLine, checkLinks, contrast, isHitKind, newLinkId, pageChanges, parseHandle, softTone, suggestHandle, sumHits } from './placePage.ts';

test('handle: typed forms, and what is refused', () => {
  assert.equal(checkHandle(' @Weltecho '), 'weltecho');
  assert.equal(checkHandle('cafe-linde'), 'cafe-linde');
  for (const bad of ['a', 'ab', '-abc', 'abc-', 'mit da', 'mitda', 'weltecho/x', 'x'.repeat(31), 'café']) assert.throws(() => checkHandle(bad), /bad handle/, bad);
});

test('parseHandle: only an @ address is a handle', () => {
  assert.equal(parseHandle('@weltecho'), 'weltecho');
  assert.equal(parseHandle('%40Weltecho'), 'weltecho');
  assert.equal(parseHandle('weltecho'), null);
  assert.equal(parseHandle('@a'), null);
  assert.equal(parseHandle('%E0%A4%A'), null);
});

test('suggestHandle', () => {
  assert.equal(suggestHandle('Café Linde'), 'cafe-linde');
  assert.equal(suggestHandle('Übersee & Söhne'), 'uebersee-soehne');
  assert.equal(suggestHandle('!!'), '');
  assert.equal(suggestHandle('mitda'), '');
  assert.equal(checkHandle(suggestHandle('Ein sehr langer Name für einen Place in der Stadt')), suggestHandle('Ein sehr langer Name für einen Place in der Stadt'));
});

test('colour: any colour a Place picks leaves ink text readable on its ground', () => {
  assert.equal(checkColor('6b3fe0'), '#6B3FE0');
  assert.throws(() => checkColor('#fff'), /bad color/);
  const INK = '#2A0A1E';
  for (const c of ['#000000', '#2A0A1E', '#004AFD', '#FF0000', '#00FF00', '#FFFFFF', '#6B3FE0']) assert.ok(contrast(INK, softTone(c)) >= 7, c);
});

test('sumHits: per kind, from a day on, unknown kinds dropped', () => {
  const rows = [
    { what: 'view', day: '2026-12-01', count: 3 },
    { what: 'view', day: '2026-12-10', count: 4 },
    { what: 'l:abcd1234', day: '2026-12-10', count: 2 },
    { what: 'nonsense', day: '2026-12-10', count: 9 },
  ];
  assert.deepEqual(sumHits(rows, '2026-12-05'), { view: 4, 'l:abcd1234': 2 });
  assert.ok(isHitKind('followed') && !isHitKind('l:short') && !isHitKind('l:ABCD1234'));
});

test('links: cleaned, and what is refused', () => {
  const id = newLinkId();
  assert.match(id, /^[a-z0-9]{8}$/);
  assert.deepEqual(checkLinks([{ id, kind: 'menu', label: 'ignored', url: ' https://weltecho.de/karte ' }]), [{ id, kind: 'menu', url: 'https://weltecho.de/karte' }]);
  assert.deepEqual(checkLinks([{ id, kind: 'custom', label: '  Stand   anmelden ', url: 'https://forms.gle/x' }]), [{ id, kind: 'custom', label: 'Stand anmelden', url: 'https://forms.gle/x' }]);
  assert.throws(() => checkLinks([{ id, kind: 'custom', url: 'https://a.de/x' }]), /bad label/);
  assert.throws(() => checkLinks([{ id, kind: 'menu', url: 'javascript:alert(1)' }]), /bad url/);
  assert.throws(() => checkLinks([{ id, kind: 'nope', url: 'https://a.de' }]), /bad links/);
  assert.throws(() => checkLinks([{ id, kind: 'menu', url: 'https://a.de' }, { id, kind: 'social', url: 'https://b.de' }]), /bad links/);
  assert.throws(() => checkLinks(Array.from({ length: 13 }, () => ({ id: newLinkId(), kind: 'menu', url: 'https://a.de' }))), /bad links/);
});

test('line, and what a save leaves for us to look at', () => {
  assert.equal(checkLine('  Kultur,  Bar '), 'Kultur, Bar');
  assert.equal(checkLine(''), undefined);
  assert.throws(() => checkLine('x'.repeat(81)), /bad line/);
  const a = { id: 'aaaaaaaa', kind: 'menu' as const, url: 'https://a.de' };
  const b = { id: 'bbbbbbbb', kind: 'custom' as const, label: 'Hof', url: 'https://b.de' };
  // Moving and removing: nothing. A new link, a new address, a new sentence, a new logo: each named.
  assert.deepEqual(pageChanges({ links: [a, b], line: 'x' }, { links: [b], line: 'x' }), []);
  assert.deepEqual(pageChanges({ links: [a] }, { links: [{ ...a, url: 'https://c.de' }, b], line: 'neu', logo: 's1' }), ['aaaaaaaa', 'bbbbbbbb', 'line', 'logo']);
});
