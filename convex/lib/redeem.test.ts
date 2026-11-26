/// <reference types="node" />
// Run: node --test convex/lib/redeem.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkId, pickTier, redeemPerk, soldOut, tally } from './redeem.ts';

const tiers = [
  { minGroupSize: 8, perk: 'Flasche Sekt', perkAlcoholFree: 'Pitcher Limo' },
  { minGroupSize: 4, perk: '4 Shots' },
];

test('pickTier: the highest tier the group reaches', () => {
  assert.equal(pickTier(tiers, 3), null);
  assert.equal(pickTier(tiers, 4)?.perk, '4 Shots');
  assert.equal(pickTier(tiers, 7)?.perk, '4 Shots');
  assert.equal(pickTier(tiers, 8)?.perk, 'Flasche Sekt');
  assert.equal(pickTier(tiers, 50)?.perk, 'Flasche Sekt');
});

test('redeemPerk: group size must be an integer 1–50 that reaches a tier', () => {
  const deal = { tiers };
  for (const n of [0, -1, 2.5, 51, NaN]) assert.equal(redeemPerk(deal, n, 20), 'bad group size');
  assert.equal(redeemPerk(deal, 3, 20), 'group too small');
  assert.deepEqual(redeemPerk(deal, 5, undefined), { perk: '4 Shots', alcoholFree: false });
});

test('redeemPerk: alcohol deals need a known age; too young gets the alcohol-free perk or nothing', () => {
  const deal = { tiers, ageMin: 18, titleAlcoholFree: 'Limo für alle' };
  assert.equal(redeemPerk(deal, 8, undefined), 'age needed');
  assert.deepEqual(redeemPerk(deal, 8, 18), { perk: 'Flasche Sekt', alcoholFree: false });
  assert.deepEqual(redeemPerk(deal, 8, 17), { perk: 'Pitcher Limo', alcoholFree: true });
  // The variant only has the 8-person tier.
  assert.equal(redeemPerk(deal, 5, 17), 'group too small');
  assert.equal(redeemPerk({ tiers, ageMin: 18 }, 8, 17), 'too young');
  assert.equal(redeemPerk({ tiers: [tiers[1]], ageMin: 16, titleAlcoholFree: 'x' }, 8, 15), 'too young');
  assert.equal(redeemPerk({ tiers, requiresAge18: true }, 8, 17), 'too young');
  assert.deepEqual(redeemPerk({ tiers, ageMin: 16 }, 4, 16), { perk: '4 Shots', alcoholFree: false });
});

test('soldOut: no limit when unset', () => {
  assert.equal(soldOut(999, undefined), false);
  assert.equal(soldOut(9, 10), false);
  assert.equal(soldOut(10, 10), true);
});

test('checkId: alcohol deal and the regular perk', () => {
  assert.equal(checkId({ ageMin: 16 }, false), true);
  assert.equal(checkId({ ageMin: 16 }, true), false);
  assert.equal(checkId({}, false), false);
});

test('tally: groups and guests of 7 and 30 days', () => {
  const DAY = 86_400_000;
  const now = 100 * DAY;
  const rows = [1, 6, 8, 29, 31].map((d) => ({ _creationTime: now - d * DAY, groupSize: 4 }));
  assert.deepEqual(tally(rows, now), { week: 2, month: 4, guestsWeek: 8, guestsMonth: 16 });
});
