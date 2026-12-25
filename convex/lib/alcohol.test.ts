/// <reference types="node" />
// Run: node --test convex/lib/alcohol.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { badAlcoholWords, guessAgeMin } from './alcohol.ts';

test('badAlcoholWords: heavy drinking and minors are refused', () => {
  for (const text of ['Cocktail-Flatrate', 'Getränkeflat bis 23 Uhr', 'Saufabend', 'Heute wird gesoffen? Besoffen!', 'All-you-can-drink', 'Trinkspiel-Runde', 'Schülerparty mit Shots', 'Abi-Party', 'Säuferrunde']) assert.equal(badAlcoholWords(text), true, text);
});

test('badAlcoholWords: ordinary deals pass', () => {
  for (const text of ['1 Runde Shots aufs Haus', 'Pitcher zum halben Preis', 'Aufsaufend', 'Flatterband', 'Unter 18 gibt’s Limo', 'Happy Hour: 2 für 1', 'Abitur ist vorbei: Sekt für alle', 'Flat White und Eierlikör']) assert.equal(badAlcoholWords(text), false, text);
});

test('spirits words mean 18, and win over beer and wine', () => {
  assert.equal(guessAgeMin('Shots für alle'), 18);
  assert.equal(guessAgeMin('2 JÄGERMEISTER gratis'), 18);
  assert.equal(guessAgeMin('Aperol Spritz 5 €'), 18);
  assert.equal(guessAgeMin('1 Pitcher Bier und eine Runde Kurze'), 18);
  assert.equal(guessAgeMin('Cocktail-Abend: 2 Longdrinks zum Preis von einem'), 18);
});

test('beer and wine words mean 16', () => {
  assert.equal(guessAgeMin('Pitcher-Dienstag'), 16);
  assert.equal(guessAgeMin('1 Flasche Sekt aufs Haus'), 16);
  assert.equal(guessAgeMin('Glühwein, Radler oder Pils.'), 16);
});

test('no keyword, or a keyword only inside another word, leaves the choice open', () => {
  assert.equal(guessAgeMin(''), undefined);
  assert.equal(guessAgeMin('Runde Limo aufs Haus'), undefined);
  assert.equal(guessAgeMin('Quiz in Weinheim'), undefined);
  assert.equal(guessAgeMin('Treffen in der Bierstadt, Eintritt gratis'), undefined);
  assert.equal(guessAgeMin('Ginger Ale und Rumkugeln'), undefined);
  assert.equal(guessAgeMin('Überraschung für die Gruppe'), undefined);
});
