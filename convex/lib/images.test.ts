/// <reference types="node" />
// Run: node --test convex/lib/images.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cleanCrop, cleanImageUrl, fetchableUrl, imageType, MAX_ZOOM, ownIds } from './images.ts';

test('own picture: upload before the copied link; none at all after a no to the release', () => {
  assert.deepEqual(ownIds({ imageId: 'up', imageCopyId: 'copy' }, false), ['up', 'copy']);
  assert.deepEqual(ownIds({ imageCopyId: 'copy' }, false), [undefined, 'copy']);
  assert.deepEqual(ownIds({ imageId: 'up', imageCopyId: 'copy' }, true), []);
});

test('image links: https only, trimmed, bounded', () => {
  assert.equal(cleanImageUrl('https://example.com/a.jpg'), 'https://example.com/a.jpg');
  assert.equal(cleanImageUrl('  https://cdn.example.com/x/y.webp?w=800  '), 'https://cdn.example.com/x/y.webp?w=800');
  for (const bad of [
    undefined,
    '',
    '   ',
    'http://example.com/a.jpg',
    'javascript:alert(1)',
    'data:image/png;base64,AAAA',
    'https://example.com/a b.jpg',
    'https://localhost/a.jpg',
    'https://example.com/' + 'a'.repeat(500),
  ]) {
    assert.equal(cleanImageUrl(bad), undefined, String(bad));
  }
});

test('server copy: only public https hosts', () => {
  assert.equal(fetchableUrl('https://upload.wikimedia.org/a.jpg'), true);
  assert.equal(fetchableUrl('https://cdn.example.com/x.webp?w=800'), true);
  for (const bad of [
    'http://example.com/a.jpg',
    'https://example.com:8443/a.jpg',
    'https://user:pw@example.com/a.jpg',
    'https://127.0.0.1/a.jpg',
    'https://2130706433/a.jpg', // 127.0.0.1 as a number
    'https://0x7f.1/a.jpg',
    'https://169.254.169.254/latest/meta-data',
    'https://[::1]/a.jpg',
    'https://localhost/a.jpg',
    'https://foo.localhost/a.jpg',
    'https://backend/a.jpg', // single-label docker name
    'https://printer.local/a.jpg',
    'https://db.internal./a.jpg',
    'not a url',
  ]) {
    assert.equal(fetchableUrl(bad), false, bad);
  }
});

test('server copy: image types we keep', () => {
  assert.equal(imageType('image/jpeg'), 'image/jpeg');
  assert.equal(imageType('Image/PNG; charset=binary'), 'image/png');
  assert.equal(imageType('image/webp'), 'image/webp');
  for (const bad of [null, '', 'text/html', 'image/svg+xml', 'image/heic', 'application/octet-stream']) {
    assert.equal(imageType(bad), null, String(bad));
  }
});

test('a crop is clamped to what clients draw; null or nonsense clears it', () => {
  assert.deepEqual(cleanCrop({ x: -1, y: 2, zoom: 9, fit: 'whole' }), { x: 0, y: 1, zoom: MAX_ZOOM, fit: 'whole' });
  assert.deepEqual(cleanCrop({ x: 0.3, y: 0.6, zoom: 0.5 }), { x: 0.3, y: 0.6, zoom: 1 });
  assert.equal(cleanCrop(null), undefined);
  assert.equal(cleanCrop({ x: NaN, y: 0, zoom: 1 }), undefined);
});
