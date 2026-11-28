/// <reference types="node" />
// Run: node --test convex/lib/mail.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { render } from './mail.ts';

test('render: user text is escaped, only http(s) links', () => {
  const { html } = render({ preheader: 'p', title: '<b>Bar & Co</b>', lines: ['"x"'], cta: { label: 'Go', url: 'javascript:alert(1)' }, footer: 'f' });
  assert.ok(html.includes('&lt;b&gt;Bar &amp; Co&lt;/b&gt;'));
  assert.ok(!html.includes('<b>Bar'));
  assert.ok(html.includes('href="#"'));
});

test('render: mailto stays, button link is spelled out, legal links in the footer', () => {
  const { html, text } = render({ preheader: 'p', title: 't', lines: [], cta: { label: 'Go ›', url: 'https://mitda.de/v/x' }, after: [{ text: 'Doch nicht?', link: { label: 'Löschen', url: 'https://mitda.de/s' } }], footer: 'f' }, 'https://mitda.de');
  assert.ok(html.includes('href="mailto:hallo@mitda.de"'));
  assert.ok(html.includes('Button klappt nicht? Öffne <a href="https://mitda.de/v/x"'));
  assert.ok(html.includes('https://mitda.de/legal/imprint') && html.includes('https://mitda.de/mail/wordmark.png'));
  assert.ok(text.includes('Doch nicht? https://mitda.de/s') && text.includes('Datenschutz: https://mitda.de/legal/privacy'));
});

test('render: the text part carries link and code', () => {
  const { text } = render({ preheader: 'p', title: 'Fast mitda.', lines: ['a'], cta: { label: 'Anmelden ›', url: 'https://mitda.de/x' }, codeLabel: 'Code:', code: '123456', footer: 'f' });
  assert.ok(text.includes('Anmelden: https://mitda.de/x'));
  assert.ok(text.includes('Code: 123456'));
  assert.ok(text.indexOf('https://') < text.indexOf('123456'));
});
