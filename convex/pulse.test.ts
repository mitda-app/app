/// <reference types="node" />
// Run: node --test convex/pulse.test.ts
// The numbers page asks twice, for the closed days and for what moves, and adds the two up: together they must say what
// one read of every row said.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bundle, world } from '../scripts/lib/convex-fake.mjs';
import { addHistory, ASK_STEPS, dayOf, history, NOTHING_MADE, SHARE_STEPS, USE_STEPS, VOTE_FUNNEL } from './lib/pulse.ts';

const DAY = 86_400_000;
const fns = await bundle("export { adminStats, adminPast } from './pulse';");
const STEPS = [
  ...['p_day', 'p_day_ios', 'p_day_web', 'p_account', 'p_new', 'p_week', 'p_month', 'p_back1', 'p_back7', 'p_back28', 'a_plans', 'a_planners', 'a_opens', 'x:test:a:seen'],
  ...USE_STEPS.flatMap((s) => [`use_${s}`, `use_${s}@chemnitz`]),
  ...ASK_STEPS,
  ...SHARE_STEPS,
  ...VOTE_FUNNEL,
];

// A Monday that is also a 1st, a Sunday, and a day in the middle: where today's row is also the week's or the month's.
for (const iso of ['2027-02-01T00:00', '2026-12-27T23:59', '2026-12-30T15:00'])
  test(`closed days and live part add up to the whole (${iso})`, async () => {
    const now = Date.parse(iso + 'Z');
    const { db, of } = world();
    const me = await db.insert('users', { isAdmin: true });
    let n = 0;
    for (let i = 0; i < 200; i++) for (const step of STEPS) await db.insert('funnel', { day: dayOf(now - i * DAY), step, count: (++n % 7) + 1 });
    for (let i = 0; i < 3; i++) await db.insert('plans', { _creationTime: now, creatorId: `u${i % 2}` });
    const ctx = { db, me, auth: { getUserIdentity: async () => null }, runQuery: async () => null };
    const live = await fns.adminStats._handler(ctx, { now });
    const past = await fns.adminPast._handler(ctx, { day: Math.floor(now / DAY) });
    const whole = history(of('funnel') as { day: string; step: string; count: number }[], { ...NOTHING_MADE, plans: 3, planners: 2 }, now);
    assert.deepEqual(addHistory(past, live), whole);
    assert.ok(whole.uses.every((u) => u.month > u.week && u.week > 0) && whole.weeks.every((w) => w.active + w.back7 > 0));
  });
