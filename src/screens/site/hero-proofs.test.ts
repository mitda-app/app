/// <reference types="node" />
// Run: node --test src/screens/site/hero-proofs.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { HOUR } from '../../../convex/lib/time.ts';
import { heroProofs } from './hero-proofs.ts';

const H = HOUR;
// Hours count from 00:00 of the night's last day: tonight ends at 06:00 the next morning (30).
const END = 30 * H;
const e = (id: string, hour: number, o: { free?: boolean; solo?: boolean; cat?: string[] } = {}) => ({
  id,
  startsAt: hour * H,
  isFree: !!o.free,
  solo: !!o.solo,
  categories: o.cat ?? ['music'],
});
const got = (week: ReturnType<typeof e>[]) => heroProofs(week, END).map((p) => `${p.ask}:${p.item.id}${p.week ? ':week' : ''}`);

test('each objection gets its own event: next tonight, next free, next solo, latest tonight', () => {
  const week = [e('a', 19), e('b', 20, { free: true }), e('c', 21, { solo: true }), e('d', 23), e('e', 44, { free: true, solo: true })];
  assert.deepEqual(got(week), ['on:a', 'money:b', 'solo:c', 'home:d']);
});

test('an objection without a match is left out', () => {
  assert.deepEqual(got([e('a', 19), e('b', 22)]), ['on:a', 'home:b']);
  assert.deepEqual(got([]), []);
});

test('bars, clubs and beer gardens never prove anything', () => {
  const week = [e('a', 19, { cat: ['quiz', 'bar'] }), e('b', 20, { free: true, cat: ['club'] }), e('c', 21, { cat: ['beergarden'] }), e('d', 22, { cat: [] })];
  assert.deepEqual(got(week), ['on:d', 'home:d']);
  assert.deepEqual(got(week.slice(0, 3)), []);
});

test('four different events when the week has them, even if the first matches collide', () => {
  // `a` is next and the only free one: "on" has to give it up and take `b`.
  const week = [e('a', 19, { free: true }), e('b', 20, { solo: true }), e('c', 21, { solo: true }), e('d', 23)];
  assert.deepEqual(got(week), ['on:b', 'money:a', 'solo:c', 'home:d']);
});

test('the same event twice only when there is no other match', () => {
  assert.deepEqual(got([e('a', 20, { free: true, solo: true })]), ['on:a', 'money:a', 'solo:a', 'home:a']);
});

test('nothing left tonight: "on" takes the week’s next one and says so, "home" is left out', () => {
  assert.deepEqual(got([e('a', 44), e('b', 45, { free: true })]), ['on:a:week', 'money:b']);
});

test('"home" needs an evening: an afternoon event is no proof for the night', () => {
  assert.deepEqual(got([e('a', 14), e('b', 17)]), ['on:a']);
  assert.deepEqual(got([e('a', 14), e('b', 18)]), ['on:a', 'home:b']);
});
