/// <reference types="node" />
// Run: node --test convex/lib/journey.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { profileDone, stageOf, waitingOn } from './journey.ts';

const full = { status: 'published', gaps: [] };
const base = { trusted: false, places: [full], hasContent: true, waiting: 0 };

test('the first open thing names the stage', () => {
  assert.equal(stageOf({ ...base, places: [{ status: 'hidden', gaps: [{ key: 'hours' }] }] }), 'hidden');
  assert.equal(stageOf({ ...base, places: [{ status: 'published', gaps: [{ key: 'tags' }] }] }), 'profile');
  assert.equal(stageOf({ ...base, hasContent: false }), 'first');
  assert.equal(stageOf({ ...base, waiting: 2 }), 'review');
  assert.equal(stageOf(base), 'trust');
  assert.equal(stageOf({ ...base, trusted: true }), 'live');
});

test('a trusted venue still hears about gaps; one without a place is not "hidden"', () => {
  assert.equal(stageOf({ ...base, trusted: true, places: [{ status: 'published', gaps: [{ key: 'hoursDays', days: [1] }] }] }), 'profile');
  assert.equal(stageOf({ ...base, places: [], hasContent: false }), 'first');
});

test('profileDone', () => {
  assert.equal(profileDone([]), 4);
  assert.equal(profileDone([{ key: 'hoursDays', days: [0] }, { key: 'picture' }]), 2);
});

test('waitingOn: ours, the venue’s, or nobody’s', () => {
  assert.equal(waitingOn('hidden'), 'us');
  assert.equal(waitingOn('review'), 'us');
  assert.equal(waitingOn('profile'), 'venue');
  assert.equal(waitingOn('first'), 'venue');
  assert.equal(waitingOn('live'), null);
  assert.equal(waitingOn('trust'), null);
  // Something of its waits for a decision, or it wrote us: ours, whatever the stage.
  assert.equal(waitingOn('profile', 1), 'us');
  assert.equal(waitingOn('live', 0, 2), 'us');
});
