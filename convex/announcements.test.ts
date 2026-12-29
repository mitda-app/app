/// <reference types="node" />
// Run: node --test convex/announcements.test.ts
// Who a venue announcement reaches: it goes over the seats in the teams, so an account in two teams is met twice.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getFunctionName } from 'convex/server';

import { bundle, world } from '../scripts/lib/convex-fake.mjs';

const fns = await bundle("export { send, reach } from './announcements';");

test('a venue push: every member of the region once, over all batches, and nobody else', async () => {
  const { db, of } = world();
  const [home, away] = [await db.insert('cities', { slug: 'home' }), await db.insert('cities', { slug: 'away' })];
  const admin = await db.insert('users', { isAdmin: true });
  await db.insert('users', { name: 'guest', birthYear: 1990, birthMonth: 1 });
  const [both, elsewhere] = [await db.insert('users', { cityId: home }), await db.insert('users', { cityId: away })];
  const seat = (userId: string, organizerId: string) => db.insert('memberships', { userId, organizerId, role: 'staff' });
  await seat(both, 'o1');
  await seat(elsewhere, 'o1');
  const crowd: string[] = [];
  for (let i = 0; i < 600; i++) crowd.push(await db.insert('users', {})); // without a stored region: the first one's
  for (const u of crowd) await seat(u, 'o2');
  await seat(both, 'o3'); // the second batch
  const pushed: string[] = [];
  let next: Record<string, any> | undefined;
  const runAfter = async (_: number, ref: any, args: Record<string, any>) => void (getFunctionName(ref).endsWith('pushToUsers') ? pushed.push(...args.userIds) : (next = args));
  const ctx = { db, me: admin, scheduler: { runAfter }, auth: { getUserIdentity: async () => null }, runQuery: async () => null };
  const now = Date.now();
  const id = await db.insert('announcements', { audience: 'venues', cityId: home, status: 'published', push: true, title: 'Neu', startsAt: now - 1, endsAt: now + 1e6, art: 'x', closable: true });
  for (next = { id, cursor: null }; next; ) {
    const args = next;
    next = undefined;
    await fns.send._handler(ctx, args);
  }
  assert.equal(of('users').length, 604);
  assert.deepEqual(pushed.sort(), [both, ...crowd].sort());
  assert.equal(await fns.reach._handler(ctx, { audience: 'venues', citySlug: 'home', now }), 601);
  assert.equal(await fns.reach._handler(ctx, { audience: 'venues', now }), 602);
});
