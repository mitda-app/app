/// <reference types="node" />
// Run: node --test src/live/deal-core.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { de, en } from '../i18n/live.ts';
import { dealAndroidSpec, dealLabels, dealLiveState, END_SHOW_MS, endOf, parseDealSaved, redeemDeadline } from './deal-core.ts';

const at = (s: string) => Date.parse(`2026-12-05T${s}:00+01:00`);
const ROW = { claimedUntil: at('21:17'), showUntil: 0, time: at('21:02'), perk: 'Runde Shots', checkId: true, trial: false };
const LIVE = { ...ROW, showUntil: at('21:24'), time: at('21:14') };

// A tiny i18n-js stand-in over the real German strings.
const t = (key: string) => (de.deal as Record<string, string>)[key.replace('live.deal.', '')] ?? key;
const o = { mark: '4+', hm: () => '21:14' };
const opts = (now: number) => ({ t, now, scheme: 'mitda://', color: '#A5467C' });

test('one deadline: the claim, then the live window, the same number for the ring and the surface', () => {
  assert.equal(redeemDeadline(ROW, 'claimed'), ROW.claimedUntil);
  assert.equal(redeemDeadline(LIVE, 'live'), LIVE.showUntil);
  assert.equal(redeemDeadline(LIVE, 'done'), null);
  assert.equal(dealLiveState(ROW, 'claimed', o).until, redeemDeadline(ROW, 'claimed'));
  assert.equal(dealLiveState(LIVE, 'live', o).until, redeemDeadline(LIVE, 'live'));
});

test('secured: the Place, the tier mark with the perk, "Gesichert" and the countdown; gone at the deadline', () => {
  const s = dealLiveState(ROW, 'claimed', o);
  assert.deepEqual(s, { mark: '4+', perk: 'Runde Shots', checkId: true, trial: false, until: ROW.claimedUntil });
  const n = dealAndroidSpec('abc', 'Weltecho', s, opts(at('21:02')));
  assert.equal(n.slot, 'deal');
  assert.equal(n.title, 'Weltecho');
  assert.equal(n.text, '4+ Runde Shots'); // no "Ausweis checken" before the activation
  assert.equal(n.sub, 'Gesichert');
  assert.equal(n.when, ROW.claimedUntil);
  assert.equal(n.timeoutAt, ROW.claimedUntil);
  assert.equal(n.ongoing, true);
  assert.equal(n.url, 'mitda://redeem/abc');
  assert.equal(n.next, undefined);
});

test('activated: when, how long it stays valid, the ID line on an alcohol deal only, and the way into the app', () => {
  const s = dealLiveState(LIVE, 'live', o);
  const n = dealAndroidSpec('abc', 'Weltecho', s, opts(at('21:15')));
  assert.equal(n.sub, 'Aktiviert 21:14');
  assert.equal(n.text, '4+ Runde Shots · Ausweis checken\nAm Tresen: antippen und zeigen.');
  assert.equal(n.when, LIVE.showUntil);
  // A guest under 18: the row carries the alcohol-free perk and no ID check.
  const free = dealLiveState({ ...LIVE, perk: 'Runde Limo', checkId: false }, 'live', o);
  assert.equal(dealAndroidSpec('abc', 'Weltecho', free, opts(at('21:15'))).text, '4+ Runde Limo\nAm Tresen: antippen und zeigen.');
});

test('a trial run by the venue’s own team says so', () => {
  const s = dealLiveState({ ...ROW, trial: true }, 'claimed', o);
  assert.equal(dealAndroidSpec('abc', 'Weltecho', s, opts(at('21:02'))).title, 'Weltecho · Probelauf');
});

test('the end: told by the app or reached by the clock, never a running countdown', () => {
  const secured = dealLiveState(ROW, 'claimed', o);
  assert.equal(endOf(secured, at('21:16')), undefined);
  assert.equal(endOf(secured, at('21:17')), 'expired');
  assert.equal(endOf(dealLiveState(LIVE, 'live', o), at('21:24')), 'done');
  const done = dealLiveState(LIVE, 'done', o);
  assert.equal(done.end, 'done');
  const now = at('21:19');
  const n = dealAndroidSpec('abc', 'Weltecho', done, opts(now));
  assert.equal(n.text, 'Eingelöst. 4+ Runde Shots');
  assert.equal(n.when, undefined);
  assert.equal(n.ongoing, false);
  assert.equal(n.timeoutAt, now + END_SHOW_MS);
  assert.equal(dealAndroidSpec('abc', 'Weltecho', dealLiveState(ROW, 'expired', o), opts(now)).text, 'Abgelaufen. 4+ Runde Shots');
});

test('never the proof: no surface text carries a code or a sign', () => {
  // The state has no field for them; this pins the shape so one is not added by accident.
  assert.deepEqual(Object.keys(dealLiveState(LIVE, 'live', o)).sort(), ['at', 'checkId', 'from', 'mark', 'perk', 'trial', 'until']);
});

test('storage: a saved surface round-trips, junk is dropped', () => {
  const saved = { redemptionId: 'abc', id: 'x', title: 'Weltecho', state: dealLiveState(LIVE, 'done', o) };
  assert.deepEqual(parseDealSaved(JSON.stringify(saved)), saved);
  assert.equal(parseDealSaved(''), null);
  assert.equal(parseDealSaved('{'), null);
  assert.equal(parseDealSaved(JSON.stringify({ ...saved, state: { ...saved.state, until: 'soon' } })), null);
  assert.equal(parseDealSaved(JSON.stringify({ ...saved, state: { ...saved.state, end: 'gone' } })), null);
});

test('labels exist in both languages', () => {
  for (const lang of [de, en]) {
    const labels = dealLabels((key) => (lang.deal as Record<string, string>)[key.replace('live.deal.', '')]);
    for (const [k, v] of Object.entries(labels)) assert.ok(v, k);
  }
});
