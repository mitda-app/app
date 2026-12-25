import assert from 'node:assert/strict';
import { test } from 'node:test';

import { holder, type Held } from './held.ts';

function setup() {
  let value: Held = { hidden: new Set(), done: 0 };
  let now = 0;
  let id = 0;
  const jobs = new Map<number, { at: number; f: () => void }>();
  const h = holder({ get: () => value, set: (v) => (value = v) }, { send: 100, stamp: 10 }, { set: (f, ms) => (jobs.set(++id, { at: now + ms, f }), id), clear: (t) => void jobs.delete(t) });
  const pass = async (ms: number) => {
    now += ms;
    for (const [key, job] of [...jobs]) if (job.at <= now && jobs.delete(key)) job.f();
    await new Promise((r) => setImmediate(r));
  };
  const sent: string[] = [];
  const errors: unknown[] = [];
  const decide = (key: string, fails = false) =>
    h.hold({ key, stamp: { text: key, yes: true }, send: async () => { sent.push(key); if (fails) throw new Error(key); }, onError: (e) => errors.push(e) });
  return { h, pass, sent, errors, decide, state: () => value };
}

test('a decision hides its entry at once and is sent when its time is up', async () => {
  const { pass, sent, decide, state } = setup();
  decide('a');
  assert.deepEqual([[...state().hidden], state().done, state().stamp?.text], [['a'], 1, 'a']);
  await pass(10);
  assert.equal(state().stamp, undefined);
  assert.deepEqual(sent, []);
  await pass(90);
  assert.deepEqual([sent, state().hidden.size, state().done], [['a'], 0, 1]);
});

test('back: nothing is sent and the entry is there again', async () => {
  const { pass, sent, decide, state } = setup();
  const back = decide('a');
  assert.equal(back(), true);
  await pass(200);
  assert.deepEqual([sent, state().hidden.size, state().done, state().stamp], [[], 0, 0, undefined]);
});

test('the next decision sends the one before it, which cannot be taken back any more', async () => {
  const { h, pass, sent, decide } = setup();
  const back = decide('a');
  decide('b');
  assert.deepEqual([sent, back()], [['a'], false]);
  h.flush();
  await pass(0);
  assert.deepEqual([sent, h.pending()], [['a', 'b'], false]);
  await pass(200);
  assert.deepEqual(sent, ['a', 'b']); // never twice
});

test('one that fails says so and is not counted', async () => {
  const { pass, errors, decide, state } = setup();
  decide('a', true);
  await pass(100);
  assert.deepEqual([errors.length, state().hidden.size, state().done], [1, 0, 0]);
});
