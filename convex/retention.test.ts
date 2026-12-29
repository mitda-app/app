/// <reference types="node" />
// Run: node --test convex/retention.test.ts
// What the nightly clean-up takes, against a small database in memory: a counter that goes too early opens its limit again.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bundle, world } from '../scripts/lib/convex-fake.mjs';

const DAY = 86_400_000;
const fns = await bundle("export { cleanup } from './retention'; export { tryHit } from './lib/rateLimit';");

test('a counter stays for its own window, however long, and goes once that is over', async () => {
  const { db, of } = world();
  const night = () => fns.cleanup._handler({ db, scheduler: { runAfter: async () => assert.fail('nothing left to do') } }, {});
  assert.equal(await fns.tryHit({ db }, 'month', 1, 30 * DAY), true);
  await fns.tryHit({ db }, 'hour', 1, DAY / 24);
  // Two days later.
  for (const r of of('rateLimits')) Object.assign(r, { windowStart: r.windowStart - 2 * DAY, until: r.until - 2 * DAY });
  // Rows from before `until`: a day, as it was.
  await db.insert('rateLimits', { key: 'old', windowStart: Date.now() - 2 * DAY, count: 1 });
  await db.insert('rateLimits', { key: 'old, today', windowStart: Date.now() - DAY / 2, count: 1 });
  await night();
  assert.deepEqual(of('rateLimits').map((r) => r.key), ['month', 'old, today']);
  assert.equal(await fns.tryHit({ db }, 'month', 1, 30 * DAY), false);
});

test('more than one batch of any table: it goes on right away', async () => {
  const { db, of } = world();
  for (let i = 0; i < 501; i++) await db.insert('postTexts', { _creationTime: Date.now() - 91 * DAY });
  let again = 0;
  const ctx = { db, scheduler: { runAfter: async () => void again++ } };
  await fns.cleanup._handler(ctx, {});
  assert.deepEqual([of('postTexts').length, again], [1, 1]);
  await fns.cleanup._handler(ctx, {});
  assert.deepEqual([of('postTexts').length, again], [0, 1]);
});

test('notices, mails that came in and invites go when their time is up, whatever became of them', async () => {
  const { db, of } = world();
  const days = (n: number) => Date.now() - n * DAY;
  for (const n of [89, 91]) await db.insert('notifications', { _creationTime: days(n), n });
  for (const status of ['new', 'posted', 'skipped', 'dismissed', 'unmatched']) for (const n of [29, 31, 181]) await db.insert('inboundMail', { _creationTime: days(n), status, n });
  for (const n of [-1, 29, 31]) await db.insert('invites', { expiresAt: days(n), usedBy: 'users_1', n });
  await fns.cleanup._handler({ db, scheduler: { runAfter: async () => assert.fail('nothing left to do') } }, {});
  const left = (table: string) => of(table).map((r) => (r.status ? `${r.status} ${r.n}` : r.n));
  assert.deepEqual(left('notifications'), [89]);
  assert.deepEqual(left('inboundMail'), ['new 29', 'new 31', 'new 181', 'posted 29', 'skipped 29', 'dismissed 29', 'unmatched 29', 'unmatched 31']);
  assert.deepEqual(left('invites'), [-1, 29]);
});
