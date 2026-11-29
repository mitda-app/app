/// <reference types="node" />
// Run: node --test src/utils/ask-once.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { askOnce } from './ask-once.ts';

test('askOnce shares a request in flight, keeps the answer and turns a failure into the fallback', async () => {
  const answers = askOnce('unknown', (a) => a === 'unknown');
  let runs = 0;
  const run = async () => (runs++, 'yes');
  const [a, b] = await Promise.all([answers.ask('k', run), answers.ask('k', run)]);
  assert.deepEqual([a, b, runs], ['yes', 'yes', 1]);
  assert.equal(answers.get('k'), 'yes');
  assert.equal(answers.fresh('k'), true);
  assert.equal(await answers.ask('x', () => Promise.reject(new Error('offline'))), 'unknown');
  answers.clear();
  assert.equal(answers.get('k'), undefined);
});
