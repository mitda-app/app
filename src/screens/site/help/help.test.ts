/// <reference types="node" />
// Run: node --test src/screens/site/help/help.test.ts
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';

import { articleOf, HELP, HELP_TOP, HELP_TOPICS, inTopic, isTopic } from './articles.ts';
import { searchHelp } from './search.ts';

test('every address is there once, and no article hides behind a topic', () => {
  const slugs = HELP.map((a) => a.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  assert.deepEqual(slugs.filter(isTopic), []);
  for (const s of slugs) assert.match(s, /^[a-z]+(-[a-z]+)*$/);
  for (const topic of HELP_TOPICS) assert.ok(inTopic(topic).length > 2, topic);
  for (const slug of HELP_TOP) assert.ok(articleOf(slug), slug);
});

test('both languages say the same amount, and the marks are closed', () => {
  for (const { slug, de, en } of HELP) {
    assert.equal(de.steps?.length, en.steps?.length, slug);
    assert.equal(de.notes?.length, en.notes?.length, slug);
    for (const text of [de, en]) for (const line of [text.title, text.short, ...(text.steps ?? []), ...(text.notes ?? [])]) assert.equal(line.split('*').length % 2, 1, `${slug}: ${line}`);
  }
});

test('the buttons lead to pages that exist', () => {
  for (const { slug, app, site } of HELP)
    for (const path of [app, site]) if (path) assert.ok(['', `(tabs)/(${path.slice(1)})/`].some((dir) => ['.tsx', '/index.tsx'].some((end) => existsSync(new URL(`../../../app/${dir}${path.slice(1)}${end}`, import.meta.url)))), `${slug}: ${path}`);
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
