/// <reference types="node" />
// Run: node --test src/utils/nudge.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DAY } from '../../convex/lib/time.ts';
import { canNudge, dismissed } from './nudge.ts';

test('a dismissal snoozes only that trigger for a week', () => {
  const s = dismissed({}, 'vote', 0);
  assert.equal(canNudge(s, 'vote', DAY), false);
  assert.equal(canNudge(s, 'deal', DAY), true);
  assert.equal(canNudge(s, 'vote', 7 * DAY), true);
});

test('two dismissals in a row pause every trigger for 30 days', () => {
  const s = dismissed(dismissed({}, 'vote', 0), 'deal', 0);
  assert.equal(canNudge(s, 'plan', 29 * DAY), false);
  assert.equal(canNudge(s, 'plan', 30 * DAY), true);
  assert.equal(s.streak, 0);
});
