/// <reference types="node" />
// Run: node --test src/screens/feed/once-still.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { onceStill } from './once-still.ts';

const MIN = 60_000;

test('onceStill: on time for a list that lies still, a minute after the last move for one that is read', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let y = 0;
  let runs = 0;
  onceStill(10 * MIN, () => y, () => runs++);
  t.mock.timers.tick(10 * MIN);
  assert.equal(runs, 1);
  t.mock.timers.tick(60 * MIN);
  assert.equal(runs, 1);

  onceStill(10 * MIN, () => y, () => runs++);
  y = 300;
  t.mock.timers.tick(10 * MIN);
  y = 600;
  t.mock.timers.tick(MIN);
  assert.equal(runs, 1);
  t.mock.timers.tick(MIN);
  assert.equal(runs, 2);

  const stop = onceStill(MIN, () => y, () => runs++);
  stop();
  t.mock.timers.tick(5 * MIN);
  assert.equal(runs, 2);
});
