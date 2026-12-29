/// <reference types="node" />
// Run: node --test convex/lib/links.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { decodeEntities } from './html.ts';
import { cleanLink, linkPlatform, readPreview } from './links.ts';

test('links: https only, tracking dropped', () => {
  assert.equal(cleanLink(' https://www.instagram.com/p/BsOGulcndj-/?igsh=abc#x '), 'https://www.instagram.com/p/BsOGulcndj-/');
  assert.equal(cleanLink('https://www.freiepresse.de/a?id=3&utm_source=wa'), 'https://www.freiepresse.de/a?id=3');
  for (const bad of [undefined, '', 'http://example.com/a', 'https://localhost/a', 'https://10.0.0.1/a', 'nope']) assert.equal(cleanLink(bad), undefined);
});

test('platform from host', () => {
  assert.equal(linkPlatform('https://instagram.com/p/x'), 'instagram');
  assert.equal(linkPlatform('https://vm.tiktok.com/ZM123/'), 'tiktok');
  assert.equal(linkPlatform('https://www.tiktok.com/@a/video/1'), 'tiktok');
  assert.equal(linkPlatform('https://notinstagram.com/p/x'), 'web');
});

test('entities', () => {
  assert.equal(decodeEntities('Egg &#x1f95a; &quot;hi&quot; &amp; &#064;a &bogus;'), 'Egg 🥚 "hi" & @a &bogus;');
  assert.equal(readPreview('<meta property="og:title" content="M&uuml;nchen &ndash; Live">', 'https://example.com/a').title, 'München – Live');
});

test('instagram post: caption as title, handle from og:url', () => {
  const html = `<meta property="og:title" content="Just An Egg &#x1f95a; on Instagram: &quot;Let&#x2019;s set a world record&quot;" />
    <meta property="og:image" content="https://scontent.cdninstagram.com/v/x.jpg?a=1&amp;b=2" />
    <meta property="og:url" content="https://www.instagram.com/world_record_egg/p/BsOGulcndj-/" />`;
  assert.deepEqual(readPreview(html, 'https://www.instagram.com/p/BsOGulcndj-/'), {
    title: 'Let’s set a world record',
    source: '@world_record_egg',
    image: 'https://scontent.cdninstagram.com/v/x.jpg?a=1&b=2',
  });
});

test('tiktok: no caption, handle from the address', () => {
  const html = `<meta property="og:image" content="https://p16.tiktokcdn-eu.com/a.jpg"/><meta property="og:title" content="TikTok · Zach King"/>`;
  assert.deepEqual(readPreview(html, 'https://www.tiktok.com/@zachking/video/676'), { title: undefined, source: '@zachking', image: 'https://p16.tiktokcdn-eu.com/a.jpg' });
  assert.equal(readPreview(html, 'https://vm.tiktok.com/ZM123/').source, 'Zach King');
});

test('article: headline, site name, else <title> and host', () => {
  const html = `<meta content="Freie Presse" property="og:site_name"><meta property="og:title" content="Neuer Club am Brühl"><meta property="og:image" content="http://insecure.example/a.jpg">`;
  assert.deepEqual(readPreview(html, 'https://www.freiepresse.de/x'), { title: 'Neuer Club am Brühl', source: 'Freie Presse', image: undefined });
  assert.deepEqual(readPreview('<title>Blog &amp; mehr</title>', 'https://www.blog.example/x'), { title: 'Blog & mehr', source: 'blog.example', image: undefined });
  assert.equal(readPreview(`<meta property="og:title" content="${'a'.repeat(300)}">`, 'https://x.example/').title?.length, 140);
});

test('a relative og:url does not fail the read', () => {
  const html = `<meta property="og:url" content="/world_record_egg/"><meta property="og:title" content="Egg on Instagram">`;
  assert.equal(readPreview(html, 'https://www.instagram.com/world_record_egg/').source, '@world_record_egg');
});

test('readPreview stays linear on crafted pages', () => {
  for (const html of ['<meta '.repeat(40000), '<title '.repeat(40000) + '>', '<a style '.repeat(40000), ' '.repeat(100_000) + 'x']) {
    const at = performance.now();
    readPreview(html, 'https://x.example/');
    assert.ok(performance.now() - at < 500, html.slice(0, 12));
  }
});
