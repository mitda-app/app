/// <reference types="node" />
// Run: node --test convex/lib/picks.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PICK_KINDS, PICK_STEPS, pickReport, pickStep } from './picks.ts';
import { FUNNEL_STEPS } from './plan.ts';

test('pickStep: a step per known kind, null for anything else', () => {
  assert.equal(pickStep('shown', 'follow'), 'pick_shown_follow');
  assert.equal(pickStep('open', 'none'), 'pick_open_none');
  assert.equal(pickStep('open', 'weather'), null);
  assert.equal(pickStep('shown', ''), null);
});

test('every pick step is on the whitelist, after the vote page steps', () => {
  assert.equal(PICK_STEPS.length, PICK_KINDS.length * 2);
  for (const kind of PICK_KINDS) for (const what of ['shown', 'open'] as const) assert.ok((FUNNEL_STEPS as readonly string[]).includes(pickStep(what, kind)!));
  assert.deepEqual(FUNNEL_STEPS.slice(0, 12), ['open', 'tap', 'name', 'voted', 'out', 'account', 'store', 'details', 'share', 'offer', 'signin', 'linkfail']);
  assert.equal(new Set(FUNNEL_STEPS).size, FUNNEL_STEPS.length);
});

test('pickReport: sums the days per kind, ignores the vote page steps, no rate without a showing', () => {
  const report = pickReport([
    { step: 'pick_shown_follow', count: 3 },
    { step: 'pick_shown_follow', count: 5 },
    { step: 'pick_open_follow', count: 2 },
    { step: 'pick_open_hype', count: 1 },
    { step: 'pick_shown_tier', count: 3 },
    { step: 'pick_open_tier', count: 1 },
    { step: 'open', count: 99 },
  ]);
  assert.deepEqual(
    report.map((r) => r.kind),
    [...PICK_KINDS],
  );
  assert.deepEqual(report[0], { kind: 'follow', shown: 8, opened: 2, rate: 0.25 });
  assert.deepEqual(report[2], { kind: 'hype', shown: 0, opened: 1, rate: null });
  assert.deepEqual(report[3], { kind: 'tier', shown: 3, opened: 1, rate: 0.33 });
  assert.deepEqual(report[5], { kind: 'none', shown: 0, opened: 0, rate: null });
});
