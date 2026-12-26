// Run: node --test src/utils/mail-typo.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mailTypo } from './mail-typo.ts';

test('a mistyped provider is put right', () => {
  for (const [typed, meant] of [
    ['lena@gmial.com', 'gmail.com'], ['lena@gmai.com', 'gmail.com'], ['lena@gmaill.com', 'gmail.com'], ['Lena@Gmail.con', 'gmail.com'], ['lena@gmail', 'gmail.com'], ['lena@gmailcom', 'gmail.com'],
    ['lena@hotmial.com', 'hotmail.com'], ['lena@iclod.com', 'icloud.com'], ['lena@outlok.de', 'outlook.de'], ['lena@t-onlin.de', 't-online.de'], ['lena@web', 'web.de'], ['lena@gmail.comm', 'gmail.com'],
  ]) assert.equal(mailTypo(typed), `lena@${meant}`, typed);
});

test('what may well be right is left alone', () => {
  for (const a of ['lena@gmail.com', 'lena@web.de', 'lena@wob.de', 'lena@gmx.ch', 'lena@yahoo.fr', 'lena@yahoo.it', 'lena@bar-ostwind.de', 'lena@tu-chemnitz.de', 'lena@', 'lena', '', 'lena@mitda.de', 'lena@hey.com', 'lena@live.nl'])
    assert.equal(mailTypo(a), undefined, a);
});
