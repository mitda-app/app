/// <reference types="node" />
// Run: node --test src/screens/surprise/legs.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { LegAnswer } from '../../../convex/lib/transit.ts';
import { arrival, smartMode } from './legs.ts';

const MIN = 60_000;
const BY = 1_000 * MIN;
const go = (mode: 'walk' | 'transit' | 'car', minutes: number, arrives = BY): LegAnswer => ({
  kind: 'ok', mode, minutes, leaves: arrives - minutes * MIN, departs: arrives - minutes * MIN, arrives, lines: [], stop: null, walkMin: 0, live: false,
});
const none: LegAnswer = { kind: 'none' };
const unknown: LegAnswer = { kind: 'unknown' };

test('smartMode: short walks walk, long ones ride, the car only when nothing else works', () => {
  assert.equal(smartMode({ walk: go('walk', 2), transit: go('transit', 8), car: go('car', 3) }, BY, 'transit'), 'walk');
  assert.equal(smartMode({ walk: go('walk', 16), transit: go('transit', 12), car: go('car', 5) }, BY, 'transit'), 'walk');
  assert.equal(smartMode({ walk: go('walk', 25), transit: go('transit', 12), car: go('car', 5) }, BY, 'walk'), 'transit');
  // The ride would be late, the walk is on time.
  assert.equal(smartMode({ walk: go('walk', 25), transit: go('transit', 12, BY + 10 * MIN), car: none }, BY, 'transit'), 'walk');
  assert.equal(smartMode({ walk: go('walk', 50), transit: none, car: go('car', 9) }, BY, 'walk'), 'car');
  assert.equal(smartMode({ walk: unknown, transit: unknown, car: unknown }, BY, 'transit'), 'transit');
  assert.equal(smartMode(undefined, BY, 'walk'), 'walk');
});

test('arrival: a late place moves to the next 5 minutes, a late event says by how much', () => {
  assert.deepEqual(arrival(go('walk', 5), BY, 'place'), { at: BY, late: 0 });
  assert.deepEqual(arrival(go('walk', 5, BY + 7 * MIN), BY, 'place'), { at: BY + 10 * MIN, late: 0 });
  assert.deepEqual(arrival(go('walk', 5, BY + 7 * MIN), BY, 'event'), { at: BY, late: 7 });
  assert.deepEqual(arrival(none, BY, 'event'), { at: BY, late: 0 });
});
