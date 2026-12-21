import assert from 'node:assert/strict';
import { test } from 'node:test';

import { platformOf, siteName } from './socials.ts';

test('platformOf: by host, subdomains count, look-alikes do not', () => {
  assert.equal(platformOf('https://www.instagram.com/weltecho'), 'instagram');
  assert.equal(platformOf('https://wa.me/4937112345'), 'whatsapp');
  assert.equal(platformOf('https://open.spotify.com/artist/x'), 'spotify');
  assert.equal(platformOf('https://weltecho.bandcamp.com'), 'bandcamp');
  assert.equal(platformOf('HTTPS://Twitter.com/x'), 'x');
  assert.equal(platformOf('https://music.apple.com/de/artist/x'), 'applemusic');
  assert.equal(platformOf('https://apple.com'), null);
  assert.equal(platformOf('https://notinstagram.com/x'), null);
  assert.equal(platformOf('https://instagram.com.evil.example/x'), null);
  assert.equal(platformOf('weltecho'), null);
  assert.equal(platformOf('https://instagram.com:x@evil.example/x'), null);
  assert.equal(platformOf('https://evil.example\\@instagram.com/x'), null);
  assert.equal(platformOf('https://me@instagram.com/x'), 'instagram');
});

test('siteName', () => {
  assert.equal(siteName('https://youtu.be/abc'), 'YouTube');
  assert.equal(siteName('https://www.weltecho.de/karte'), 'weltecho.de');
});
