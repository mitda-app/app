/// <reference types="node" />
// Run: node --test convex/lib/pulse.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ACTION_KEYS, USE_STEPS, beatCounts, history, installStats, monthOf, monthsBack, weekOf, type Made } from './pulse.ts';
import { DAY, HOUR, MIN } from './time.ts';

const at = (iso: string) => Date.parse(iso + 'Z');
const steps = (cs: { day: string; step: string }[]) => cs.map((c) => `${c.step} ${c.day}`);
const none = Object.fromEntries([...ACTION_KEYS, 'planners'].map((k) => [k, 0])) as Made;

test('weekOf is the Monday, monthOf the 1st, both UTC', () => {
  assert.equal(weekOf(at('2026-11-30T00:00')), '2026-11-30'); // a Monday
  assert.equal(weekOf(at('2026-12-06T23:59')), '2026-11-30'); // its Sunday
  assert.equal(weekOf(at('2026-12-07T00:00')), '2026-12-07');
  assert.equal(monthOf(at('2026-12-31T23:59')), '2026-12-01');
  assert.deepEqual(monthsBack(at('2027-01-31T12:00'), 3), ['2026-11-01', '2026-12-01', '2027-01-01']);
});

test('beatCounts: a new install counts everywhere once', () => {
  assert.deepEqual(steps(beatCounts(null, at('2026-12-02T10:00'), 'ios', false)), [
    'p_day 2026-12-02',
    'p_day_ios 2026-12-02',
    'p_new 2026-12-02',
    'p_week 2026-11-30',
    'p_month 2026-12-01',
  ]);
  assert.ok(steps(beatCounts(null, at('2026-12-02T10:00'), 'web', true)).includes('p_account 2026-12-02'));
});

test('beatCounts: the same day counts nothing again, except the account that was just made', () => {
  const prev = { firstSeen: at('2026-12-02T10:00'), lastSeen: at('2026-12-02T10:00') };
  assert.deepEqual(beatCounts(prev, at('2026-12-02T18:00'), 'ios', false), []);
  assert.deepEqual(steps(beatCounts(prev, at('2026-12-02T18:00'), 'ios', true)), ['p_account 2026-12-02']);
  // Counted today already: signing out and in again, or a token that could not be checked in between, adds nothing.
  assert.deepEqual(beatCounts({ ...prev, accountDay: '2026-12-02' }, at('2026-12-02T18:00'), 'ios', true), []);
  assert.ok(steps(beatCounts({ ...prev, accountDay: '2026-12-02' }, at('2026-12-03T09:00'), 'ios', true)).includes('p_account 2026-12-03'));
});

test('beatCounts: day, week and month each on their first beat; coming back counts once, on the first week', () => {
  const firstSeen = at('2026-11-25T20:00'); // Wednesday of the week of 2026-11-23
  const prev = { firstSeen, lastSeen: firstSeen };
  // The next UTC day, but not 24 hours later: a new day, not yet "back".
  assert.deepEqual(steps(beatCounts(prev, at('2026-11-26T08:00'), 'android', false)), ['p_day 2026-11-26', 'p_day_android 2026-11-26']);
  // 24 hours later.
  assert.deepEqual(steps(beatCounts(prev, firstSeen + DAY, 'android', false)), ['p_day 2026-11-26', 'p_day_android 2026-11-26', 'p_back1 2026-11-23']);
  // First seen again after 8 days: a new week and month, back after 1 and 7 days at once.
  assert.deepEqual(steps(beatCounts(prev, at('2026-12-03T21:00'), 'android', true)), [
    'p_day 2026-12-03',
    'p_day_android 2026-12-03',
    'p_account 2026-12-03',
    'p_week 2026-11-30',
    'p_month 2026-12-01',
    'p_back1 2026-11-23',
    'p_back7 2026-11-23',
  ]);
  // Seen on day 8 already: day 9 counts neither again, day 28 only the last.
  const later = { ...prev, lastSeen: at('2026-12-03T21:00') };
  assert.deepEqual(steps(beatCounts(later, at('2026-12-04T21:00'), 'android', false)), ['p_day 2026-12-04', 'p_day_android 2026-12-04']);
  assert.ok(steps(beatCounts(later, firstSeen + 28 * DAY, 'android', false)).includes('p_back28 2026-11-23'));
  assert.ok(!steps(beatCounts(later, firstSeen + 28 * DAY, 'android', false)).includes('p_back7 2026-11-23'));
});

