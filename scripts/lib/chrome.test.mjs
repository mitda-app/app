// Run: node --test scripts/lib/chrome.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

import { withLock } from './chrome.mjs';

test('one at a time, also after a failed run; a lock is taken over only from a process that is gone', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lock-'));
  const lock = join(dir, 'lock');
  let inside = 0;
  const run = () => withLock(async () => {
    assert.equal(++inside, 1);
    await sleep(1200); // longer than one look at the lock
    inside--;
  }, lock);
  await assert.rejects(withLock(async () => { throw new Error('x'); }, lock), /x/);
  await Promise.all([run(), run()]);
  assert.equal(existsSync(lock), false);
  writeFileSync(lock, String(spawnSync(process.execPath, ['-e', '']).pid));
  await run();
  rmSync(dir, { recursive: true, force: true });
});
