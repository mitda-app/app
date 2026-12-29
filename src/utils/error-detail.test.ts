/// <reference types="node" />
// Run: node --test src/utils/error-detail.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fullError, shortError } from './error-detail.ts';

const server = new Error('[CONVEX Q(feed:list)] [Request ID: 1a2b] Server Error\nUncaught Error: boom\n    at handler (../convex/feed.ts:12:3)\n\n  Called by client');

test('fullError: the backend\'s message whole, without the phone\'s stack', () => {
  assert.equal(fullError(server), server.message);
});

test('fullError: an error of the app with its stack, the message once', () => {
  const e = new TypeError('x is undefined');
  assert.equal(fullError(e), e.stack);
  e.stack = 'render@app.js:1:2'; // Safari
  assert.equal(fullError(e), 'TypeError: x is undefined\nrender@app.js:1:2');
  assert.equal(fullError('gone'), 'gone');
});

test('shortError: one line, no stack', () => {
  assert.equal(shortError(server), '[CONVEX Q(feed:list)] [Request ID: 1a2b] Server Error Uncaught Error: boom');
  assert.equal(shortError(new Error('')), '');
});
