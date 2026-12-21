/// <reference types="node" />
// Run: node --test convex/lib/readerRoutes.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.ANTHROPIC_API_KEY = 'test'; // before the import: env is read when the module loads
const { claude } = await import('./reader.ts');
type Meter = import('./reader.ts').Meter;

/** The API mocked: each ask answers with the next of `replies`; what was asked is kept. */
async function asking(replies: { stop?: string; text?: string }[], run: () => Promise<unknown>) {
  const asked: { model: string; effort: string }[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (_url: unknown, init: { body: string }) => {
    const body = JSON.parse(init.body);
    asked.push({ model: body.model, effort: body.output_config.effort });
    const { stop = 'end_turn', text = '{}' } = replies[asked.length - 1] ?? {};
    const content = [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text }]; // read by type, not by place
    const usage = { input_tokens: 1, output_tokens: 1 };
    const events = [
      { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: null, stop_sequence: null, usage } },
      ...content.flatMap((content_block, index) => [{ type: 'content_block_start', index, content_block }, { type: 'content_block_stop', index }]),
      { type: 'message_delta', delta: { stop_reason: stop, stop_sequence: null }, usage },
      { type: 'message_stop' },
    ];
    return new Response(events.map((e) => `event: ${e.type}
data: ${JSON.stringify(e)}

`).join(''), { headers: { 'content-type': 'text/event-stream' } });
  }) as typeof fetch;
  try {
    return { result: await run().catch((e: Error) => e.message), asked };
  } finally {
    globalThis.fetch = real;
  }
}

test('claude: each task goes to its own model and effort', async () => {
  const t = await asking([{ text: '{"x":1}' }], () => claude('translate', 's', 'i', {}, { meter: null }));
  assert.deepEqual(t, { result: { x: 1 }, asked: [{ model: 'claude-haiku-5-5', effort: 'low' }] });
  const d = await asking([{ text: '{"text":"a"}' }], () => claude('draft', 's', 'i', {}, { meter: null }));
  assert.deepEqual(d.asked, [{ model: 'claude-sonnet-5-6', effort: 'medium' }]);
});

test('claude: a failed answer is asked once more, one tier up, and never further', async () => {
  const ok = (a: { good?: boolean }) => !!a.good;
  const better = await asking([{ text: '{"good":false}' }, { text: '{"good":true}' }], () => claude('listing', 's', 'i', {}, { ok, meter: null }));
  assert.deepEqual([better.result, better.asked.map((a) => a.model)], [{ good: true }, ['claude-sonnet-5-6', 'claude-opus-5-6']]);
  // The upper tier's answer stands even when it fails the check too: the caller's check sorts it out.
  const still = await asking([{ text: '{"good":false}' }, { text: '{"good":false,"n":2}' }], () => claude('listing', 's', 'i', {}, { ok, meter: null }));
  assert.deepEqual(still.result, { good: false, n: 2 });
  // Refused twice: one step only, then the error; a refusal above a usable answer gives that answer back.
  const refused = await asking([{ stop: 'refusal' }, { stop: 'refusal' }, { text: '{}' }], () => claude('flyer', 's', 'i', {}, { meter: null }));
  assert.deepEqual([refused.result, refused.asked.map((a) => a.model)], ['ai refusal', ['claude-sonnet-5-6', 'claude-opus-5-6']]);
  const kept = await asking([{ text: '{"good":false}' }, { stop: 'refusal' }], () => claude('detail', 's', 'i', {}, { ok, meter: null }));
  assert.deepEqual(kept.result, { good: false });
  const cut = await asking([{ stop: 'max_tokens', text: '{"events":[' }, { text: 'no json' }], () => claude('listing', 's', 'i', {}, { meter: null }));
  assert.deepEqual([cut.result, cut.asked.length], ['ai unreadable', 2]);
});

test('claude: every ask is billed, the failed one too; a stop lets none out', async () => {
  const bill: unknown[] = [];
  const meter: Meter = { may: async () => {}, log: async (a) => void bill.push([a.task, a.model, a.up, a.outcome, a.input, a.output]) };
  await asking([{ stop: 'max_tokens' }, { text: '{}' }], () => claude('detail', 's', 'i', {}, { meter }));
  assert.deepEqual(bill, [
    ['detail', 'claude-haiku-5-5', false, 'max_tokens', 1, 1],
    ['detail', 'claude-sonnet-5-6', true, 'ok', 1, 1],
  ]);
  const stopped = await asking([], () => claude('detail', 's', 'i', {}, { meter: { ...meter, may: () => Promise.reject(new Error('ai cap')) } }));
  assert.deepEqual([stopped.result, stopped.asked.length, bill.length], ['ai cap', 0, 2]);
});
