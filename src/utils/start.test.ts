/// <reference types="node" />
// Run: node --test src/utils/start.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { seenBefore, startRedirect } from './start.ts';

test('a new visitor to / gets the start page', () => {
  assert.equal(startRedirect('https://mitda.de/', null), '/hallo');
  assert.equal(startRedirect('https://mitda.de/', 'other=1; mitda_seen=0'), '/hallo');
});

test('a returning visitor keeps the feed', () => {
  assert.equal(startRedirect('https://mitda.de/', 'a=b; mitda_seen=1'), null);
  assert.equal(seenBefore('mitda_seen=1'), true);
  assert.equal(seenBefore('xmitda_seen=1'), false);
});

test('only the bare / is redirected', () => {
  assert.equal(startRedirect('https://mitda.de/?day=weekend', null), null);
  assert.equal(startRedirect('https://mitda.de/e/abc', null), null);
  assert.equal(startRedirect('https://mitda.de/hallo', null), null);
});
