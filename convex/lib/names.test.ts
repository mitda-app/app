import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkPublicName, nameProblem } from './names.ts';

test('ordinary names, plan names and list titles pass', () => {
  for (const ok of [
    'Lena', 'Lena M.', 'Max 2', 'Jürgen', 'Anaï', 'Schwarzenegger', 'Scunthorpe', 'Cocktails am Freitag', 'Marsch durch die Stadt', '5 Minuten',
    'Niger', 'Ansporn', 'Therapist', 'Schlamperei', 'Nazis raus', 'Sex on the Beach', 'Silvester 2026/2027', 'Geburtstag 05.12.2026', 'Shiitake Ramen',
    'Dicke Party', 'Essen @ Weltecho', 'Gemerkt', 'WG 4.OG', 'Lena K', 'Assistenten', 'Kassel',
  ]) {
    assert.equal(nameProblem(ok), null, ok);
  }
});

test('insults and slurs are refused, also in simple disguise', () => {
  for (const bad of [
    'Hurensohn', 'hurens0hn', 'HURENSÖHNE', 'Fotze', 'Fötze', 'fuck you', 'fuuuuck', 'f u c k', 'f.u.c.k', 'F1cker', 'Wichser', 'huren sohn',
    'n1gg3r', 'Nigga', 'Neger', 'Schwuchtel', 'schwuchteeel', 'A r s c h', 'Arschloch', 'cunt', 'sl1ut', 'slut', 'h1tler', 'H!tler', 'Bitch', 'Porno',
    'der rapist', 'Missgeburt', 'kys',
  ]) {
    assert.equal(nameProblem(bad), 'rude', bad);
  }
});

test('phone numbers, links and handles do not belong in a name', () => {
  for (const bad of ['0371 123456', '+49 171 1234567', 'Lena 01711234567', 'ruf an 0171/123 45 67', 'www.lena.de', 'https://x.y', 'insta.com/lena', 'lena@mail.de', 'Lena @lena_04', 't.me/lena']) {
    assert.equal(nameProblem(bad), 'contact', bad);
  }
});

test('checkPublicName returns the name or throws its code', () => {
  assert.equal(checkPublicName('Lena'), 'Lena');
  assert.throws(() => checkPublicName('Hurensohn'), /bad words/);
  assert.throws(() => checkPublicName('0371 123456'), /no contact/);
});
