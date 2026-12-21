import assert from 'node:assert/strict';
import { test } from 'node:test';

import { actionOf, badgeOf, noteOk, rowsOf, signerOk, textKey } from './outreach-model.ts';

const place = (placeId: string, stage: 'open' | 'asked' | 'yes' | 'account' | 'no', events = 0, anchor = false) => ({ placeId, stage, events, anchor });

test('no stage picked: today, in the order the server gave', () => {
  const places = [place('a', 'open'), place('b', 'yes'), place('c', 'asked')];
  assert.deepEqual(rowsOf(places, ['b', 'c', 'gone']).map((p) => p.placeId), ['b', 'c']);
});

test('a stage: only its Places, anchors first, then by events', () => {
  const places = [place('few', 'open', 1), place('many', 'open', 9), place('anchor', 'open', 0, true), place('other', 'yes', 50)];
  assert.deepEqual(rowsOf(places, [], 'open').map((p) => p.placeId), ['anchor', 'many', 'few']);
});

test('one badge per row', () => {
  assert.deepEqual(badgeOf({ stage: 'open', due: false }), { key: 'open', tone: 'muted' });
  assert.equal(badgeOf({ stage: 'asked', due: false }).key, 'waiting');
  assert.deepEqual(badgeOf({ stage: 'asked', due: true }), { key: 'due', tone: 'alert' });
  assert.equal(badgeOf({ stage: 'yes', due: false }).key, 'noAccount');
  assert.equal(badgeOf({ stage: 'account', due: false }).key, 'account');
  assert.equal(badgeOf({ stage: 'no', due: false }).key, 'no');
});

test('the button is named by the stage, and gone once it is settled', () => {
  assert.deepEqual((['open', 'asked', 'yes', 'account', 'no'] as const).map(actionOf), ['approach', 'followUp', 'invite', null, null]);
});

test('the text: by way the first time, one for a second try, one for the invitation', () => {
  assert.equal(textKey('open', 'visit', true), 'visit.event');
  assert.equal(textKey('open', 'post', false), 'post.none');
  assert.equal(textKey('open', 'mail', true), 'post.event'); // a mail starts from the card's words
  assert.equal(textKey('open', 'reply', true), 'reply.event');
  assert.equal(textKey('asked', 'post', true), 'again.event');
  assert.equal(textKey('asked', 'visit', false), 'again.none');
  assert.equal(textKey('yes', 'reply', false), 'invite');
});

test('a recorded answer needs a note of 3 to 300 characters and a yes a name', () => {
  assert.equal(noteOk('  ab '), false);
  assert.equal(noteOk('Brief vom 3.1.'), true);
  assert.equal(noteOk('x'.repeat(301)), false);
  assert.equal(signerOk(' J '), false);
  assert.equal(signerOk('Jonas Kramer'), true);
});
