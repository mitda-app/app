/// <reference types="node" />
// Run: node --test convex/lib/instagram.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pageMarkup, pageText, readFacts } from './extract.ts';
import { instagramHandle, isInstagram, postsHtml } from './instagram.ts';

test('instagramHandle: an account, never a post', () => {
  assert.equal(instagramHandle('https://www.instagram.com/clubatomino/'), 'clubatomino');
  assert.equal(instagramHandle('https://instagram.com/mitda.de?hl=de'), 'mitda.de');
  assert.equal(instagramHandle('https://www.instagram.com/p/DgLBIFYxY4O/'), undefined);
  assert.equal(instagramHandle('https://example.com/instagram.com/x'), undefined);
  assert.equal(isInstagram('https://www.instagram.com/reel/DgLBIFYxY4O/'), true);
  assert.equal(isInstagram('https://weltecho.eu/'), false);
});

test('postsHtml: the reader takes an event from a caption or a flyer, linked to its post, and markup in a caption is text', () => {
  const posts = [
    { id: '1', caption: 'Indie-Pop & Hypes <b>mit</b> kingkongkicks\n📆 Samstag, 05. Dezember', permalink: 'https://www.instagram.com/p/AAA/', images: [] },
    { id: '2', caption: 'nur Highlights', permalink: 'https://www.instagram.com/p/BBB/', images: [] },
  ];
  const html = postsHtml(posts, ['', 'DEZEMBER 2026\nFR 11.12. 20:00 Quizabend']);
  const base = 'https://www.instagram.com/clubatomino/';
  const [text, markup] = [pageText(html), pageMarkup(html, base)];
  assert.ok(text.includes('<b>mit</b>'));
  const facts = readFacts(
    [
      { title: 'Indie-Pop & Hypes', date: '2026-12-05', quote: 'Samstag, 05. Dezember', url: 'https://www.instagram.com/p/AAA/' },
      { title: 'Quizabend', date: '2026-12-11', time: '20:00', quote: 'FR 11.12. 20:00 Quizabend', url: 'https://www.instagram.com/p/BBB/' },
      { title: 'Erfunden', date: '2026-12-12', quote: 'SA 12.12. Erfunden', url: 'https://www.instagram.com/p/BBB/' },
    ],
    text,
    markup,
    'Europe/Berlin',
    base,
  );
  assert.deepEqual(
    facts.map((f) => [f.title, f.url]),
    [
      ['Indie-Pop & Hypes', 'https://www.instagram.com/p/AAA/'],
      ['Quizabend', 'https://www.instagram.com/p/BBB/'],
    ],
  );
});
