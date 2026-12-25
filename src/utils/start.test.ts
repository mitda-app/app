/// <reference types="node" />
// Run: node --test src/utils/start.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { coldAt, seenBefore, startRedirect } from './start.ts';

test('a new visitor to / gets the start page', () => {
  assert.equal(startRedirect('https://mitda.de/', null), '/hello');
  assert.equal(startRedirect('https://mitda.de/', 'other=1; mitda_seen=0'), '/hello');
});

test('a returning visitor keeps the feed', () => {
  assert.equal(startRedirect('https://mitda.de/', 'a=b; mitda_seen=1'), null);
  assert.equal(seenBefore('mitda_seen=1'), true);
  assert.equal(seenBefore('xmitda_seen=1'), false);
});

test('a page is cold until something else is opened', () => {
  assert.equal(coldAt('/e/abc', false), true); // the server keeps nothing
  assert.equal(coldAt('/s/sign', true), true);
  assert.equal(coldAt('/p/place', true), true); // the door sign passed on to its place
  assert.equal(coldAt('/language', true), true); // the first visit's question over the page
  assert.equal(coldAt('/p/place', true), true);
  assert.equal(coldAt('/', true), false);
  assert.equal(coldAt('/p/place', true), false); // opened again from the feed
});

test('only the bare / is redirected', () => {
  assert.equal(startRedirect('https://mitda.de/?day=weekend', null), null);
  assert.equal(startRedirect('https://mitda.de/e/abc', null), null);
  assert.equal(startRedirect('https://mitda.de/hello', null), null);
});
