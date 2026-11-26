/// <reference types="node" />
// Run: node --test convex/lib/stock.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fromCommons, pickStock, searchUrl, termFor } from './stock.ts';

test('search term: first known category, else a default per kind', () => {
  assert.equal(termFor(['unknown', 'beergarden', 'bar'], 'place'), 'beer garden');
  assert.equal(termFor([], 'event'), 'friends night out');
  assert.equal(termFor(['x'], 'place'), 'bar interior');
  const q = new URL(searchUrl('pub quiz')).searchParams.get('gsrsearch')!;
  assert.match(q, /^pub quiz filetype:bitmap haswbstatement:P275=/);
});

const page = (index: number, license: string, over: Record<string, unknown> = {}) => ({
  title: `File:Photo ${index}.jpg`,
  index,
  imageinfo: [
    {
      thumburl: `https://upload.wikimedia.org/thumb/${index}.jpg/1024px.jpg`,
      width: 4000,
      height: 3000,
      descriptionurl: `https://commons.wikimedia.org/wiki/File:Photo_${index}.jpg`,
      extmetadata: {
        License: { value: license },
        LicenseShortName: { value: license.toUpperCase() },
        LicenseUrl: license.startsWith('cc-by') ? { value: 'https://creativecommons.org/licenses/by/4.0' } : undefined,
        Artist: { value: '<a href="//commons.wikimedia.org/wiki/User:Ann">Ann &amp; Bo</a>' },
        ObjectName: { value: `Bar ${index}` },
      },
      ...over,
    },
  ],
});

test('commons: keeps wide, allowed, complete photos in search order', () => {
  const photos = fromCommons({
    query: {
      pages: [
        page(3, 'pd'),
        page(1, 'cc-by-4.0'),
        page(2, 'cc-by-sa-4.0'), // share-alike: dropped
        page(4, 'cc-by-2.0', { width: 3000, height: 4000 }), // portrait: dropped
        page(5, 'cc0', { thumburl: 'http://insecure.jpg' }), // dropped
      ],
    },
  });
  assert.deepEqual(
    photos.map((p) => p.title),
    ['Bar 1', 'Bar 3'],
  );
  assert.equal(photos[0].creator, 'Ann & Bo');
  assert.equal(photos[0].licenseUrl, 'https://creativecommons.org/licenses/by/4.0');
  assert.equal(photos[1].licenseUrl, photos[1].pageUrl); // public domain has no licence link
  assert.deepEqual(fromCommons({}), []);
});

test('commons: CC BY without an author is dropped, public domain without one is fine', () => {
  const noArtist = (l: string) => page(1, l, { extmetadata: { License: { value: l } } });
  assert.equal(fromCommons({ query: { pages: [noArtist('cc-by-4.0')] } }).length, 0);
  assert.equal(fromCommons({ query: { pages: [noArtist('pd')] } })[0].title, 'Photo 1');
});

test('pick: stable per seed', () => {
  const photos = fromCommons({ query: { pages: [page(1, 'cc0'), page(2, 'cc0'), page(3, 'cc0')] } });
  assert.deepEqual(pickStock(photos, 'abc'), pickStock(photos, 'abc'));
  assert.equal(pickStock([], 'abc'), null);
});
