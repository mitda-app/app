/// <reference types="node" />
// Run: node --test convex/judge.test.ts
// Two runs of the judge at once must not pay for the same answers, and a run that died must not stop the next ones
// (judge.ts `alone`), against a small database in memory with a stand-in for the model.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getFunctionName } from 'convex/server';

import { bundle, world as database } from '../scripts/lib/convex-fake.mjs';

type Row = Record<string, any>;
process.env.ANTHROPIC_API_KEY = 'k';
const fns: Row = await bundle("export * from './judge'");

/** A backend with found places that wait. `asked`: the places of every ask that was paid for; `hold`: the answers wait for it. */
async function setup(names: string[], hold: Promise<void> = Promise.resolve()) {
  const { db, of } = database();
  const [asked, later]: [string[], Row[]] = [[], []];
  globalThis.fetch = (async (_: string, init: Row) => {
    const body = JSON.stringify(JSON.parse(init.body).messages);
    const these = names.filter((n) => body.includes(n));
    asked.push(...these);
    await hold;
    const text = JSON.stringify({ places: these.map((_, i) => ({ n: i + 1, out: false, sure: 'sure', why: 'x' })) });
    const events: Row[] = [
      { type: 'message_start', message: { type: 'message', role: 'assistant', model: 'm', content: [], usage: { input_tokens: 1, output_tokens: 1 } } },
      { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
      { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } },
      { type: 'content_block_stop', index: 0 },
      { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 1 } },
      { type: 'message_stop' },
    ];
    return new Response(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
  }) as typeof fetch;
  const call = async (ref: any, args: Row): Promise<any> => {
    const [file, name] = getFunctionName(ref).split(':');
    return file === 'judge' ? fns[name]._handler(ctx, args) : name === 'recall' ? { rules: '', seen: '', key: '' } : null;
  };
  const ctx: Row = { db, runQuery: call, runMutation: call, scheduler: { runAfter: async (_: number, ref: any, args: Row) => void later.push({ name: getFunctionName(ref), args }) } };
  const sourceId = await db.insert('sources', { kind: 'maps', active: true });
  const find = (name: string, over: Row = {}) => db.insert('finds', { sourceId, key: name, seenAt: 1, spot: { key: name, name, lat: 50, lng: 12, category: 'bar' }, ...over });
  for (const n of names) await find(n);
  return { db, of, find, asked, later, run: (now?: boolean) => fns.run._handler(ctx, { now }), todo: async () => (await fns.placesTodo._handler(ctx, {})).sources.flatMap((s: Row) => s.places.map((p: Row) => p.name)) };
}

test('a second run asks nothing while the first is at it, and what came meanwhile gets a run of its own', async () => {
  let go = () => {};
  const w = await setup(['Zum Anker', 'Kaffeesatz'], new Promise((r) => (go = r)));
  const first = w.run();
  while (w.asked.length === 0) await new Promise((r) => setTimeout(r, 1));
  await w.run();
  await w.run(true);
  assert.deepEqual(w.asked, ['Zum Anker', 'Kaffeesatz']);
  assert.deepEqual(w.later, []);
  go();
  await first;
  assert.deepEqual(w.later, [{ name: 'judge:run', args: { now: true } }]); // one for both, at once as one of them wished
  assert.ok(w.of('finds').every((f) => f.fit.at > 0));
  assert.deepEqual(w.of('judging'), []);
});

test('a run that died holds nobody up once its time is over', async () => {
  const w = await setup(['Zum Anker']);
  await w.db.insert('judging', { key: 'places', until: Date.now() + 60_000 });
  await w.run();
  assert.deepEqual(w.asked, []);
  w.of('judging')[0].until = Date.now() - 1;
  await w.run();
  assert.deepEqual([w.asked, w.of('judging')], [['Zum Anker'], []]);
});

test('only what is open and was not looked at since the last decision is looked at', async () => {
  const w = await setup(['new']);
  await w.find('looked at', { fit: { at: 10 } });
  await w.find('answered', { quiet: true });
  await w.find('ours', { placeId: 'places_1' });
  await w.find('worked on', { fix: {} });
  assert.deepEqual(await w.todo(), ['new']);
  await w.db.insert('aiCorrections', { task: 'places', title: 'x', fields: [], changed: true, at: 20 });
  assert.deepEqual(await w.todo(), ['new', 'looked at']);
});
