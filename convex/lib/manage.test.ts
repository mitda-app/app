/// <reference types="node" />
// Run: node --test convex/lib/manage.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkDeal, checkEvent, publishState } from './manage.ts';

const event = { title: ' Quiz  Night ', startsAt: 1000, categories: ['quiz', 'quiz ', ''], isFree: false };
const deal = { title: 'Pitcher', validWeekdays: [5, 1, 5], requiresAge18: true, tiers: [{ minGroupSize: 4, perk: 'Pitcher' }] };

test('events: trimmed, free clears prices, limits hold', () => {
  const ok = checkEvent({ ...event, priceMin: 500, priceMax: 900, ticketUrl: 'https://example.com/t' });
  assert.equal(ok.title, 'Quiz Night');
  assert.deepEqual(ok.categories, ['quiz']);
  assert.equal(ok.priceMax, 900);
  assert.equal(checkEvent({ ...event, isFree: true, priceMin: 500 }).priceMin, undefined);
  for (const bad of [
    { title: 'x' },
    { endsAt: 1000 },
    { priceMin: -1 },
    { priceMin: 5.5 },
    { priceMin: 900, priceMax: 500 },
    { ageMin: 22 },
    { ticketUrl: 'javascript:alert(1)' },
    { ticketUrl: 'ftp://example.com' },
  ]) {
    assert.throws(() => checkEvent({ ...event, ...bad }), JSON.stringify(bad));
  }
});

test('deals: weekdays deduped, tiers sorted and checked', () => {
  const ok = checkDeal({
    ...deal,
    validFromTime: '18:00',
    tiers: [
      { minGroupSize: 6, perk: 'Zwei Pitcher', price: 2800, regularPrice: 4400 },
      { minGroupSize: 4, perk: 'Pitcher' },
    ],
  });
  assert.deepEqual(ok.validWeekdays, [1, 5]);
  assert.deepEqual(ok.tiers[0], { minGroupSize: 4, perk: 'Pitcher' });
  assert.equal(ok.tiers[1].regularPrice, 4400);
  const tier = deal.tiers[0];
  for (const bad of [
    { validWeekdays: [0] },
    { validFromTime: '24:00' },
    { validToTime: '9:00' },
    { validFromDate: 2, validToDate: 1 },
    { maxRedemptionsPerDay: 0 },
    { description: 'x'.repeat(501) },
    { tiers: [] },
    { tiers: Array.from({ length: 7 }, (_, i) => ({ ...tier, minGroupSize: i + 2 })) },
    { tiers: [tier, tier] },
    { tiers: [{ ...tier, minGroupSize: 1 }] },
    { tiers: [{ ...tier, perk: 'x' }] },
    { tiers: [{ ...tier, price: 1500, regularPrice: 1500 }] },
  ]) {
    assert.throws(() => checkDeal({ ...deal, ...bad }), JSON.stringify(bad));
  }
});

test('publishing: admins and trusted venues go live, the rest waits', () => {
  const live = { status: 'published', review: undefined };
  const waits = { status: 'draft', review: 'pending' };
  assert.deepEqual(publishState({ asAdmin: false, needsReview: true }, undefined, 'published'), waits);
  assert.deepEqual(publishState({ asAdmin: false, needsReview: false }, undefined, 'published'), live);
  assert.deepEqual(publishState({ asAdmin: true, needsReview: false }, 'rejected', 'published'), live);
  // A rejected or still pending item of a now-trusted venue goes back to the queue, not live.
  assert.deepEqual(publishState({ asAdmin: false, needsReview: false }, 'rejected', 'published'), waits);
  assert.deepEqual(publishState({ asAdmin: false, needsReview: false }, 'pending', 'published'), waits);
});
