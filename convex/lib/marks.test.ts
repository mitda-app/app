/// <reference types="node" />
// Run: node --test convex/lib/marks.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { blocksOf, formatted, mark, textOf } from './marks.ts';

test('blocksOf: paragraphs, bold, italic, links, lists, heading, quote', () => {
  const blocks = blocksOf('# Hallo\nich bin **Felix** von *mitda*.\nZweite Zeile\n\n- eins\n- zwei\n1. a\n2. b\n> so [hier](https://mitda.de/claim/x)');
  assert.deepEqual(blocks[0], { kind: 'h', spans: [{ text: 'Hallo' }] });
  assert.deepEqual(blocks[1], { kind: 'p', spans: [{ text: 'ich bin ' }, { text: 'Felix', b: true }, { text: ' von ' }, { text: 'mitda', i: true }, { text: '.\nZweite Zeile' }] });
  assert.deepEqual(blocks.slice(2, 6).map((b) => [b.kind, b.ordered]), [['li', undefined], ['li', undefined], ['li', 1], ['li', 2]]);
  assert.deepEqual(blocks[6], { kind: 'quote', spans: [{ text: 'so ' }, { text: 'hier', href: 'https://mitda.de/claim/x' }] });
});

test('blocksOf: plain text stays plain, stray stars and other links are no marks', () => {
  for (const plain of ['Hallo,\n\nbis morgen.', '5 * 3 * 2', 'a ** b', '[x](javascript:alert(1))', 'Tel.: 0371-123']) assert.equal(formatted(blocksOf(plain)), false, plain);
  assert.equal(formatted(blocksOf('ganz **wichtig**')), true);
});

test('textOf: no marks left, links spelled out, list lines stay together', () => {
  assert.equal(textOf(blocksOf('Hi **du**,\n\n- eins\n- [zwei](https://a.de)\n1. drei\n> vier')), 'Hi du,\n\n- eins\n- zwei (https://a.de)\n1. drei\n\n> vier');
});

test('mark: around the selection, or in front of its lines', () => {
  assert.deepEqual(mark('ein Wort hier', { start: 4, end: 8 }, 'bold'), { text: 'ein **Wort** hier', selection: { start: 6, end: 10 } });
  assert.deepEqual(mark('', { start: 0, end: 0 }, 'link'), { text: '[Text](https://)', selection: { start: 1, end: 5 } });
  assert.equal(mark('a\nb\nc', { start: 3, end: 5 }, 'numbered').text, 'a\n1. b\n2. c');
  assert.equal(mark('a\nb', { start: 3, end: 3 }, 'list').text, 'a\n- b');
});
