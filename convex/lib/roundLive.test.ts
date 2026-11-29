/// <reference types="node" />
// Run: node --test convex/lib/roundLive.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { liveWindow, parseRoundPush, roundLivePayload, type RoundLiveState } from './roundLive.ts';

const HOUR = 3_600_000;
const state: RoundLiveState = { meetAt: 10 * HOUR, spot: 'entrance', here: ['Lena'], total: 3, status: 'on' };

test('the live window runs from 3 h before to 3 h after the meeting', () => {
  assert.equal(liveWindow(10 * HOUR, 6.9 * HOUR), false);
  assert.equal(liveWindow(10 * HOUR, 7 * HOUR), true);
  assert.equal(liveWindow(10 * HOUR, 12.9 * HOUR), true);
  assert.equal(liveWindow(10 * HOUR, 13 * HOUR), false);
});

test('payload: update before the end, end when off or over', () => {
  assert.equal(roundLivePayload(state, 9 * HOUR).aps.event, 'update');
  assert.equal(roundLivePayload({ ...state, status: 'off' }, 9 * HOUR).aps.event, 'end');
  assert.equal(roundLivePayload(state, 14 * HOUR).aps.event, 'end');
  assert.equal(roundLivePayload(state, 9 * HOUR).aps['content-state'].name, 'Runde');
});

test('parseRoundPush takes objects and strings, rejects the rest', () => {
  assert.deepEqual(parseRoundPush({ type: 'round', roundId: 'r1', state }), { roundId: 'r1', state });
  assert.deepEqual(parseRoundPush({ body: JSON.stringify({ type: 'round', roundId: 'r1', state: JSON.stringify(state) }) }), { roundId: 'r1', state });
  assert.equal(parseRoundPush({ type: 'heimweg', state }), null);
  assert.equal(parseRoundPush({ type: 'round', roundId: 'r1', state: { meetAt: 'x' } }), null);
  assert.equal(parseRoundPush(null), null);
});
