/// <reference types="node" />
// Run: node --test convex/lib/awareness.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { claim, decided, hasSignal, signals } from './awareness.ts';

test('signals: known keys only, once, in list order', () => {
  assert.deepEqual(signals(['quiet_room', 'safe', 'awareness_team'], ['quiet_room'], undefined), ['awareness_team', 'quiet_room']);
});

test('a venue\'s new claim waits, the live set stays', () => {
  assert.deepEqual(claim(['free_water', 'queer_friendly'], [['free_water']], false), {
    awareness: ['free_water'],
    awarenessPending: ['queer_friendly'],
    awarenessNote: undefined,
  });
});

test('removing a signal is live at once and leaves nothing waiting', () => {
  assert.deepEqual(claim([], [['free_water', 'quiet_room']], false), { awareness: undefined, awarenessPending: undefined, awarenessNote: undefined });
});

test('a waiting signal that is unticked again is dropped', () => {
  // The form sends live + waiting ticks; only what is still ticked and not approved waits.
  assert.equal(claim(['free_water'], [['free_water']], false).awarenessPending, undefined);
});

test('an event needs no new check for what its place or its venue already has approved', () => {
  const r = claim(['awareness_team', 'free_water', 'quiet_room'], [undefined, ['free_water'], ['awareness_team']], false);
  assert.deepEqual(r.awareness, ['awareness_team', 'free_water']);
  assert.deepEqual(r.awarenessPending, ['quiet_room']);
});

test('an admin\'s edit is live at once', () => {
  assert.deepEqual(claim(['quiet_room', 'approachable'], [], true).awareness, ['approachable', 'quiet_room']);
  assert.equal(claim(['quiet_room'], [], true).awarenessPending, undefined);
});

test('free text is refused', () => {
  assert.throws(() => claim(['free_water', 'Ist Luisa hier?'], [], true), /bad awareness/);
});

test('approval publishes the waiting signals, rejection keeps the live ones and the reason', () => {
  const doc = { awareness: ['free_water'], awarenessPending: ['awareness_team'] };
  assert.deepEqual(decided(doc, true), { awareness: ['awareness_team', 'free_water'], awarenessPending: undefined, awarenessNote: undefined });
  assert.deepEqual(decided(doc, false, 'Kein Team vor Ort'), { awareness: ['free_water'], awarenessPending: undefined, awarenessNote: 'Kein Team vor Ort' });
  assert.equal(decided({ awarenessPending: ['quiet_room'] }, false).awareness, undefined);
});

test('badge: the event\'s own signals or its place\'s; waiting ones never count', () => {
  assert.equal(hasSignal({}, { awareness: ['quiet_room'] }), true);
  assert.equal(hasSignal({ awareness: [] }, null), false);
  assert.equal(hasSignal({ awarenessPending: ['quiet_room'] } as { awareness?: string[] }), false);
});
