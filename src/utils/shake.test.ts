/// <reference types="node" />
// Run: node --test src/utils/shake.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calm, SHAKE_GAP_MS, SHAKE_REST_MS, SHAKE_WINDOW_MS, shakeStep, type ShakeState } from './shake.ts';

/** Feeds readings of `g` (all on x) at the given times; returns the times a shake was seen. */
function feed(readings: [number, number][]) {
  let state: ShakeState = calm;
  const shakes: number[] = [];
  for (const [at, g] of readings) {
    const r = shakeStep(state, g, 0, 0, at);
    state = r.state;
    if (r.shake) shakes.push(at);
  }
  return shakes;
}

test('three hard jolts within a second are a shake', () => {
  assert.deepEqual(feed([[0, 3], [200, 1], [300, -3], [600, 3]]), [600]);
});

test('the phone at rest, walking and a single bump are no shake', () => {
  assert.deepEqual(feed([[0, 1], [100, 1.4], [200, 1.8], [300, 1]]), []);
  assert.deepEqual(feed([[0, 4], [2000, 4], [4000, 4]]), []);
});

test('readings of one swing count once', () => {
  assert.deepEqual(feed([[0, 3], [SHAKE_GAP_MS / 2, 3], [SHAKE_GAP_MS - 10, 3]]), []);
});

test('jolts spread wider than the window are no shake', () => {
  assert.deepEqual(feed([[0, 3], [SHAKE_WINDOW_MS / 2, 3], [SHAKE_WINDOW_MS + 100, 3]]), []);
});

test('after a shake the phone rests before the next one counts', () => {
  const shakes = feed([[0, 3], [200, 3], [400, 3], [600, 3], [800, 3], [1000, 3], [400 + SHAKE_REST_MS, 3], [600 + SHAKE_REST_MS, 3], [800 + SHAKE_REST_MS, 3]]);
  assert.deepEqual(shakes, [400, 800 + SHAKE_REST_MS]);
});
