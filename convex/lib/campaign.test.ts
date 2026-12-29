/// <reference types="node" />
// Run: node --test convex/lib/campaign.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { campaignDeal, checkCampaign, contrast, full, joinWeekdays, lookProblem, PLACES_MAX, placesMax, SHARE_MAX, shareOk, type CampaignInput } from './campaign.ts';

const input: CampaignInput = {
  brand: ' Hopfenhof ',
  color: '#0f3d2e',
  onColor: '#F6EBCB',
  accent: '#E8AE2D',
  title: 'Hopfenhof-Runde',
  minGroupSize: 4,
  perk: 'Eine Runde Helles',
  perkAlcoholFree: 'Eine Runde Fassbrause',
  ageMin: 16,
  validWeekdays: [4, 1, 2, 2, 3],
  validFromTime: '18:00',
  validToTime: '22:00',
  validFromDate: 1,
  validToDate: 2,
  rounds: 500,
  perPlace: 60,
  delivery: 'us',
};

test('contrast: black on white is 21, a colour on itself 1', () => {
  assert.equal(Math.round(contrast('#000000', '#FFFFFF')), 21);
  assert.equal(contrast('#A5467C', '#a5467c'), 1);
});

test('lookProblem: text needs 4.5, the mark 3', () => {
  assert.equal(lookProblem(input), null);
  assert.equal(lookProblem({ ...input, onColor: 'cream' }), 'bad colours');
  assert.equal(lookProblem({ ...input, onColor: '#2A6B55' }), 'low contrast');
  assert.equal(lookProblem({ ...input, accent: '#1B5440' }), 'low accent');
});

test('checkCampaign: cleans, and refuses what a deal could not hold', () => {
  const c = checkCampaign(input);
  assert.equal(c.brand, 'Hopfenhof');
  assert.equal(c.color, '#0F3D2E');
  assert.deepEqual(c.validWeekdays, [1, 2, 3, 4]);
  const bad = (patch: Partial<CampaignInput>, code: string) => assert.throws(() => checkCampaign({ ...input, ...patch }), { data: code });
  bad({ validWeekdays: [] }, 'bad weekdays');
  bad({ validToDate: 0 }, 'bad dates');
  bad({ perPlace: 501 }, 'bad limit');
  bad({ rounds: 10_000, perPlace: SHARE_MAX + 1 }, 'bad limit');
  bad({ ageMin: undefined }, 'bad alcohol-free');
  bad({ minGroupSize: 1 }, 'bad tiers');
});

test('campaignDeal: one tier, the share as a cap for good, the venue picks its nights', () => {
  const d = campaignDeal(checkCampaign(input), [2, 3, 6]);
  assert.deepEqual(d.validWeekdays, [2, 3]);
  assert.deepEqual(d.cap, { count: 60, period: 'ever' });
  assert.deepEqual(d.tiers, [{ minGroupSize: 4, perk: 'Eine Runde Helles', perkAlcoholFree: 'Eine Runde Fassbrause' }]);
  assert.equal(d.titleAlcoholFree, 'Hopfenhof-Runde');
  assert.deepEqual(d.brand, { name: 'Hopfenhof', color: '#0F3D2E', onColor: '#F6EBCB', accent: '#E8AE2D' });
  assert.deepEqual(joinWeekdays([1, 2], [6]), [1, 2]);
});

test('placesMax: joining stops before the rounds are promised twice', () => {
  assert.equal(placesMax({ rounds: 500, perPlace: 60 }), 8);
  assert.equal(placesMax({ rounds: 10_000, perPlace: 1 }), PLACES_MAX);
});

test('shares: a refill counts against the campaign, and joining stops when no share is left', () => {
  const c = { rounds: 100, perPlace: 20 };
  assert.equal(full(c, [20, 20, 20, 20]), false);
  assert.equal(full(c, [20, 20, 20, 25]), true); // 15 left: not a whole share
  assert.equal(full({ rounds: 10_000, perPlace: 1 }, Array(PLACES_MAX).fill(1)), true); // rounds left, but no more venues than its lists read
  assert.equal(shareOk({ rounds: 10_000 }, [], 0, SHARE_MAX + 1), false);
  assert.equal(shareOk(c, [20, 20], 20, 60), true);
  assert.equal(shareOk(c, [20, 20], 20, 61), false); // past the campaign's rounds
  assert.equal(shareOk(c, [], 20, 20), false); // nothing new to give out
});
