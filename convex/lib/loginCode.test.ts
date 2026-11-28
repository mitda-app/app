/// <reference types="node" />
// Run: node --test convex/lib/loginCode.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkCode, MAX_TRIES, newCode } from './loginCode.ts';

const row = { code: '042137', tries: 0, expiresAt: 1000 };

test('checkCode: right digits, spaces and dashes ignored', () => {
  assert.equal(checkCode(row, '042137', 0), 'ok');
  assert.equal(checkCode(row, ' 042 137', 0), 'ok');
  assert.equal(checkCode(row, '042-137', 0), 'ok');
});

test('checkCode: wrong, then out of tries', () => {
  assert.equal(checkCode(row, '000000', 0), 'wrong');
  assert.equal(checkCode({ ...row, tries: MAX_TRIES - 2 }, '000000', 0), 'wrong');
  assert.equal(checkCode({ ...row, tries: MAX_TRIES - 1 }, '000000', 0), 'tooMany');
  assert.equal(checkCode(row, '', 0), 'wrong');
});

test('checkCode: no row or expired', () => {
  assert.equal(checkCode(null, '042137', 0), 'expired');
  assert.equal(checkCode(row, '042137', 1000), 'expired');
});

test('newCode: six digits', () => {
  for (let i = 0; i < 200; i++) assert.match(newCode(), /^\d{6}$/);
});
