/// <reference types="node" />
// Run: node --test convex/lib/story.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { storyCopy } from './story.ts';

const deal = { tiers: [{ minGroupSize: 4, perk: 'Runde Kurze' }], alcoholFree: { tiers: [{ minGroupSize: 4, perk: 'Runde Limo' }] } };
const event = { title: 'Indie Night', startsAt: Date.UTC(2026, 11, 6, 21), place: { name: 'Atomino' }, deal };

test('event sticker: when, place, the first tier', () => {
  const c = storyCopy(event, null);
  assert.equal(c.kicker, 'So., 6.12., 22:00 · Atomino');
  assert.deepEqual(c.hem, { lead: '4+', text: 'Runde Kurze' });
  assert.deepEqual(c.lines, ['Kommt wer mit?']);
  assert.equal(c.seats, null);
  // Alcohol says its age; a brand's round with alcohol only shows its alcohol-free side.
  assert.equal(storyCopy({ ...event, deal: { ...deal, ageMin: 18 } }, null).hem?.text, 'Runde Kurze (ab 18)');
  assert.equal(storyCopy({ ...event, deal: { ...deal, ageMin: 18, brand: {} } }, null).hem?.text, 'Runde Limo');
  assert.equal(storyCopy({ ...event, deal: null, place: null }, null).hem, null);
});

test('round sticker: seats, meeting spot, a reachable deal goal', () => {
  const c = storyCopy(event, { adult: true, people: 3, spotsLeft: 2, meet: 'entrance' });
  assert.deepEqual(c.lines, ['Offene Runde: wir sind 3, noch 2 Plätze.', 'Treffpunkt: vorm Eingang']);
  assert.equal(c.kicker, 'So., 6.12., 22:00 · Atomino');
  assert.deepEqual(c.seats, { taken: 3, free: 2 });
  assert.deepEqual(c.hem, { lead: null, text: 'Noch 1, dann: Runde Kurze' });
  assert.equal(storyCopy(event, { adult: true, people: 1, spotsLeft: 1, meet: null }).hem, null); // 3 missing, 1 seat
  assert.equal(storyCopy(event, { adult: true, people: 4, spotsLeft: 2, meet: 'bar' }).hem, null); // reached
  assert.equal(storyCopy(event, { adult: true, people: 4, spotsLeft: 1, meet: 'bar' }).lines[0], 'Offene Runde: wir sind 4, noch 1 Platz.');
});

test('under-18 round: only the alcohol-free perk, or none', () => {
  assert.equal(storyCopy(event, { adult: false, people: 3, spotsLeft: 2, meet: null }).hem?.text, 'Noch 1, dann: Runde Limo');
  assert.equal(storyCopy({ ...event, deal: { ...deal, alcoholFree: null } }, { adult: false, people: 3, spotsLeft: 2, meet: null }).hem, null);
});
