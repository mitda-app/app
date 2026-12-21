/// <reference types="node" />
// Run: node --test convex/lib/mailHtml.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { blocksOf, decode, textOfBlocks } from './mailHtml.ts';

test('paragraphs, headings, bold, italic and links', () => {
  const b = blocksOf('<html><head><style>p{color:red}</style></head><body><h2>Programm</h2><p>Hallo <b>zusammen</b>, <i>hier</i> <a href="https://x.de/a">der Link</a>.</p><div>Zweite&nbsp;Zeile<br>und mehr</div></body></html>');
  assert.deepEqual(b, [
    { kind: 'h', spans: [{ text: 'Programm' }] },
    { kind: 'p', spans: [{ text: 'Hallo ' }, { text: 'zusammen', b: true }, { text: ', ' }, { text: 'hier', i: true }, { text: ' ' }, { text: 'der Link', href: 'https://x.de/a' }, { text: '.' }] },
    { kind: 'p', spans: [{ text: 'Zweite Zeile\nund mehr' }] },
  ]);
});

test('lists keep their numbers; unsafe links and scripts are dropped', () => {
  const b = blocksOf('<ol><li>Eins</li><li>Zwei</li></ol><ul><li>Punkt</li></ul><script>alert(1)</script><a href="javascript:alert(1)">klick</a><img src="https://track.er/p.gif">');
  assert.deepEqual(b, [
    { kind: 'li', spans: [{ text: 'Eins' }], ordered: 1 },
    { kind: 'li', spans: [{ text: 'Zwei' }], ordered: 2 },
    { kind: 'li', spans: [{ text: 'Punkt' }] },
    { kind: 'p', spans: [{ text: 'klick' }] },
  ]);
});

test('the quoted history of a reply is left out', () => {
  assert.equal(textOfBlocks(blocksOf('<div>Danke!</div><div class="gmail_quote"><div class="gmail_attr">Am Mo schrieb mitda:</div><blockquote>alt</blockquote></div>')), 'Danke!');
  assert.equal(textOfBlocks(blocksOf('<p>Passt.</p><blockquote type="cite">alt</blockquote>')), 'Passt.');
  assert.equal(textOfBlocks(blocksOf('<p>Ja</p><div id="divRplyFwdMsg">Von: mitda</div><p>alt</p>')), 'Ja');
  // A quote the writer made on purpose stays, as a quote.
  assert.deepEqual(blocksOf('<blockquote>Zitat</blockquote>'), [{ kind: 'quote', spans: [{ text: 'Zitat' }] }]);
});

test('a class or id inside another attribute does not start the history', () => {
  assert.equal(textOfBlocks(blocksOf('<p data-class="gmail_quote" title="id=divRplyFwdMsg">Ja</p><p>noch was</p>')), 'Ja\nnoch was');
  assert.equal(textOfBlocks(blocksOf('<p>Text after the last tag> stays <b and loose < signs')), 'Text after the last tag> stays b and loose  signs');
});

test('blocksOf stays linear on crafted input', () => {
  for (const html of ['<style'.repeat(13333), '<!--'.repeat(30000), '<a style '.repeat(40000), '<p ' + 'class=x '.repeat(40000), ' '.repeat(100_000) + 'x']) {
    const at = performance.now();
    blocksOf(html);
    assert.ok(performance.now() - at < 500, html.slice(0, 12));
  }
});

test('entities', () => {
  assert.equal(decode('&auml;&#252;&#x00DF; &amp; &unknown;'), 'äüß & &unknown;');
});
