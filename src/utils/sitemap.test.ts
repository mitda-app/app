/// <reference types="node" />
// Run: node --test src/utils/sitemap.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { liveEntries, robotsTxt, sitemapXml } from './sitemap.ts';

test('robots.txt keeps link paths crawlable and points at the sitemap', () => {
  const txt = robotsTxt('https://mitda.de');
  assert.match(txt, /Disallow: \/manage\//);
  assert.doesNotMatch(txt, /Disallow: \/(v|e|p|lists|by)\b/);
  assert.match(txt, /Sitemap: https:\/\/mitda\.de\/sitemap\.xml/);
});

test('sitemap entries, escaped, with a day as lastmod', () => {
  const out = sitemapXml('https://mitda.de', [{ path: '/hello' }, { path: '/e/a&b', at: Date.UTC(2026, 10, 28, 12) }]);
  assert.match(out, /<loc>https:\/\/mitda\.de\/hello<\/loc><\/url>/);
  assert.match(out, /<loc>https:\/\/mitda\.de\/e\/a&amp;b<\/loc><lastmod>2026-11-28<\/lastmod>/);
});

test('live entries: places, events, then /lists with the newest check, each list and each author', () => {
  const at = Date.UTC(2026, 11, 10);
  const live = { places: [{ id: 'p1', at: 1 }], events: [{ id: 'e1', at: 2 }] };
  assert.deepEqual(liveEntries(live), [{ path: '/p/p1', at: 1 }, { path: '/e/e1', at: 2 }]);
  const paths = liveEntries({ ...live, guides: [{ slug: 'bars', at: at - 5 }, { slug: 'regen', at }], authors: [{ slug: 'mara', at }] });
  assert.deepEqual(paths.slice(2), [{ path: '/lists', at }, { path: '/lists/bars', at: at - 5 }, { path: '/lists/regen', at }, { path: '/by/mara', at }]);
});
