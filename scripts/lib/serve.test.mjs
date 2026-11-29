// Run: node --test scripts/lib/serve.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cacheControl, etagOf, notModified, pickEncoding } from './serve.mjs';

test('encoding', () => {
  assert.equal(pickEncoding('gzip, deflate, br, zstd'), 'br');
  assert.equal(pickEncoding('gzip'), 'gzip');
  assert.equal(pickEncoding('br;q=0, gzip;q=0.5'), 'gzip');
  assert.equal(pickEncoding('*'), 'br');
  assert.equal(pickEncoding('identity'), null);
  assert.equal(pickEncoding(undefined), null);
});

test('cache', () => {
  assert.match(cacheControl('/_expo/static/js/web/entry-abc.js'), /immutable/);
  assert.match(cacheControl('/assets/assets/images/icon.123.png'), /immutable/);
  assert.equal(cacheControl('/favicon.svg'), 'public, max-age=300');
});

test('304', () => {
  const at = Date.UTC(2026, 10, 29, 12, 0, 0, 500);
  const etag = etagOf(1234, at);
  assert.ok(notModified({ 'if-none-match': `"x", ${etag}` }, etag, at));
  assert.ok(!notModified({ 'if-none-match': 'W/"other"', 'if-modified-since': new Date(at).toUTCString() }, etag, at));
  assert.ok(notModified({ 'if-modified-since': new Date(at).toUTCString() }, etag, at));
  assert.ok(!notModified({ 'if-modified-since': new Date(at - 2000).toUTCString() }, etag, at));
  assert.ok(!notModified({}, etag, at));
});
