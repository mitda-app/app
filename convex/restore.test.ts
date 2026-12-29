/// <reference types="node" />
// Run: node --test convex/restore.test.ts
// A backup holds no planned runs (docs/tech/BACKUP.md): every moment set with the scheduler is either woken again in
// restore.ts or named here with the reason it may be lost. A new `runAt` or delayed `runAfter` fails until it is.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const FINE: Record<string, string> = {
  'announcements.translate': 'the next save asks again',
  'descriptions.translate': 'the next save asks again',
  'drop.translate': 'the next save asks again',
  'finder.read': 'sources are read again hourly',
  'finder.detail': 'the next reading of the source',
  'finder.foundSite': 'the hourly round',
  'finder.website': 'the next reading of the source',
  'repair.find': 'the next failed reading',
  'maps.lookup': 'the next round',
  'maps.search': 'the next round',
  'bin.purgeOne': 'the daily job: `purgeNow` made the row due',
  'inbound.fetch': 'a mail of that minute',
  'email.deliver': 'a mail of that minute',
  'waitlist.sendLaunch': 'the hourly launch job',
  'homeReminders.check': 'planned by homeReminders.rearm',
  'homeReminders.expire': 'planned by homeReminders.rearm',
  // Rows that restore.ts deletes itself.
  'database.expire': 'databaseKeys',
  'email.dropCode': 'loginCodes',
  'auth.dropNonce': 'googleNonces',
  'auth.dropLink': 'linkIntents',
};

test('a restore wakes every planned run, or it may be lost', () => {
  const restore = readFileSync(join(import.meta.dirname, 'restore.ts'), 'utf8');
  const planned = new Set<string>();
  for (const file of readdirSync(import.meta.dirname, { recursive: true, encoding: 'utf8' })) {
    if (!file.endsWith('.ts') || /\.test\.ts$|^restore\.ts$|^_generated/.test(file)) continue;
    const src = readFileSync(join(import.meta.dirname, file), 'utf8');
    for (const [, target] of src.matchAll(/scheduler\.(?:runAt\(|runAfter\((?!0,))[\s\S]*?\binternal\.(\w+\.\w+)/g)) planned.add(target);
  }
  assert.ok(planned.size > 20, `found only ${planned.size}`);
  assert.deepEqual([...planned].filter((p) => !(p in FINE) && !restore.includes(`internal.${p}`)), []);
  assert.deepEqual(Object.keys(FINE).filter((p) => !planned.has(p)), [], 'no longer planned: take it off the list');
});
