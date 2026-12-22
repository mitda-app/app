/// <reference types="node" />
// Run: node --test convex/lib/aiCost.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { costOf, DEFAULTS, DOLLAR, holdOf, stopOf } from './aiCost.ts';
import { TIERS } from './reader.ts';

const tokens = (over: object) => ({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0, ...over });

test('costOf: whole micro-dollars, by model', () => {
  assert.equal(costOf('claude-sonnet-5-6', tokens({ input: 30_000, output: 5_000 })), 0.11 * DOLLAR);
  assert.equal(costOf('claude-opus-5-6', tokens({ input: 1_000, output: 100, cacheRead: 10_000, cacheWrite: 1_000 })), 4_000 + 2_000 + 2_000 + 5_000);
  assert.equal(costOf('claude-haiku-5-5', tokens({ input: 1_004, output: 1 })), 101); // 100.9, rounded
});

test('costOf: a long Haiku prompt pays more for all of it, cached tokens counted', () => {
  assert.equal(costOf('claude-haiku-5-5', tokens({ input: 100_000 })), 10_000);
  assert.equal(costOf('claude-haiku-5-5', tokens({ input: 100_001 })), 50_001);
  assert.equal(costOf('claude-haiku-5-5', tokens({ input: 60_000, cacheRead: 50_000 })), 30_000 + 2_500);
});

test('costOf: in a batch everything is half, the long Haiku prompt too', () => {
  assert.equal(costOf('claude-sonnet-5-6', tokens({ input: 30_000, output: 5_000 }), true), 0.055 * DOLLAR);
  assert.equal(costOf('claude-opus-5-6', tokens({ input: 1_000, output: 100, cacheRead: 10_000, cacheWrite: 1_000 }), true), 6_500);
  assert.equal(costOf('claude-haiku-5-5', tokens({ input: 100_001 }), true), 25_000);
});

test('holdOf: text by its length, a picture by the piece, an eighth of the room as the answer', () => {
  const ask = (content: unknown) => ({ model: 'claude-sonnet-5-6', max_tokens: 8_000, messages: [{ role: 'user', content }] });
  const none = holdOf(ask(''));
  assert.ok(none >= 5_000 && none < 5_100); // 1,000 tokens at $5
  assert.equal(holdOf(ask('x'.repeat(20_000))) - none, 10_000); // 10,000 tokens at $1
  const picture = (data: string) => holdOf(ask([{ type: 'image', source: { type: 'base64', data } }]));
  assert.equal(picture('x'), picture('x'.repeat(4_000_000)));
});

test('costOf: every model we route to has a price, any other throws', () => {
  for (const model of TIERS) assert.ok(costOf(model, tokens({ output: 1_000 })) > 0);
  assert.throws(() => costOf('claude-new', tokens({})), /no price/);
});

test('stopOf: the main switch, the task, then the cap', () => {
  assert.equal(stopOf(DEFAULTS, 0, 'draft'), null);
  assert.equal(stopOf(DEFAULTS, DEFAULTS.cap - 1, 'draft'), null);
  assert.equal(stopOf(DEFAULTS, DEFAULTS.cap, 'draft'), 'ai cap');
  assert.equal(stopOf({ ...DEFAULTS, on: false }, 0, 'draft'), 'ai off');
  assert.deepEqual(['draft', 'listing'].map((t) => stopOf({ ...DEFAULTS, off: ['draft'] }, DEFAULTS.cap, t)), ['ai off', 'ai cap']);
});
