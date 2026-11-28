/// <reference types="node" />
// Run: node --test convex/lib/disposable.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isDisposable } from './disposable.ts';

test('throwaway domains are caught, case and spaces aside, subdomains included', () => {
  assert.equal(isDisposable('a@mailinator.com'), true);
  assert.equal(isDisposable(' A@YopMail.com '), true);
  assert.equal(isDisposable('a@inbox.mailinator.com'), true);
});

test('real providers and look-alikes pass', () => {
  assert.equal(isDisposable('a@gmail.com'), false);
  assert.equal(isDisposable('a@web.de'), false);
  assert.equal(isDisposable('a@privaterelay.appleid.com'), false);
  assert.equal(isDisposable('a@notyopmail.com'), false);
  assert.equal(isDisposable('a@com'), false);
});
