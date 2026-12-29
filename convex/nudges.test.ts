/// <reference types="node" />
// Run: node --test convex/nudges.test.ts
// Who hears a tip and when (nudges.ts), run as it is against a small database in memory. The rules: lib/nudges.test.ts.
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import { bundle, world as database } from '../scripts/lib/convex-fake.mjs';
import { DAY, fromWallClock } from './lib/time.ts';

type Row = Record<string, any>;
const fns: Row = await bundle("export { tick, later, firstGroup } from './nudges';");
const at = (d: number, h = 20) => fromWallClock(2026, 12, d, h, 'Europe/Berlin');
const MONDAY = at(28, 11);

async function world(now = MONDAY) {
  mock.timers.reset();
  mock.timers.enable({ apis: ['Date'], now });
  const { db, of } = database();
  const planned: Row[] = [];
  const ctx: Row = { db, scheduler: { runAfter: async (_: number, __: unknown, args: Row) => void planned.push(args) } };
  const cityId = await db.insert('cities', { timezone: 'Europe/Berlin' });
  const org = await db.insert('organizers', { cityId, name: 'Atomino', status: 'active', terms: { version: '2099-01-01', at: 0 }, _creationTime: at(1) - 60 * DAY });
  const person = async (role: string, more: Row = {}) => {
    const userId = await db.insert('users', more);
    await db.insert('memberships', { organizerId: org, userId, role });
    return userId;
  };
  const owner = await person('owner');
  const group = (day: string, more: Row = {}) => db.insert('redemptions', { organizerId: org, day, groupSize: 4, activatedAt: now - DAY, _creationTime: now - DAY, ...more });
  return { db, of, planned, org, owner, person, group, tick: () => fns.tick._handler(ctx, {}), later: (me: string, tip: string) => fns.later._handler({ ...ctx, me }, { organizerId: org, tip }), first: (r: Row) => fns.firstGroup(ctx, r) };
}
const said = (w: Awaited<ReturnType<typeof world>>) => w.of('notifications').map((n) => [n.userId, n.kind, n.title, n.detail]);

test('Monday: the free evening goes to owners and managers who want tips, each in their language, once', async () => {
  const w = await world();
  const english = await w.person('manager', { lang: 'en' });
  await w.person('staff');
  await w.person('manager', { pushOff: ['tips'] });
  await w.db.insert('events', { organizerId: w.org, title: 'Kneipenquiz', startsAt: at(25), status: 'published' });
  await w.tick();
  assert.deepEqual(said(w), [[w.owner, 'tip.repeat', 'Kneipenquiz', 'Freitag'], [english, 'tip.repeat', 'Kneipenquiz', 'Friday']]);
  assert.deepEqual(w.of('organizers')[0].nudges.sent, [{ kind: 'repeat', at: MONDAY }]);
});

test('"Nicht jetzt" also rests the push, and the second time says it is over', async () => {
  const w = await world();
  await w.db.insert('events', { organizerId: w.org, title: 'Kneipenquiz', startsAt: at(25), status: 'published' });
  assert.equal(await w.later(w.owner, 'repeat'), false);
  await w.tick();
  assert.deepEqual(said(w), []);
  assert.equal(await w.later(w.owner, 'repeat'), true);
});

test('the morning after counts what counted: no trial, no struck group, last night only', async () => {
  const w = await world(at(30, 11)); // Wednesday
  for (let i = 0; i < 3; i++) await w.group('2026-12-29');
  await w.group('2026-12-29', { trial: true });
  await w.group('2026-12-29', { dispute: { reason: 'absent', at: 1, open: true } });
  await w.group('2026-12-28');
  await w.tick();
  assert.deepEqual(said(w), [[w.owner, 'tip.morning', undefined, '3 Gruppen, 12 Leute']]);
  await w.tick();
  assert.equal(w.of('notifications').length, 1);
});

test('three to go; a sign nobody scanned; a suspended Place hears nothing', async () => {
  const w = await world(at(30, 11));
  for (let i = 0; i < 17; i++) await w.group('2026-12-10');
  await w.db.insert('statements', { organizerId: w.org, month: '2026-11', groups: 19 });
  await w.tick();
  assert.deepEqual(said(w), [[w.owner, 'tip.near', undefined, '3 Gruppen']]);

  const s = await world(at(30, 11));
  const place = await s.db.insert('places', { organizerId: s.org, status: 'published', signCode: 'x', _creationTime: at(1) });
  await s.tick();
  assert.deepEqual(said(s).map((n) => n[1]), ['tip.sign']);
  const seen = await world(at(30, 11));
  await seen.db.insert('signScans', { placeId: await seen.db.insert('places', { organizerId: seen.org, status: 'published', signCode: 'x', _creationTime: at(1) }) });
  await seen.tick();
  assert.deepEqual(said(seen), []);
  await s.db.patch(s.org, { status: 'suspended', nudges: undefined });
  s.of('notifications').length = 0;
  await s.tick();
  assert.deepEqual([said(s), !!place], [[], true]);
});

test('the first group ever is told at once, a trial and the second one are not', async () => {
  const w = await world();
  const row = async (more: Row = {}) => ({ ...(await w.db.get(await w.group('2026-12-28', more))) });
  await w.first(await row({ trial: true }));
  assert.deepEqual(said(w), []);
  await w.first(await row());
  assert.deepEqual(said(w), [[w.owner, 'tip.first', undefined, undefined]]);
  await w.first(await row());
  assert.equal(w.of('notifications').length, 1);
});
