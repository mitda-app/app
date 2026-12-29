/// <reference types="node" />
// Run: node --test convex/crew.test.ts
// /crew "Mitgestimmt" (`crew.planned`) loads people in batches: the newest plan first, and it stops at 12 not asked yet.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bundle, world } from '../scripts/lib/convex-fake.mjs';

const { planned } = await bundle("export { planned } from './crew';");

test('planned: twelve people not asked yet, the newest plan first, the asked ones between them', async () => {
  const { db, of } = world();
  const birth = { birthYear: 1990, birthMonth: 1 };
  const me = await db.insert('users', { name: 'Ich', ...birth });
  const mates: string[] = [];
  for (let i = 0; i < 40; i++) {
    const planId = await db.insert('plans', { creatorId: me, eventIds: [] });
    of('plans').at(-1)!._creationTime = i;
    const mate = await db.insert('users', { name: `Gast${i}`, ...birth });
    await db.insert('votes', { planId, userId: mate });
    mates.unshift(mate);
  }
  for (const i of [1, 13]) await db.insert('crewAsks', { userId: me, mateId: mates[39 - i], state: 'asked' });
  for (const i of [38, 37]) await db.insert('crewAsks', { userId: me, mateId: mates[39 - i], state: i === 38 ? 'hidden' : 'asked' });
  const out = await planned._handler({ db, me }, {});
  // Of the 30 newest plans: one is hidden, one asked, then twelve open.
  assert.deepEqual(out.map((p: { userId: string }) => p.userId), [mates[0], ...mates.slice(2, 14)]);
  assert.equal(out.filter((p: { asked: boolean }) => !p.asked).length, 12);
});
