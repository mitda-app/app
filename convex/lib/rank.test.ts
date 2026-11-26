/// <reference types="node" />
// Run: node --test convex/lib/rank.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isPick, rank, type Rankable } from './rank.ts';

const mikwe: Rankable = { tier: 'normal', categories: ['culture'], fitAgeMin: 30 };
const score = (item: Rankable, viewer: Parameters<typeof rank>[1]) => rank(item, viewer).score;

test('age prior: an exhibition for 30+ sinks for a 19-year-old and rises for a 35-year-old', () => {
  assert.ok(score(mikwe, { age: 19 }) < score(mikwe, {}));
  assert.ok(score(mikwe, { age: 35 }) > score(mikwe, {}));
});

test('a chosen interest beats the age prior', () => {
  const r = rank(mikwe, { age: 19, interests: ['culture'] });
  assert.equal(r.score, 1.5);
  assert.deepEqual(r.reason, { kind: 'interest', category: 'culture' });
});

test('guests: only quality and context count', () => {
  assert.equal(score({ tier: 'normal', categories: ['bar'] }, {}), 1);
  assert.deepEqual(rank({ tier: 'highlight', categories: ['bar'] }, {}), { score: 1.5, reason: { kind: 'tier' } });
});

test('listed is never a pick, whatever speaks for it', () => {
  const item: Rankable = { tier: 'listed', categories: ['bar'], deal: true, crew: true };
  const s = score(item, { interests: ['bar'] });
  assert.ok(s >= 1.2);
  assert.equal(isPick(item, s), false);
});

test('outside the legal age: score 0', () => {
  assert.equal(score({ tier: 'highlight', categories: ['club'], ageMin: 18 }, { age: 16 }), 0);
});

test('free counts more under 20', () => {
  const free: Rankable = { tier: 'normal', categories: [], isFree: true };
  assert.ok(score(free, { age: 18 }) > score(free, { age: 25 }));
});

test('hype lifts an item, but less than a chosen interest', () => {
  const bar: Rankable = { tier: 'normal', categories: ['bar'], proof: 'angesagt' };
  assert.deepEqual(rank(bar, {}), { score: 1.3, reason: { kind: 'hype', level: 'angesagt' } });
  assert.ok(score({ tier: 'normal', categories: ['culture'] }, { interests: ['culture'] }) > score(bar, {}));
  assert.equal(score({ tier: 'normal', categories: [], proof: 'geheimtipp' }, {}), 1);
});
