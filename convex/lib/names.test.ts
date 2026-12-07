import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkPersonName, checkPublicName, nameProblem, personNameProblem } from './names.ts';

test('ordinary names, plan names and list titles pass', () => {
  for (const ok of [
    'Lena', 'Lena M.', 'Max 2', 'Jürgen', 'Anaï', 'Schwarzenegger', 'Scunthorpe', 'Cocktails am Freitag', 'Marsch durch die Stadt', '5 Minuten',
    'Niger', 'Ansporn', 'Therapist', 'Schlamperei', 'Nazis raus', 'Sex on the Beach', 'Silvester 2026/2027', 'Geburtstag 05.12.2026', 'Shiitake Ramen',
    'Dicke Party', 'Essen @ Weltecho', 'Gemerkt', 'WG 4.OG', 'Lena K', 'Assistenten', 'Kassel',
    // Review round: real surnames, innocent words, list titles that name a topic, words that are no contact.
    'Fickert', 'Ficker', 'Fick', 'Ficke', 'Fickel', 'Fickentscher', 'Wichsmann', 'Dr. Fick', 'Lena Fickert', 'Anal-ytics', 'Snigger', 'Retardant',
    'Vergewaltigung Prävention', 'Hitlerjugend Museum', 'Paedophilie Aufklärung', '@home', 'Bier @lokal', 'Lena.co', 'Brunch.at', 'Hotel 5***', 'Fukuoka', 'Max 88',
  ]) {
    assert.equal(nameProblem(ok), null, ok);
  }
});

test('insults and slurs are refused, also in simple disguise', () => {
  for (const bad of [
    'Hurensohn', 'hurens0hn', 'HURENSÖHNE', 'Fotze', 'Fötze', 'fuck you', 'fuuuuck', 'f u c k', 'f.u.c.k', 'F1ckt', 'Wichser', 'huren sohn',
    'n1gg3r', 'Nigga', 'Neger', 'Schwuchtel', 'schwuchteeel', 'A r s c h', 'Arschloch', 'cunt', 'sl1ut', 'slut', 'h1tler', 'H!tler', 'Bitch', 'Porno',
    'der rapist', 'Missgeburt', 'kys',
    // Review round: more disguises and the stems that were missing.
    'ｆｕｃｋ', 'fu\u200bck', 'fu\u0441k', 'f*ck', 'phuck', 'fuk', 'Wixa', 'Nazi', 'Spastiker', 'cuntface', 'Cocksucker', '88', '1488',
    'ficken', 'fickt', 'Kinderficker', 'fick dich', 'huren-sohn', 'du retard', 'Retarded',
  ]) {
    assert.equal(nameProblem(bad), 'rude', bad);
  }
});

test('phone numbers, links and handles do not belong in a name', () => {
  for (const bad of ['0371 123456', '+49 171 1234567', 'Lena 01711234567', 'ruf an 0171/123 45 67', 'www.lena.de', 'https://x.y', 'insta.com/lena', 'lena@mail.de', 'Lena @lena_04', 't.me/lena']) {
    assert.equal(nameProblem(bad), 'contact', bad);
  }
});

test('an account name is checked by its first name, the only part others see', () => {
  assert.equal(personNameProblem('Lena Fickert'), null);
  assert.equal(personNameProblem('Lena Hurensohn'), null);
  assert.equal(personNameProblem('Hurensohn Lena'), 'rude');
  assert.equal(checkPersonName('Lena Wichsmann'), 'Lena Wichsmann');
  assert.throws(() => checkPersonName('fuck'), /bad words/);
});

test('checkPublicName returns the name or throws its code', () => {
  assert.equal(checkPublicName('Lena'), 'Lena');
  assert.throws(() => checkPublicName('Hurensohn'), /bad words/);
  assert.throws(() => checkPublicName('0371 123456'), /no contact/);
});
