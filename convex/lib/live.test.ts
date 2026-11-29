/// <reference types="node" />
// Run: node --test convex/lib/live.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { almostGone, commitments, dealLeft, eventPhase, STARTING_SOON, TONIGHT_MIN } from './live.ts';

const HOUR = 3_600_000;

test('"Heute was los" needs TONIGHT_MIN separate people, however much one of them does', () => {
  const c = commitments();
  for (let i = 0; i < 10; i++) c.add('bar', 'anna');
  for (let p = 1; p < TONIGHT_MIN - 1; p++) c.add('bar', `p${p}`);
  assert.equal(c.busy('bar'), false);
  c.add('bar', 'last');
  assert.equal(c.busy('bar'), true);
  assert.equal(c.busy('unknown'), false);
});

test('one group is one, whoever of it fixes the plan, redeems the deal and sets the reminder', () => {
  const c = commitments();
  c.add('bar', 'anna'); // fixed the plan
  c.add('bar', 'ben'); // redeemed the deal
  c.add('bar', 'cem'); // set the way-home reminder
  for (const who of ['anna', 'ben', 'cem']) c.join(who, 'plan:1'); // joined after the fact: the order doesn't matter
  assert.equal(c.busy('bar'), false);
  c.add('bar', 'plan:2');
  c.add('bar', 'dana');
  assert.equal(c.busy('bar'), true);
});

test('"Fast weg": little left of a limit others took from, never an untouched or an empty one', () => {
  assert.equal(almostGone(12, 4), false); // more than a quarter
  assert.equal(almostGone(12, 3), true);
  assert.equal(almostGone(100, 4), false); // a quarter of 100 is not "almost gone": at most ALMOST_GONE_MAX
  assert.equal(almostGone(100, 3), true);
  assert.equal(almostGone(2, 1), true);
  assert.equal(almostGone(1, 1), false); // nothing taken yet
  assert.equal(almostGone(5, 0), false); // gone is not "almost"
  assert.equal(dealLeft(undefined, null), 'some');
  assert.equal(dealLeft(5, undefined), 'some');
  assert.equal(dealLeft(5, 0), 'none');
  assert.equal(dealLeft(5, 1), 'few');
  assert.equal(dealLeft(5, 4), 'some');
});

test('an event is about to start, running, or neither', () => {
  const e = { startsAt: 100 * HOUR, endsAt: 102 * HOUR };
  assert.equal(eventPhase(e, e.startsAt - STARTING_SOON - 1), null);
  assert.equal(eventPhase(e, e.startsAt - STARTING_SOON), 'soon');
  assert.equal(eventPhase(e, e.startsAt), 'running');
  assert.equal(eventPhase(e, e.endsAt), null);
  // Without an end it counts as EVENT_MS (two hours), as everywhere in the app.
  assert.equal(eventPhase({ startsAt: e.startsAt }, e.startsAt + HOUR), 'running');
  assert.equal(eventPhase({ startsAt: e.startsAt, endsAt: null }, e.startsAt + 2 * HOUR), null);
});
