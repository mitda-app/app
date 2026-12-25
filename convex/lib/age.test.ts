/// <reference types="node" />
// Run: node --test convex/lib/age.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ageAt, dealAgeMin, dealFor, fitsAge } from './age.ts';

test('ageAt: the birthday counts from the month after the birth month', () => {
  const nov2008 = { year: 2008, month: 11 };
  assert.equal(ageAt(nov2008, Date.UTC(2026, 10, 30, 23)), 17);
  assert.equal(ageAt(nov2008, Date.UTC(2026, 11, 1)), 18);
  assert.equal(ageAt({ year: 2008, month: 12 }, Date.UTC(2026, 11, 31)), 17);
  assert.equal(ageAt({ year: 2008, month: 12 }, Date.UTC(2027, 0, 1)), 18);
  assert.equal(ageAt({ year: 2026, month: 11 }, Date.UTC(2026, 10, 26)), -1);
});

test('fitsAge: unknown fits everything, limits are inclusive', () => {
  assert.equal(fitsAge({ ageMin: 18 }, undefined), true);
  assert.equal(fitsAge({ ageMin: 18, ageMax: null }, 17), false);
  assert.equal(fitsAge({ ageMin: 18 }, 18), true);
  assert.equal(fitsAge({ ageMax: 17 }, 17), true);
  assert.equal(fitsAge({ ageMax: 17 }, 18), false);
  assert.equal(fitsAge({}, 3), true);
});

test('dealFor: full, alcohol-free variant, or nothing', () => {
  const variant = { title: 'Limo' };
  const deal = { title: 'Shots', ageMin: 18, alcoholFree: variant };
  assert.deepEqual(dealFor(deal, undefined), { kind: 'full', deal });
  assert.deepEqual(dealFor(deal, 18), { kind: 'full', deal });
  assert.deepEqual(dealFor(deal, 17), { kind: 'alcoholFree', deal: variant });
  assert.equal(dealFor({ ...deal, alcoholFree: null }, 17), null);
  assert.equal(dealFor({ ageMin: null, alcoholFree: null }, 12)?.kind, 'full');
});

test('dealFor: a round of a brand with alcohol only goes to a known 18+', () => {
  const variant = { title: 'Limo' };
  const round = { title: 'Bier', ageMin: 16, alcoholFree: variant, brand: { name: 'Brauerei' } };
  assert.equal(dealFor(round, 18)?.kind, 'full');
  for (const age of [undefined, 14, 16, 17]) assert.equal(dealFor(round, age)?.kind, 'alcoholFree');
  assert.equal(dealFor({ ...round, alcoholFree: null }, undefined), null);
  // Without alcohol the brand's round is for everyone; a Place's own beer stays from 16 and on show.
  assert.equal(dealFor({ ...round, ageMin: null }, undefined)?.kind, 'full');
  assert.equal(dealFor({ ...round, brand: null }, 16)?.kind, 'full');
});

test('dealAgeMin: old rows with requiresAge18 read as 18', () => {
  assert.equal(dealAgeMin({ requiresAge18: true }), 18);
  assert.equal(dealAgeMin({ requiresAge18: false }), undefined);
  assert.equal(dealAgeMin({ ageMin: 16, requiresAge18: true }), 16);
});
