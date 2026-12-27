/// <reference types="node" />
// Run: node --test convex/lib/redeem.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { activated, blockedUntil, blockFrom, canDispute, checkId, counted, dealCap, DISPUTE_MS, given, guestLimit, holdsSpot, locationVerdict, nearVenue, nextPeriod, nightOf, periodStart, pickTier, redeemPerk, tally, TRIAL_MAX, trialsUsed, used } from './redeem.ts';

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

test('nightOf: the night runs to 06:00 city time', () => {
  assert.equal(nightOf(Date.parse('2026-11-27T23:30:00Z'), 'Europe/Berlin'), '2026-11-27'); // Sat 00:30 = Friday night
  assert.equal(nightOf(Date.parse('2026-11-28T04:59:00Z'), 'Europe/Berlin'), '2026-11-27'); // Sat 05:59 = Friday night
  assert.equal(nightOf(Date.parse('2026-11-28T05:00:00Z'), 'Europe/Berlin'), '2026-11-28');
});

test('periodStart / nextPeriod: day, Monday week, month, ever', () => {
  assert.equal(periodStart('day', '2026-11-27'), '2026-11-27');
  assert.equal(periodStart('week', '2026-11-29'), '2026-11-23'); // Sunday -> Monday
  assert.equal(periodStart('week', '2026-11-23'), '2026-11-23');
  assert.equal(periodStart('month', '2026-11-27'), '2026-11-01');
  assert.equal(periodStart('ever', '2026-11-27'), '');
  assert.equal(nextPeriod('day', '2026-12-31'), '2027-01-01');
  assert.equal(nextPeriod('week', '2026-11-27'), '2026-11-30');
  assert.equal(nextPeriod('month', '2026-12-15'), '2027-01-01');
  assert.equal(nextPeriod('ever', '2026-11-27'), null);
});

test('limits: once a night by default, old daily caps still read', () => {
  assert.deepEqual(guestLimit({}), { count: 1, period: 'day' });
  assert.deepEqual(dealCap({ maxRedemptionsPerDay: 5 }), { count: 5, period: 'day' });
  assert.deepEqual(dealCap({ cap: { count: 9, period: 'week' }, maxRedemptionsPerDay: 5 }), { count: 9, period: 'week' });
  assert.equal(dealCap({}), undefined);
});

test('spots: activations and running claims count, run-out claims do not', () => {
  const now = 1000;
  const old = {}; // a row from before claims: counts as activated
  const on = { claimedUntil: 500, activatedAt: 400 };
  const open = { claimedUntil: 2000 };
  const gone = { claimedUntil: 900 };
  assert.equal(activated(old), true);
  assert.equal(activated(open), false);
  assert.equal(holdsSpot(gone, now), false);
  assert.equal(used([old, on, open, gone], now), 3);
});

