// Run: node --test convex/lib/giveaway.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { balance, checkGiveaway, confirmBy, drawOrder, fill, keeps, LAST_CALL } from './giveaway.ts';
import { DAY, HOUR } from './time.ts';

/** A repeatable random source (mulberry32). */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
const times = (n: number, size: number) => Array.from({ length: n }, () => ({ size }));
const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as { data?: string }).data;
  }
};

/** How often each size wins and how much is given out, drawn as the backend draws. */
function chances(count: number, entries: readonly { size: number }[], weights: ReadonlyMap<number, number>, random: () => number, runs = 6000) {
  const won = new Map<number, number>();
  let given = 0;
  for (let r = 0; r < runs; r++) {
    for (const e of fill(drawOrder(entries, weights, random), count)) {
      won.set(e.size, (won.get(e.size) ?? 0) + 1);
      given += e.size;
    }
  }
  return { rate: new Map([...new Set(entries.map((e) => e.size))].map((s) => [s, (won.get(s) ?? 0) / runs / entries.filter((e) => e.size === s).length])), given: given / runs };
}

test('balanced: alone or together, the same chance, and everything is given out', () => {
  for (const [count, entries] of [
    [10, [...times(20, 1), ...times(10, 2), ...times(5, 4), ...times(4, 5)]],
    [5, [...times(20, 1), ...times(10, 2), ...times(5, 4), ...times(4, 5)]],
    [40, [...times(200, 1), ...times(80, 2), ...times(30, 3), ...times(9, 10)]],
  ] as const) {
    const random = seeded(count);
    const { rate, given } = chances(count, entries, balance(count, entries.map((e) => e.size), random), random);
    const all = [...rate.values()];
    assert.ok(Math.max(...all) / Math.min(...all) < 1.2, `${count}: ${JSON.stringify([...rate])}`);
    assert.equal(given, count);
  }
});

test('equal lots would favour whoever comes alone', () => {
  const entries = [...times(20, 1), ...times(10, 2), ...times(5, 4), ...times(4, 5)];
  const { rate } = chances(10, entries, new Map(), seeded(1));
  assert.ok(rate.get(1)! > 1.6 * rate.get(5)!);
});

test('enough for everyone: everyone wins', () => {
  const entries = [...times(3, 1), ...times(1, 4)];
  assert.deepEqual([...balance(8, entries.map((e) => e.size))], [[1, 1], [4, 1]]);
  assert.equal(fill(drawOrder(entries, new Map()), 8).length, 4);
});

test('the biggest pot is quick: a mutation has one second', () => {
  const from = performance.now();
  balance(200, [...Array(1000).fill(1), ...Array(300).fill(2), ...Array(100).fill(4), ...Array(100).fill(10)], seeded(3));
  assert.ok(performance.now() - from < 600);
});

test('fill: a group gets everything or nothing, the rest moves on to who fits', () => {
  const [five, three, two, one] = [5, 3, 2, 1].map((size) => ({ size }));
  assert.deepEqual(fill([three, five, two, one], 5), [three, two]);
  assert.deepEqual(fill([five, one], 5), [five]);
  assert.deepEqual(fill([{ size: 0 }, one], 1), [one]);
});

test('a group keeps its prize while two come', () => {
  assert.deepEqual([keeps(5, 2), keeps(5, 1), keeps(2, 2), keeps(2, 1), keeps(1, 1), keeps(1, 0)], [true, false, true, false, true, false]);
});

test('confirm: a day at most, half of what is left, and never into the last hours', () => {
  const now = 1_800_000_000_000;
  assert.equal(confirmBy(now, now + 5 * DAY), now + DAY);
  assert.equal(confirmBy(now, now + DAY), now + 12 * HOUR);
  assert.equal(confirmBy(now, now + 7 * HOUR), null);
  for (let left = 2 * LAST_CALL; left < 6 * DAY; left += HOUR) assert.ok(confirmBy(now, now + left)! <= now + left - LAST_CALL);
});

test('checks: no group bigger than the pot, the draw in time, no drinking games', () => {
  const now = 1_800_000_000_000;
  const start = now + 10 * DAY;
  const ok = { prize: 'Tickets', count: 10, maxGroup: 5, drawAt: now + 8 * DAY };
  assert.equal(checkGiveaway({ ...ok, detail: ' ' }, start, now).detail, undefined);
  assert.equal(code(() => checkGiveaway({ ...ok, count: 3, maxGroup: 4 }, start, now)), 'bad group');
  assert.equal(code(() => checkGiveaway({ ...ok, count: 0 }, start, now)), 'bad count');
  assert.equal(code(() => checkGiveaway({ ...ok, drawAt: start - HOUR }, start, now)), 'bad draw time');
  assert.equal(code(() => checkGiveaway({ ...ok, drawAt: now + HOUR }, start, now)), 'bad draw time');
  assert.equal(code(() => checkGiveaway({ ...ok, extra: 'Flatrate saufen' }, start, now)), 'bad alcohol words');
  assert.equal(code(() => checkGiveaway({ ...ok, prize: 'Cocktails', ageMin: 16 }, start, now)), 'bad ages');
  assert.equal(code(() => checkGiveaway({ ...ok, extra: '1 Bier aufs Haus' }, start, now)), 'bad ages');
  assert.equal(checkGiveaway({ ...ok, plus: '1 Bier aufs Haus', ageMin: 16 }, start, now).ageMin, 16);
});
