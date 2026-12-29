/// <reference types="node" />
// Run: node --test src/screens/site/help/help.test.ts
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';

import { articleOf, HELP, HELP_TOP, HELP_TOPICS, inTopic, isTopic, linesOf } from './articles.ts';
import { searchHelp } from './search.ts';

test('every address is there once, and no article hides behind a topic', () => {
  const slugs = HELP.map((a) => a.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  assert.deepEqual(slugs.filter(isTopic), []);
  for (const s of slugs) assert.match(s, /^[a-z]+(-[a-z]+)*$/);
  for (const topic of HELP_TOPICS) assert.ok(inTopic(topic).length > 2, topic);
  for (const slug of HELP_TOP) assert.ok(articleOf(slug), slug);
});

/** Everything but the words: the blocks, their icons and links, the checks and dashes. */
const shape = (node: unknown, key = ''): unknown =>
  typeof node === 'string' ? (['kind', 'icon', 'to'].includes(key) || node === '+' || node === '-' ? node : 'text') : Array.isArray(node) ? node.map((x) => shape(x)) : node && typeof node === 'object' ? Object.fromEntries(Object.entries(node).map(([k, v]) => [k, shape(v, k)])) : node;

test('both languages say the same amount, and the marks are closed', () => {
  for (const { slug, de, en } of HELP) {
    assert.deepEqual(shape(de), shape(en), slug);
    for (const text of [de, en]) for (const line of linesOf(text)) assert.equal(line.split('*').length % 2, 1, `${slug}: ${line}`);
  }
});

test('an article is built as the page draws it', () => {
  for (const { slug, to, next, de } of HELP) {
    assert.equal(!!to, !!de.cta, slug);
    assert.equal(next.length, 2, slug);
    for (const s of next) assert.ok(articleOf(s) && s !== slug, `${slug}: ${s}`);
    assert.ok(de.body.filter((b) => b.kind === 'watch').length < 2, slug);
    for (const b of de.body) {
      if (b.kind === 'time') assert.ok(b.parts.length < 4 && (!b.span || b.span.length === b.parts.length), slug);
      if (b.kind === 'table') for (const row of b.rows) assert.equal(row.length, b.heads.length + 1, `${slug}: ${row[0]}`);
    }
  }
});

test('the buttons lead to pages that exist', () => {
  for (const { slug, to, read, de } of HELP)
    for (const path of [to, read, ...de.body.flatMap((b) => (b.kind === 'steps' ? b.steps.map((s) => (s.see?.kind === 'button' ? s.see.to : undefined)) : []))]) if (path && path !== '/') assert.ok(['', `(tabs)/(${path.slice(1)})/`].some((dir) => ['.tsx', '/index.tsx'].some((end) => existsSync(new URL(`../../../app/${dir}${path.slice(1)}${end}`, import.meta.url)))), `${slug}: ${path}`);
});

test('search: whole questions, umlauts either way, both languages, nothing for nonsense', () => {
  const first = (q: string, language: 'de' | 'en' = 'de') => searchHelp(q, language)[0]?.slug;
  assert.equal(first('Wie kann ich mein Konto löschen?'), 'delete-account');
  assert.equal(first('konto loeschen'), 'delete-account');
  assert.equal(first('letzte bahn'), 'last-ride-home');
  assert.equal(first('push kommt nicht'), 'notifications');
  assert.equal(first('delete my account', 'en'), 'delete-account');
  assert.equal(first('sold out', 'en'), 'cancel-an-event');
  assert.ok(searchHelp('konto loeschen', 'de').length < 5);
  assert.deepEqual(searchHelp('xyzzy', 'de'), []);
  assert.deepEqual(searchHelp('  ?', 'de'), []);
});
