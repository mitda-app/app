// Run: node --test scripts/maps-browser.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { coordsOf, keyOf, serially, sized, unwrap, within } from './maps-browser.mjs';

const BRAUCLUB = 'https://www.google.com/maps/place/Brauclub/@50.8332827,12.9210888,17z/data=!3m1!4b1!4m6!3m5!1s0x47a7465c3c756209:0xf4a96469e1f14f61!8m2!3d50.8332821!4d12.9210881!16s';

test("the place's own pin before the map's centre, and its Maps id", () => {
  assert.deepEqual(coordsOf(BRAUCLUB), { lat: 50.8332821, lng: 12.9210881 });
  assert.deepEqual(coordsOf('https://www.google.com/maps/search/x/@50.81,12.9,13z'), { lat: 50.81, lng: 12.9 });
  assert.equal(coordsOf('https://www.google.com/maps/place/data=!4m2!3m1!1s0x1:0x2'), null);
  assert.equal(keyOf(BRAUCLUB), '0x47a7465c3c756209:0xf4a96469e1f14f61');
  assert.equal(keyOf('https://www.google.com/maps/search/?api=1&query=x'), undefined);
});

test("Google's redirect is the address it points at", () => {
  assert.equal(unwrap('https://www.google.com/url?q=https://lokomov.de/&sa=U'), 'https://lokomov.de/');
  assert.equal(unwrap('http://brauclub.de/'), 'http://brauclub.de/');
  assert.equal(unwrap(undefined), undefined);
});

test('a photo at another size', () => {
  const thumb = 'https://lh3.googleusercontent.com/gps-cs-s/ALf8eb6WL0D-X_y=w203-h269-k-no';
  assert.equal(sized(thumb, 1600, 1200), 'https://lh3.googleusercontent.com/gps-cs-s/ALf8eb6WL0D-X_y=w1600-h1200-k-no');
  assert.equal(sized('https://lh3.googleusercontent.com/p/AF1Qip', 512, 384), 'https://lh3.googleusercontent.com/p/AF1Qip=w512-h384-k-no');
});

test('a tab that hangs is an error, not a wait without end', async () => {
  await assert.rejects(within(20, new Promise(() => {})), /Timeout/);
  assert.equal(await within(1000, Promise.resolve(1)), 1);
});

test('a request nobody waits for any more is skipped, without a browser', async () => {
  let ran = false;
  await assert.rejects(serially(() => (ran = true), () => true), /caller gone/);
  assert.equal(ran, false);
});
