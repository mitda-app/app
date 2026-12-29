/// <reference types="node" />
// Run: node --test convex/updates.test.ts
// What the clean-up after an update takes: a file too many and the builds that need it can't start their update.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getFunctionName } from 'convex/server';

import { bundle, world } from '../scripts/lib/convex-fake.mjs';

const DAY = 86_400_000;
const fns = await bundle("export * from './updates';");

function setup() {
  const { db, of } = world();
  const stored = new Set<string>();
  let jobs: [string, Record<string, any>][] = [];
  const ctx = {
    db,
    scheduler: { runAfter: async (_: number, ref: any, args: Record<string, any>) => void jobs.push([getFunctionName(ref).split(':')[1], args]) },
    storage: { getUrl: async (id: string) => (stored.has(id) ? `https://files/${id}` : null), delete: async (id: string) => assert.ok(stored.delete(id)) },
  };
  const call = (name: string, args: Record<string, any>) => fns[name]._handler(ctx, args);
  const file = async (hash: string, days = 2) => {
    if (of('appUpdateFiles').some((f) => f.hash === hash)) return;
    stored.add(`s-${hash}`);
    await db.insert('appUpdateFiles', { hash, storageId: `s-${hash}`, _creationTime: Date.now() - days * DAY });
  };
  const asset = (hash: string) => ({ hash, key: hash, contentType: 'x' });
  const publish = async (n: number, over: Record<string, any> = {}) => {
    const names = [`js-${over.platform ?? 'ios'}-${n}`, 'font', `pic-${n % 12}`];
    for (const h of names) await file(h);
    await call('publish', { id: `u${n}`, channel: 'production', platform: 'ios', runtimeVersion: 'a', message: `${n}`, launchAsset: asset(names[0]), assets: names.slice(1).map(asset), expoClient: {}, ...over });
  };
  /** The scheduled runs, until none is left. */
  const settle = async () => {
    while (jobs.length) for (const [name, args] of jobs.splice(0)) await call(name, args);
  };
  /** Every file a kept manifest names is there. */
  const whole = () => {
    for (const u of of('appUpdates')) for (const a of u.manifest ? [JSON.parse(u.manifest).launchAsset, ...JSON.parse(u.manifest).assets] : []) assert.ok(stored.has(`s-${a.hash}`), `${u.message} needs ${a.hash}`);
  };
  return { of, stored, call, file, publish, settle, whole };
}

test('the newest 10 per channel, platform and native code stay, with every file they name', async () => {
  const s = setup();
  await s.publish(0, { runtimeVersion: 'old' }); // the only one for older builds: stays, however old
  await s.publish(1, { channel: 'preview' });
  for (let n = 0; n < 14; n++) for (const platform of ['ios', 'android']) await s.publish(n, { platform });
  await s.file('stray');
  await s.file('on its way', 0);
  await s.settle();
  const of = (channel: string, platform: string, runtimeVersion: string) => s.of('appUpdates').filter((u) => u.channel === channel && u.platform === platform && u.runtimeVersion === runtimeVersion).map((u) => Number(u.message));
  const newest = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  assert.deepEqual([of('production', 'ios', 'a'), of('production', 'android', 'a'), of('production', 'ios', 'old'), of('preview', 'ios', 'a')], [newest, newest, [0], [1]]);
  s.whole();
  // js 0 and 1 are kept by the older builds' and the preview's update; pic-2 and pic-3 went with nobody naming them.
  assert.deepEqual(['js-ios-0', 'js-ios-1', 'js-ios-2', 'js-android-0', 'pic-0', 'pic-2', 'font', 'stray', 'on its way'].map((h) => s.stored.has(`s-${h}`)), [true, true, false, false, true, false, true, false, true]);
  assert.equal(s.of('appUpdateFiles').length, s.stored.size);
});

test('rolling back again works after the update a copy was made from is gone', async () => {
  const s = setup();
  for (let n = 0; n < 10; n++) {
    await s.publish(n);
    s.of('appUpdates').at(-1)!._creationTime = Date.now() - 100 + n; // one after the other, not in one millisecond
  }
  assert.equal(await s.call('rollback', { id: 'r1', channel: 'production', platform: 'ios' }), 'back to: 8');
  // Later updates pushed the original out; its copy is still the newest.
  s.of('appUpdates').splice(s.of('appUpdates').findIndex((u) => u.message === '8'), 1);
  assert.equal(await s.call('rollback', { id: 'r2', channel: 'production', platform: 'ios' }), 'back to: 7');
  await s.settle();
  s.whole();
});
