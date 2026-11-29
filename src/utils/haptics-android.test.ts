/// <reference types="node" />
// Run: node --test src/utils/haptics-android.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { androidHaptic } from './haptics-android.ts';

test('newest constants on Android 14+', () => {
  assert.equal(androidHaptic('select', 34), 'segment-tick');
  assert.equal(androidHaptic('toggleOn', 35), 'toggle-on');
  assert.equal(androidHaptic('toggleOff', 34), 'toggle-off');
});

test('Android 11 to 13 use confirm / reject, never an API 34 constant', () => {
  assert.equal(androidHaptic('success', 30), 'confirm');
  assert.equal(androidHaptic('error', 33), 'reject');
  assert.equal(androidHaptic('select', 33), 'clock-tick');
  assert.equal(androidHaptic('toggleOn', 31), 'confirm');
});

test('Android 8 to 10 only use constants from API 1', () => {
  for (const kind of ['tap', 'tick', 'select', 'toggleOn', 'toggleOff', 'success', 'error'] as const) {
    assert.match(androidHaptic(kind, 26), /^(virtual-key|clock-tick|context-click|long-press)$/);
  }
});
