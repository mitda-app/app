/// <reference types="node" />
// Run: node --test convex/lib/repair.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { candidates, mayRepair, onSite, openRepair, readSitemap, REPAIR_EVERY } from './repair.ts';

const url = 'https://www.haus.example/programm';
const s = { kind: 'web', url, active: true, fails: 1 };
const at = 100 * REPAIR_EVERY;

test('mayRepair: a gone or empty page, the second time in a row, every few days', () => {
  for (const code of ['http 404', 'http 410', 'http 403', 'no events']) assert.equal(mayRepair(s, code, at), true, code);
  for (const code of ['http 500', 'unreachable', 'ai 429', 'ai cap']) assert.equal(mayRepair(s, code, at), false, code);
  assert.equal(mayRepair({ ...s, fails: 0 }, 'http 404', at), false);
  assert.equal(mayRepair({ ...s, repairAt: at - REPAIR_EVERY + 1 }, 'http 404', at), false);
  assert.equal(mayRepair({ ...s, repairAt: at - REPAIR_EVERY }, 'http 404', at), true);
  assert.equal(mayRepair({ ...s, url: 'https://www.instagram.com/haus' }, 'http 404', at), false);
  assert.equal(mayRepair({ ...s, repair: { was: url } }, 'http 404', at), false); // one waits already
});

test('openRepair: only while the source fails at the address it was made for', () => {
  const repair = { was: url };
  assert.equal(openRepair({ ...s, repair }), repair);
  assert.equal(openRepair({ ...s, repair, fails: 0 }), null);
  assert.equal(openRepair({ ...s, repair, active: false }), null);
  assert.equal(openRepair({ ...s, repair, url: 'https://haus.example/neu' }), null);
});

test('candidates: the site’s own links, the likeliest first, each once', () => {
  const html = `<nav><a href="/">Start</a><a href="/haus">Haus</a><a href="/programm/">Alt</a><a href="/veranstaltungen">Veranstaltungen</a>
    <a href="http://haus.example/veranstaltungen/">nochmal</a><a href="https://tickets.haus.example/shop">Karten</a><a href="https://evil.example/programm">Programm</a>
    <a href="https://nothaus.example/programm">Programm</a><a href="/impressum">Impressum</a><a href="/programm.pdf">Programm als PDF</a><a href="mailto:a@haus.example">Mail</a><a href="/r%C3%BCckblick">Früher</a></nav>`;
  const map = ['https://haus.example/kalender', 'https://haus.example/events/2026/12/impro', 'https://haus.example/ueber-uns', 'kaputt'];
  const links = candidates([{ html, url: 'https://haus.example/' }], map, [url], [url, 'https://haus.example/']);
  assert.deepEqual(
    links.map((l) => [l.text, l.url]),
    [
      ['Veranstaltungen', 'https://haus.example/veranstaltungen'],
      ['', 'https://haus.example/kalender'],
      ['Haus', 'https://haus.example/haus'],
      ['Karten', 'https://tickets.haus.example/shop'],
    ],
  );
  assert.deepEqual(candidates([], [], [url], []), []);
  assert.equal(onSite('https://haus.example.evil.example/', [url]), false);
});

test('readSitemap: addresses, or of an index the one with the pages', () => {
  assert.deepEqual(readSitemap('<urlset><url><loc> https://a.example/x?a=1&amp;b=2 </loc></url></urlset>').urls, ['https://a.example/x?a=1&b=2']);
  const index = '<sitemapindex><sitemap><loc>https://a.example/post-sitemap.xml</loc></sitemap><sitemap><loc>https://a.example/page-sitemap.xml</loc></sitemap></sitemapindex>';
  assert.deepEqual(readSitemap(index), { urls: [], next: 'https://a.example/page-sitemap.xml' });
});
