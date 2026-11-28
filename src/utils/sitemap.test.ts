/// <reference types="node" />
// Run: node --test src/utils/sitemap.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { robotsTxt, sitemapXml } from './sitemap.ts';

test('robots.txt keeps link paths crawlable and points at the sitemap', () => {
  const txt = robotsTxt('https://mitda.de');
  assert.match(txt, /Disallow: \/manage\//);
  assert.doesNotMatch(txt, /Disallow: \/(v|e|p)\//);
  assert.match(txt, /Sitemap: https:\/\/mitda\.de\/sitemap\.xml/);
});

test('sitemap entries, escaped, with a day as lastmod', () => {
  const out = sitemapXml('https://mitda.de', [{ path: '/hallo' }, { path: '/e/a&b', at: Date.UTC(2026, 10, 28, 12) }]);
  assert.match(out, /<loc>https:\/\/mitda\.de\/hallo<\/loc><\/url>/);
  assert.match(out, /<loc>https:\/\/mitda\.de\/e\/a&amp;b<\/loc><lastmod>2026-11-28<\/lastmod>/);
});
