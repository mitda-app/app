/// <reference types="node" />
// Run: node --test convex/lib/rank.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pickRail, rank, type Rankable } from './rank.ts';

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
  assert.deepEqual(rank({ tier: 'highlight', categories: ['bar'] }, {}), { score: 1.5, reason: { kind: 'tier' }, pick: true, liked: false });
});

test('listed is never a pick, whatever speaks for it', () => {
  const r = rank({ tier: 'listed', categories: ['bar'], deal: true, crew: true }, { interests: ['bar'] });
  assert.ok(r.score >= 1.2);
  assert.equal(r.pick, false);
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
  assert.deepEqual(rank(bar, {}), { score: 1.3, reason: { kind: 'hype', level: 'angesagt' }, pick: true, liked: false });
  assert.ok(score({ tier: 'normal', categories: ['culture'] }, { interests: ['culture'] }) > score(bar, {}));
  assert.equal(score({ tier: 'normal', categories: [], proof: 'geheimtipp' }, {}), 1);
});

test('a deal or good weather alone is not a pick; with the crew it is', () => {
  const plain: Rankable = { tier: 'normal', categories: ['bar'], deal: true, weather: 'sun' };
  assert.ok(rank(plain, {}).score >= 1.2);
  assert.equal(rank(plain, {}).pick, false);
  assert.equal(rank({ ...plain, crew: true }, {}).pick, true);
});

test('context is capped: boosts do not stack without limit', () => {
  const all: Rankable = { tier: 'normal', categories: [], deal: true, crew: true, weather: 'sun', isFree: true, meters: 200 };
  assert.equal(score(all, { age: 18 }), 2);
});

test('learned taste is graded and outranks a ticked interest; a followed place leads', () => {
  const gig: Rankable = { tier: 'normal', categories: ['music'], placeId: 'p1' };
  const ticked = score(gig, { interests: ['music'] });
  assert.ok(score(gig, { taste: { music: 1 } }) > ticked);
  assert.ok(score(gig, { taste: { music: 0.2 } }) < ticked);
  // Knowing their taste, what is outside it sinks like with chosen interests.
  assert.equal(score({ tier: 'normal', categories: ['quiz'] }, { taste: { music: 1 } }), 0.8);
  assert.deepEqual(rank(gig, { follows: new Set(['p1']) }).reason, { kind: 'follow' });
  // A followed organizer counts the same, with or without a place; someone else's follow does not.
  const fsr: Rankable = { tier: 'normal', categories: ['party'], organizerId: 'o1' };
  assert.deepEqual(rank(fsr, { follows: new Set(['o1']) }), rank({ ...fsr, placeId: 'p1' }, { follows: new Set(['p1']) }));
  assert.equal(rank({ ...fsr, placeId: 'p2' }, { follows: new Set(['o1']) }).score, 1.6);
  assert.equal(rank(fsr, { follows: new Set(['o2']) }).reason, null);
});

test('seen before (also another date of the same series) and already running sink', () => {
  const quiz: Rankable = { _id: 'e2', series: 's1', tier: 'highlight', categories: ['quiz'], startsAt: 1_000_000 };
  assert.equal(score(quiz, { seen: new Set(['s1']) }), 0.75);
  assert.ok(score(quiz, { now: 1_000_000 + 31 * 60_000 }) < 1);
  assert.equal(score(quiz, { now: 1_000_000 + 10 * 60_000 }), 1.5);
});

test('pickRail: one per place, two per category, and one card outside the bubble', () => {
  const viewer = { interests: ['music'] };
  const mk = (id: string, placeId: string, categories: string[], tier: Rankable['tier'] = 'normal') => ({ _id: id, placeId, categories, tier });
  const items = [
    mk('a', 'p1', ['music']),
    mk('b', 'p1', ['music']), // same place as a
    mk('c', 'p2', ['music']),
    mk('d', 'p3', ['music']), // third of the category
    mk('e', 'p4', ['culture', 'music']),
    mk('f', 'p5', ['quiz']), // not their thing
    mk('g', 'p6', ['quiz'], 'listed'),
  ];
  const scores = new Map(items.map((i) => [i._id, rank(i, viewer)]));
  const ids = (explore: boolean) => pickRail(items, (id) => scores.get(id), 5, explore).map((x) => x.item._id);
  assert.deepEqual(ids(false), ['a', 'c', 'e']);
  const rail = pickRail(items, (id) => scores.get(id), 5, true);
  assert.deepEqual(rail.map((x) => x.item._id), ['a', 'c', 'e', 'f']);
  assert.deepEqual(rail[3].reason, { kind: 'explore' });
});

test('Weniger davon: a turned-down category counts against the item, a muted place or series is never a pick', () => {
  const none = { categories: [], places: [], series: [] };
  const gig: Rankable = { tier: 'normal', categories: ['music', 'party'], placeId: 'p1', series: 's1' };
  // Chosen and learned, but turned down: not liked, not the reason, halved on top of "not their thing".
  const down = rank(gig, { interests: ['music'], taste: { music: 1 }, less: { ...none, categories: ['music'] } });
  assert.deepEqual(down, { score: 0.4, reason: null, pick: false, liked: false, less: true });
  // The item's other category still speaks for it.
  assert.deepEqual(rank(gig, { interests: ['party'], less: { ...none, categories: ['music'] } }).reason, { kind: 'interest', category: 'party' });
  assert.equal(score(gig, { interests: ['party'], less: { ...none, categories: ['music'] } }), 0.75);

  // Muted: it keeps its score (and its row in the timeline), but is never a pick.
  const fan = { interests: ['music'] };
  assert.equal(rank(gig, fan).pick, true);
  for (const less of [{ ...none, places: ['p1'] }, { ...none, series: ['s1'] }]) {
    assert.deepEqual(rank(gig, { ...fan, less }), { ...rank(gig, fan), pick: false, less: true });
  }
  assert.deepEqual(rank(gig, { ...fan, less: { ...none, places: ['p2'], series: ['s2'], categories: ['quiz'] } }), rank(gig, fan));
});

test('pickRail: "Mal was anderes" is never something the viewer turned down', () => {
  const mk = (id: string, categories: string[], more: Partial<Rankable> = {}) => ({ _id: id, placeId: id, categories, tier: 'highlight' as const, ...more });
  // The quiz is a pick as it is. With "Weniger Quiz" it still scores 0.86 (deal, sun): enough for the card from outside their taste.
  const items = [mk('a', ['music']), mk('b', ['music']), mk('c', ['culture', 'music']), mk('d', ['quiz'], { deal: true, weather: 'sun' })];
  const ids = (viewer: Parameters<typeof rank>[1]) => {
    const scores = new Map(items.map((i) => [i._id, rank(i, viewer)]));
    return pickRail(items, (id) => scores.get(id), 5, true).map((x) => x.item._id);
  };
  assert.deepEqual(ids({ interests: ['music'] }), ['a', 'b', 'c', 'd']);
  assert.deepEqual(ids({ interests: ['music'], less: { categories: ['quiz'], places: [], series: [] } }), ['a', 'b', 'c']);
});
