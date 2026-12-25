/// <reference types="node" />
// Run: node --test convex/lib/card.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cardDay, drawable, fitTitle, imageSize, optionMeta, type CardOption } from './card.ts';

const TZ = 'Europe/Berlin';
const at = (d: number, h: number, min = 0) => Date.UTC(2026, 11, d, h - 1, min); // December: UTC+1
const quiz: CardOption = { kind: 'event', title: 'Kneipenquiz', startsAt: at(11, 20), placeName: 'Weltecho', isFree: true, priceMin: null, priceLevel: null, categories: ['quiz'], cancelled: false };

test('cardDay: one night gives its day, also past midnight; two nights give none', () => {
  assert.equal(cardDay([at(11, 20), at(11, 19)], TZ), 'Fr., 11.12.');
  assert.equal(cardDay([at(11, 22), at(12, 1)], TZ), 'Fr., 11.12.');
  assert.equal(cardDay([at(12, 1)], TZ), 'Fr., 11.12.');
  assert.equal(cardDay([at(11, 20), at(12, 20)], TZ), null);
  assert.equal(cardDay([], TZ), null);
});

test('optionMeta: an event, a place by kind and price level, a day only without the headline day', () => {
  assert.equal(optionMeta(quiz, true, TZ), '20:00 · Weltecho · Kostenlos');
  assert.equal(optionMeta({ ...quiz, isFree: false, priceMin: 600 }, false, TZ), 'Fr., 20:00 · Weltecho · ab 6 €');
  const bar: CardOption = { ...quiz, kind: 'place', title: 'Satir', placeName: null, isFree: false, priceLevel: 3, categories: ['bar'] };
  assert.equal(optionMeta(bar, true, TZ), '20:00 · Bar · €€€');
  assert.equal(optionMeta({ ...bar, priceLevel: 2, categories: [] }, true, TZ), '20:00');
  assert.equal(optionMeta({ ...quiz, cancelled: true }, true, TZ), 'Nicht mehr verfügbar');
});

// A stand-in for the renderer: `per` characters a line at the normal size, a fifth more at the small one.
const lines = (per: number) => async (text: string, small: boolean) => Math.ceil(text.length / (small ? per * 1.2 : per));

test('fitTitle: as it is, then one size down, then cut at a word with no punctuation before the ellipsis', async () => {
  assert.deepEqual(await fitTitle('Kneipenquiz', 2, lines(20)), { text: 'Kneipenquiz', small: false });
  assert.deepEqual(await fitTitle('Feierabendkonzert der Robert-Schumann-Philharmonie', 2, lines(22)), { text: 'Feierabendkonzert der Robert-Schumann-Philharmonie', small: true });
  assert.deepEqual(await fitTitle('Offene Bühne für Liedermacherinnen, Songwriter und alle dazwischen', 2, lines(20)), { text: 'Offene Bühne für Liedermacherinnen, Songwriter…', small: true });
  // The cut lands on the comma: it goes, and so does the hyphen of a hyphenated part.
  assert.deepEqual(await fitTitle('Offene Bühne für Liedermacherinnen, Songwriter und alle', 2, lines(15)), { text: 'Offene Bühne für Liedermacherinnen…', small: true });
  assert.deepEqual(await fitTitle('Konzert der Robert-Schumann-Philharmonie Chemnitz', 2, lines(14)), { text: 'Konzert der Robert-Schumann…', small: true });
  // A long title is not measured once per word: as it is, small, then a few halvings.
  let asked = 0;
  const counted = async (text: string, small: boolean) => (asked++, lines(10)(text, small));
  await fitTitle('eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn', 2, counted);
  assert.ok(asked <= 6, String(asked));
  // One word longer than the lines: nothing to cut at, the renderer clamps it.
  assert.deepEqual(await fitTitle('Donaudampfschifffahrtsgesellschaftskapitän', 2, lines(5)), { text: 'Donaudampfschifffahrtsgesellschaftskapitän', small: true });
});

test('imageSize: PNG and JPEG headers, nothing else', () => {
  const png = new Uint8Array(32);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  png.set([0, 0, 0x04, 0x38, 0, 0, 0x02, 0x1c], 16); // 1080 × 540
  assert.deepEqual(imageSize(png), { width: 1080, height: 540 });
  // SOI, an APP0 segment of 4 bytes, then SOF0 with height 600 and width 800.
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0x02, 0x58, 0x03, 0x20, 3, 0, 0, 0, 0]);
  assert.deepEqual(imageSize(jpeg), { width: 800, height: 600 });
  assert.equal(imageSize(new Uint8Array([1, 2, 3, 4])), null);
});

test('drawable: no picture that unpacks to gigabytes', () => {
  const png = (w: number, h: number) => {
    const b = new Uint8Array(33);
    b.set([0x89, 0x50]);
    new DataView(b.buffer).setUint32(16, w);
    new DataView(b.buffer).setUint32(20, h);
    return b;
  };
  assert.equal(drawable(png(4000, 3000)), true);
  assert.equal(drawable(png(23000, 23000)), false);
  assert.equal(drawable(png(65536 + 100, 100)), false); // the low 16 bits alone would read 100 × 100
  assert.equal(drawable(png(100, 0)), false);
  assert.equal(drawable(new Uint8Array(40)), false);
});
