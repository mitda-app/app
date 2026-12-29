/// <reference types="node" />
// Run: node --test convex/lists.test.ts
// `lists.mine` loads previews only until two saved things are still to come; the one Pläne and the widget show must be in it.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bundle, world } from '../scripts/lib/convex-fake.mjs';

const { mine } = await bundle("export { mine } from './lists';", { './lib/images': 'export const imageFor = async () => ({});' });

test('mine: looks past lists whose newest saves are over, and stops once enough is ahead', async () => {
  const { db } = world();
  const me = await db.insert('users', {});
  const event = async (startsAt: number) => ({ kind: 'event', id: await db.insert('events', { status: 'published', title: 'x', startsAt, endsAt: startsAt + 1, categories: [] }) });
  const [past, ahead] = [Date.now() - 86_400_000, Date.now() + 86_400_000];
  const all = [[await event(past)], [await event(past), await event(ahead)], [await event(ahead)], [await event(ahead)]];
  for (const items of all) await db.insert('lists', { ownerId: me, title: 'L', shareToken: 't', items });
  const out = await mine._handler({ db, me }, {});
  assert.deepEqual(out.map((l: { count: number }) => l.count), [1, 2, 1, 1]);
  assert.deepEqual(out.map((l: { preview: unknown[] }) => l.preview.length), [1, 2, 1, 0]);
});
