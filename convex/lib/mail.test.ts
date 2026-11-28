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

test('render: the text part carries link and code', () => {
  const { text } = render({ preheader: 'p', title: 'Fast mitda.', lines: ['a'], cta: { label: 'Anmelden ›', url: 'https://mitda.de/x' }, codeLabel: 'Code:', code: '123456', footer: 'f' });
  assert.ok(text.includes('Anmelden: https://mitda.de/x'));
  assert.ok(text.includes('Code: 123456'));
  assert.ok(text.indexOf('https://') < text.indexOf('123456'));
});