test('installStats: online is 15 minutes, the rest 30 days; versions without the web, cities only known ones', () => {
  const now = at('2026-12-02T12:00');
  const row = (platform: 'ios' | 'android' | 'web', version: string, ago: number, city?: string) => ({ platform, version, city, lastSeen: now - ago });
  const stats = installStats(
    [row('ios', '1.2.0', MIN, 'chemnitz'), row('ios', '1.2.0', HOUR, 'chemnitz'), row('android', '1.1.0', 2 * DAY, 'leipzig'), row('web', '1.3.0', 16 * MIN, 'gone'), row('ios', '1.0.0', 40 * DAY, 'chemnitz')],
    [{ slug: 'leipzig', name: 'Leipzig' }, { slug: 'chemnitz', name: 'Chemnitz' }, { slug: 'dresden', name: 'Dresden' }],
    now,
  );
  assert.equal(stats.online, 1);
  assert.equal(stats.installs, 5);
  assert.deepEqual(stats.platforms, { ios: 2, android: 1, web: 1 });
  assert.deepEqual(stats.versions, [{ version: '1.2.0', count: 2 }, { version: '1.1.0', count: 1 }]);
  assert.deepEqual(stats.cities, [{ slug: 'chemnitz', name: 'Chemnitz', count: 2 }, { slug: 'leipzig', name: 'Leipzig', count: 1 }]);
});

test('history: zero-filled, oldest first, today live, uses summed over the cities', () => {
  const now = at('2026-12-02T12:00'); // a Wednesday
  const h = history(
    [
      { day: '2026-12-02', step: 'p_day', count: 5 },
      { day: '2026-12-02', step: 'p_day_ios', count: 3 },
      { day: '2026-12-01', step: 'p_new', count: 2 },
      { day: '2026-11-30', step: 'p_new', count: 1 },
      { day: '2026-11-29', step: 'p_new', count: 7 }, // the Sunday of the week before
      { day: '2026-11-30', step: 'p_week', count: 9 },
      { day: '2026-11-23', step: 'p_back7', count: 4 },
      { day: '2026-12-01', step: 'p_month', count: 11 },
      { day: '2026-07-01', step: 'p_month', count: 6 },
      { day: '2026-12-01', step: 'a_plans', count: 3 },
      { day: '2026-12-02', step: 'a_plans', count: 99 }, // never read: today is live
      { day: '2026-11-20', step: 'a_plans', count: 10 },
      { day: '2026-12-01', step: 'a_planners', count: 2 },
      { day: '2026-12-01', step: 'use_search', count: 1 },
      { day: '2026-12-01', step: 'use_search@chemnitz', count: 2 },
      { day: '2026-11-10', step: 'use_search@leipzig', count: 4 },
      { day: '2026-12-01', step: 'use_surprise', count: 8 },
      { day: '2026-10-01', step: 'use_search', count: 50 }, // older than 30 days
      { day: '2026-12-02', step: 'planLink', count: 6 },
      { day: '2026-11-10', step: 'planLink', count: 2 },
      { day: '2026-12-01', step: 'planImage', count: 1 },
      { day: '2026-12-01', step: 'open', count: 20 },
      { day: '2026-11-05', step: 'open', count: 10 },
      { day: '2026-12-01', step: 'voted', count: 12 },
      { day: '2026-10-01', step: 'voted', count: 40 }, // older than 30 days
    ],
    { ...none, plans: 1, planners: 1 },
    now,
  );
  assert.equal(h.days.length, 30);
  assert.equal(h.days[0].day, '2026-11-03');
  assert.deepEqual(h.days[29], { day: '2026-12-02', active: 5, fresh: 0, account: 0, ios: 3, android: 0, web: 0 });
  assert.equal(h.days[28].fresh, 2);
  assert.equal(h.weeks.length, 8);
  assert.equal(h.weeks[0].from, '2026-10-12');
  assert.deepEqual(h.weeks[7], { from: '2026-11-30', active: 9, fresh: 3, back1: 0, back7: 0, back28: 0, planners: 3 });
  assert.deepEqual(h.weeks[6], { from: '2026-11-23', active: 0, fresh: 7, back1: 0, back7: 4, back28: 0, planners: 0 });
  assert.deepEqual(h.months, [
    { from: '2026-07-01', active: 6 },
    { from: '2026-08-01', active: 0 },
    { from: '2026-09-01', active: 0 },
    { from: '2026-10-01', active: 0 },
    { from: '2026-11-01', active: 0 },
    { from: '2026-12-01', active: 11 },
  ]);
  assert.deepEqual(h.actions.map((a) => a.key), [...ACTION_KEYS]);
  const plans = h.actions[1];
  assert.equal(plans.days.length, 30);
  assert.deepEqual([plans.days[29], plans.days[28], plans.week, plans.month], [1, 3, 4, 14]);
  assert.deepEqual(h.uses.map((u) => u.step), [...USE_STEPS]);
  assert.deepEqual(h.uses.find((u) => u.step === 'search'), { step: 'search', week: 3, month: 7 });
  assert.deepEqual(h.uses.find((u) => u.step === 'surprise'), { step: 'surprise', week: 8, month: 8 });
  assert.deepEqual(h.shares, [
    { step: 'planLink', week: 6, month: 8 },
    { step: 'planImage', week: 1, month: 1 },
  ]);
  assert.deepEqual(h.funnel.map((f) => f.step), ['open', 'voted', 'offer', 'signin', 'account', 'store']);
  assert.deepEqual(h.funnel.slice(0, 3), [
    { step: 'open', week: 20, month: 30 },
    { step: 'voted', week: 12, month: 12 },
    { step: 'offer', week: 0, month: 0 },
  ]);
});
