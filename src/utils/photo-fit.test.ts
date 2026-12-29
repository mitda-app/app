/// <reference types="node" />
// Run: node --test src/utils/photo-fit.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fitsWhole, imageQuality, placement, showsWhole, thumbImage } from './photo-fit.ts';

test('photos near the frame shape are cropped to fill it', () => {
  assert.equal(showsWhole(4 / 3, 2), false);
  assert.equal(showsWhole(3 / 2, 16 / 9), false);
  assert.equal(showsWhole(1, 1), false);
  assert.equal(showsWhole(2.4, 2), false);
});

test('portrait flyers, square logos and panoramas show whole', () => {
  assert.equal(showsWhole(0.7, 2), true);
  assert.equal(showsWhole(1, 2), true);
  assert.equal(showsWhole(3 / 4, 1), false);
  assert.equal(showsWhole(9 / 16, 1), true);
  assert.equal(showsWhole(4, 1.6), true);
});

test('unknown shapes keep the default fill', () => {
  for (const s of [0, NaN, Infinity / Infinity, -1]) assert.equal(showsWhole(s, 2), false);
});

test('the owner\'s fit wins over the shape', () => {
  assert.equal(fitsWhole(1, 2, { x: 0.5, y: 0.5, zoom: 1, fit: 'fill' }), false);
  assert.equal(fitsWhole(4 / 3, 2, { x: 0.5, y: 0.5, zoom: 1, fit: 'whole' }), true);
  assert.equal(fitsWhole(1, 2, { x: 0.5, y: 0.5, zoom: 1 }), true);
});

test('a centred crop at zoom 1 is a plain fill', () => {
  assert.deepEqual(placement(1, 2, { x: 0.5, y: 0.5, zoom: 1 }), { left: '0%', top: '-50%', width: '100%', height: '200%' });
  assert.deepEqual(placement(4, 2, { x: 0.5, y: 0.5, zoom: 1 }), { left: '-50%', top: '0%', width: '200%', height: '100%' });
});

test('the focus moves into view but never past an edge', () => {
  // A square in a 2:1 frame, focus at the very top: the top edge stays at the top.
  assert.deepEqual(placement(1, 2, { x: 0.5, y: 0, zoom: 1 }), { left: '0%', top: '0%', width: '100%', height: '200%' });
  // Zoom 2 on the top-left corner: twice as big, pinned to that corner.
  assert.deepEqual(placement(2, 2, { x: 0, y: 0, zoom: 2 }), { left: '0%', top: '0%', width: '200%', height: '200%' });
  // Zoom 2, focus at 75 % across: that point lands in the middle.
  assert.deepEqual(placement(2, 2, { x: 0.75, y: 0.5, zoom: 2 }), { left: '-100%', top: '-50%', width: '200%', height: '200%' });
  assert.equal(placement(0, 2, { x: 0.5, y: 0.5, zoom: 1 }), null);
});

test('a thumbnail never shows a stock photo, whose credit has no room there', () => {
  assert.equal(thumbImage({ image: 'a.jpg' }), 'a.jpg');
  assert.equal(thumbImage({ image: 'a.jpg', credit: { license: 'CC BY 4.0' } }), null);
  assert.equal(thumbImage({ image: 'a.jpg', credit: { license: '' } }), 'a.jpg');
  assert.equal(thumbImage({ image: 'a.jpg', noImage: true }), null);
  assert.equal(thumbImage({}), null);
});

test('small uploads get a note, tiny ones are refused, by the short side', () => {
  assert.equal(imageQuality(1920, 1080), 'ok');
  assert.equal(imageQuality(720, 1280), 'ok');
  assert.equal(imageQuality(1200, 719), 'low');
  assert.equal(imageQuality(400, 400), 'low');
  assert.equal(imageQuality(4000, 399), 'bad');
  for (const n of [0, NaN]) assert.equal(imageQuality(n, 500), 'ok');
});
