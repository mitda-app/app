// Run: node --test scripts/lib/serve.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cacheControl, etagOf, notModified, pickEncoding, SECURITY_HEADERS } from './serve.mjs';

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

test('security headers: the set SECURITY.md promises, and nothing that blocks a load', () => {
  const h = SECURITY_HEADERS;
  assert.match(h['Strict-Transport-Security'], /^max-age=(\d+)$/);
  assert.ok(Number(h['Strict-Transport-Security'].split('=')[1]) >= 15552000);
  assert.equal(h['X-Content-Type-Options'], 'nosniff');
  assert.equal(h['Referrer-Policy'], 'strict-origin-when-cross-origin');
  // The site asks for the location itself; camera and microphone stay off.
  assert.match(h['Permissions-Policy'], /geolocation=\(self\)/);
  assert.match(h['Permissions-Policy'], /camera=\(\)/);
  assert.match(h['Permissions-Policy'], /microphone=\(\)/);
  // Framing is forbidden everywhere; a source list here would need every tile, font and backend host.
  assert.equal(h['Content-Security-Policy'], "frame-ancestors 'none'");
  assert.equal(h['X-Frame-Options'], 'DENY');
  for (const [name, value] of Object.entries(h)) assert.doesNotThrow(() => new Headers([[name, value]]), name);
});