test('nearVenue: 150 m after the phone accuracy, which counts up to 100 m', () => {
  const place = { lat: 50.8333, lng: 12.92 };
  const north = (m: number) => ({ lat: place.lat + m / 111_195, lng: place.lng });
  assert.equal(nearVenue(place, north(140), 5), true);
  assert.equal(nearVenue(place, north(200), 60), true);
  assert.equal(nearVenue(place, north(300), 5000), false); // a huge accuracy doesn't buy more than 100 m
  assert.equal(nearVenue(place, north(10), Number.NaN), false);
  assert.equal(nearVenue(place, north(10), -1), false);
  // A festival ground: the far stage is still "at the venue".
  assert.equal(nearVenue(place, north(500), 5), false);
  assert.equal(nearVenue({ ...place, radiusM: 400 }, north(500), 5), true);
  assert.equal(nearVenue({ ...place, radiusM: 400 }, north(600), 5), false);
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

test('locationVerdict: OS mock blocks, near-certain fakes are suspect, odd fixes are weak', () => {
  const place = { lat: 52.52, lng: 13.405 };
  const now = 1_000_000_000_000;
  const fix = { lat: 52.5203, lng: 13.4051, accuracy: 12.7, timestamp: now - 2000, platform: 'android' };
  assert.deepEqual(locationVerdict(place, fix, now), { kind: 'ok' });
  assert.deepEqual(locationVerdict(place, { ...fix, platform: 'ios', accuracy: 10 }, now), { kind: 'ok' });
  assert.deepEqual(locationVerdict(place, { ...fix, mocked: true }, now), { kind: 'mocked' });
  assert.deepEqual(locationVerdict(place, { ...fix, mocked: false }, now), { kind: 'ok' });
  assert.deepEqual(locationVerdict(place, { ...fix, lat: 52.5200004, lng: 13.405 }, now), { kind: 'suspect', rule: 'venue pin' });
  for (const accuracy of [0, -1, NaN]) assert.deepEqual(locationVerdict(place, { ...fix, accuracy }, now), { kind: 'suspect', rule: 'no accuracy' });
  assert.deepEqual(locationVerdict(place, { ...fix, timestamp: now - 3 * 60_000 }, now), { kind: 'suspect', rule: 'stale fix' });
  assert.deepEqual(locationVerdict(place, { ...fix, timestamp: now + 3 * 60_000 }, now), { kind: 'suspect', rule: 'stale fix' });
  assert.deepEqual(locationVerdict(place, { ...fix, timestamp: undefined }, now), { kind: 'ok' });
  assert.deepEqual(locationVerdict(place, { ...fix, accuracy: 10 }, now), { kind: 'weak', rule: 'round accuracy' });
  // The web can't tell; no accuracy there is the browser, not a fake.
  assert.deepEqual(locationVerdict(place, { ...fix, platform: 'web', accuracy: 0 }, now), { kind: 'weak', rule: 'web' });
});

test('trials: counted per place and night, run-out claims do not hold', () => {
  const now = 1000;
  const row = (o: object) => ({ trial: true as const, placeId: 'a', day: '2026-12-08', activatedAt: 1, claimedUntil: 2, ...o });
  const rows = [row({}), row({}), row({ activatedAt: undefined, claimedUntil: 2000 }), row({ activatedAt: undefined, claimedUntil: 900 }), row({ placeId: 'b' }), row({ day: '2026-12-07' }), row({ trial: undefined })];
  assert.equal(trialsUsed(rows, 'a', '2026-12-08', now), 3);
  assert.equal(trialsUsed(rows, 'a', '2026-12-08', now) >= TRIAL_MAX, true);
  assert.equal(trialsUsed(rows, 'b', '2026-12-08', now), 1);
});

test('blockedUntil: N nights from the activation, per deal or the whole place; trials and claims block nothing', () => {
  const block = { days: 14, scope: 'deal' as const };
  const row = { dealId: 'a', day: '2026-12-01', activatedAt: 1, claimedUntil: 1 };
  assert.equal(blockFrom(block, '2026-12-14'), '2026-12-01');
  assert.equal(blockedUntil([row], block, 'a', '2026-12-14'), '2026-12-15');
  assert.equal(blockedUntil([row], block, 'a', '2026-12-15'), null);
  assert.equal(blockedUntil([row], block, 'b', '2026-12-14'), null);
  assert.equal(blockedUntil([row], { days: 14, scope: 'place' }, 'b', '2026-12-14'), '2026-12-15');
  assert.equal(blockedUntil([row], { days: 0, scope: 'place' }, 'a', '2026-12-01'), null);
  assert.equal(blockedUntil([{ ...row, trial: true }], block, 'a', '2026-12-02'), null);
  assert.equal(blockedUntil([{ dealId: 'a', day: '2026-12-01', claimedUntil: 9 }], block, 'a', '2026-12-02'), null);
});

test('an objection takes a group out of the count until we overrule it, and only for a week', () => {
  const row = { _creationTime: 0, activatedAt: 1000, claimedUntil: 2000 };
  const open = { ...row, dispute: { reason: 'absent' as const, at: 1500, open: true as const } };
  const answered = (counts: boolean) => ({ ...row, dispute: { reason: 'absent' as const, at: 1500, counts } });
  assert.deepEqual([row, open, answered(false), answered(true), { ...row, trial: true as const }].map(counted), [true, false, false, true, false]);
  assert.equal(given(open), true); // the round went out all the same
  assert.equal(canDispute(row, 999 + DISPUTE_MS), true);
  assert.equal(canDispute(row, 1000 + DISPUTE_MS), false);
  assert.equal(canDispute(open, 2000), true); // taken back while it waits
  assert.equal(canDispute(answered(true), 2000), false);
  assert.equal(canDispute({ ...row, trial: true }, 2000), false);
});
