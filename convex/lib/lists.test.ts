/// <reference types="node" />
// Run: node --test convex/lib/lists.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isOverEvent, overAt } from './plan.ts';
import { currentItems, LIST_MAX_ITEMS, toggleItem } from './social.ts';
import { DAY, HOUR } from './time.ts';

const over = 100; // now: what ended before it is over

test('a saved event is over by its end, an evening 6 h after its start', () => {
  const now = Date.UTC(2026, 11, 7, 12);
  const night = { startsAt: now - 7 * HOUR };
  const lateNight = { startsAt: now - 5 * HOUR };
  const exhibition = { startsAt: now - 7 * DAY, endsAt: now + 30 * DAY };
  const closed = { startsAt: now - 30 * DAY, endsAt: now - HOUR };
  const shortGig = { startsAt: now - 3 * HOUR, endsAt: now - 2 * HOUR }; // ended, but its evening still counts
  assert.equal(isOverEvent(night, now), true);
  assert.equal(isOverEvent(lateNight, now), false);
  assert.equal(isOverEvent(exhibition, now), false); // the bug: dropped at the next save because it opened last week
  assert.equal(isOverEvent(closed, now), true);
  assert.equal(isOverEvent(shortGig, now), false);
  assert.equal(isOverEvent({ startsAt: now - 7 * HOUR, endsAt: null }, now), true);
  assert.deepEqual(currentItems(['night', 'exhibition'], [overAt(night), overAt(exhibition)], now), ['exhibition']);
});

test('a list keeps what it still shows: places, coming events', () => {
  assert.deepEqual(currentItems(['past', 'place', 'gone', 'coming'], [50, null, undefined, 150], over), ['place', 'coming']);
  assert.deepEqual(currentItems([], [], over), []);
});

test('a list full of past events takes a new save', () => {
  const full = Array.from({ length: LIST_MAX_ITEMS }, (_, i) => ({ kind: 'event' as const, id: String(i) }));
  const fresh = { kind: 'event' as const, id: 'new' };
  assert.throws(() => toggleItem(full, fresh)); // the bug: "Die Liste ist voll" on a list that looks empty
  const shown = currentItems(
    full,
    full.map(() => 50),
    over,
  );
  assert.deepEqual(toggleItem(shown, fresh), [fresh]);
});

test('a list full of things to come is still full', () => {
  const full = Array.from({ length: LIST_MAX_ITEMS }, (_, i) => ({ kind: 'event' as const, id: String(i) }));
  const shown = currentItems(
    full,
    full.map(() => 150),
    over,
  );
  assert.throws(() => toggleItem(shown, { kind: 'event' as const, id: 'new' }));
});
