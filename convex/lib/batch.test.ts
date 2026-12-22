/// <reference types="node" />
// Run: node --test convex/lib/batch.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.ANTHROPIC_API_KEY = 'test'; // before the import: env is read when the module loads
const { claude, isLater, Later } = await import('./reader.ts');
const { forget, land, mayWait, PATIENCE, plan, player, results, send, settle, soon } = await import('./batch.ts');
type Tape = import('./batch.ts').Tape;
type Meter = import('./reader.ts').Meter;

const MIN = 60_000;
type Reply = { stop?: string; text?: string } | 'errored' | 'expired' | 'canceled';
const usage = { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
const message = ({ stop = 'end_turn', text = '{}' }: { stop?: string; text?: string }) => ({ content: [{ type: 'text', text }], stop_reason: stop, usage });
const result = (r: Reply) => (typeof r === 'string' ? { type: r, ...(r === 'errored' && { error: { error: { type: 'api_error' } } }) } : { type: 'succeeded', message: message(r) });

/**
 * A job as convex/batch.ts runs it, without Convex: each round's asks are answered by the next of `rounds` (in the order
 * they were asked), the tape goes through JSON in between as it does through its file. `direct`: what direct asks answer.
 */
async function play(work: (job: ReturnType<typeof player> & { meter: Meter }) => Promise<unknown>, rounds: Reply[][], direct: Reply[] = [], patient: (round: number) => boolean = () => true, may = async () => {}) {
  let tape: Tape = { steps: {}, asks: [] };
  const asked: string[] = []; // 'batch claude-…' | 'direct claude-…'
  const bill: string[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (_: unknown, init: { body: string }) => {
    const { model } = JSON.parse(init.body);
    asked.push(`direct ${model}`);
    const { stop = 'end_turn', text = '{}' } = (direct[asked.filter((a) => a.startsWith('direct')).length - 1] ?? {}) as { stop?: string; text?: string };
    const events = [
      { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model, content: [], stop_reason: null, stop_sequence: null, usage } },
      ...[{ type: 'content_block_start', index: 0, content_block: { type: 'text', text } }, { type: 'content_block_stop', index: 0 }],
      ...[{ type: 'message_delta', delta: { stop_reason: stop, stop_sequence: null }, usage }, { type: 'message_stop' }],
    ];
    return new Response(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
  }) as typeof fetch;
  try {
    for (let round = 0; round < 10; round++) {
      const run = player(tape, patient(round), may);
      const meter: Meter = { may: async (t) => (run.answered(t) ? undefined : may()), log: async (a) => void bill.push(`${a.outcome}${a.up ? ' up' : ''}`), later: run.later };
      try {
        return { result: await work({ ...run, meter }), asked, bill, rounds: round };
      } catch (e) {
        if (!isLater(e)) return { result: (e as Error).message, asked, bill, rounds: round };
      }
      const wanted = [...run.wanted.values()];
      asked.push(...wanted.map((w) => `batch ${w.params.model}`));
      const got = new Map(wanted.map((w, i) => [w.ask.id, result(rounds[round][i])]));
      const landed = land(JSON.parse(JSON.stringify({ steps: tape.steps, asks: [...tape.asks, ...wanted.map((w) => w.ask)] })), got as never);
      tape = JSON.parse(JSON.stringify(landed.tape));
      bill.push(...landed.bill.map((a) => `${a.batch ? 'half ' : ''}${a.outcome}${a.up ? ' up' : ''}`));
    }
    throw new Error('a loop');
  } finally {
    globalThis.fetch = real;
  }
}
const one = (ok?: (a: { good?: boolean }) => boolean) => (job: { meter: Meter }) => claude('detail', 's', 'i', {}, { ok, meter: job.meter });
const [HAIKU, SONNET] = ['claude-haiku-5-5', 'claude-sonnet-5-6'];

test('a batch answers an ask, and the bill says half once', async () => {
  const r = await play(one(), [[{ text: '{"x":1}' }]]);
  assert.deepEqual([r.result, r.asked, r.bill], [{ x: 1 }, [`batch ${HAIKU}`], ['half ok']]);
});

test('no answer from the batch (errored, expired, cancelled): asked directly, once', async () => {
  for (const lost of ['errored', 'expired', 'canceled'] as const) {
    const r = await play(one(), [[lost]], [{ text: '{"x":2}' }]);
    assert.deepEqual([r.result, r.asked, r.bill], [{ x: 2 }, [`batch ${HAIKU}`, `direct ${HAIKU}`], [`half ${lost}`, 'ok']]);
  }
  // Nothing at all came back (the batch took too long and was given up).
  assert.deepEqual(land({ steps: {}, asks: [{ id: 'a', task: 'detail', model: HAIKU, up: false }] }, new Map()).bill.map((b) => [b.outcome, b.input]), [['late', 0]]);
});

test('the step up waits for a batch too while there is time, else it goes directly; one step only', async () => {
  const ok = (a: { good?: boolean }) => !!a.good;
  const failed: Reply[] = [{ text: '{"good":false}' }, { stop: 'refusal' }, { stop: 'max_tokens' }, { text: 'no json' }, { stop: 'schema_enforcement_failed', text: '{"good":true}' }];
  for (const first of failed) {
    const r = await play(one(ok), [[first], [{ text: '{"good":true}' }]]);
    assert.deepEqual([r.result, r.asked], [{ good: true }, [`batch ${HAIKU}`, `batch ${SONNET}`]]);
  }
  const late = await play(one(ok), [[{ text: '{"good":false}' }]], [{ text: '{"good":true}' }], (round) => round === 0);
  assert.deepEqual([late.result, late.asked, late.bill], [{ good: true }, [`batch ${HAIKU}`, `direct ${SONNET}`], ['half ok', 'ok up']]);
  const never = await play(one(ok), [[{ stop: 'refusal' }], [{ stop: 'refusal' }]]);
  assert.deepEqual([never.result, never.asked.length], ['ai refusal', 2]);
  const kept = await play(one(ok), [[{ text: '{"good":false}' }], [{ stop: 'refusal' }]]);
  assert.deepEqual(kept.result, { good: false });
});

test('the run with the answer works with what it was asked about, not with what is there now', async () => {
  let page = 'Konzert am 3.';
  const read = (job: { meter: Meter; once: <T>(n: string, make: () => Promise<T>) => Promise<T> }) =>
    job.once('page', async () => page).then(async (text) => {
      page = 'something else';
      return { text, said: await claude('listing', 's', text, {}, { meter: job.meter }) };
    });
  const r = await play(read, [[{ text: '{"n":1}' }]]);
  assert.deepEqual([r.result, r.asked.length], [{ text: 'Konzert am 3.', said: { n: 1 } }, 1]);
});

test('an answer never meets another input: a changed ask is a new ask', async () => {
  let n = 0;
  const r = await play((job) => claude('detail', 's', `input ${Math.min(++n, 2)}`, {}, { meter: job.meter }), [[{ text: '{"for":1}' }], [{ text: '{"for":2}' }]]);
  assert.deepEqual([r.result, r.asked.length], [{ for: 2 }, 2]);
});

test('several asks go out together, the same one once; after a lost answer nothing waits again', async () => {
  const ok = (a: { good?: boolean }) => !!a.good;
  const both = (job: { meter: Meter }) => settle(['a', 'b', 'a'].map((i) => claude('flyer', 's', i, {}, { ok, meter: job.meter })));
  const r = await play(both, [[{ text: '{"good":1}' }, { text: '{"good":2}' }]]);
  assert.deepEqual([r.result, r.asked.length, r.rounds], [[{ good: 1 }, { good: 2 }, { good: 1 }], 2, 1]);
  // One is lost, the other fails its check: both go on directly, in the same run.
  const two = (job: { meter: Meter }) => settle(['a', 'b'].map((i) => claude('flyer', 's', i, {}, { ok, meter: job.meter })));
  const mixed = await play(two, [['errored', { text: '{"good":0}' }]], [{ text: '{"good":3}' }, { text: '{"good":3}' }]);
  assert.deepEqual([mixed.result, mixed.rounds, mixed.asked.filter((a) => a.startsWith('direct')).length], [[{ good: 3 }, { good: 3 }], 1, 2]);
});

test('settle: a real failure counts before a wait, and everything ran to its end', async () => {
  let ended = 0;
  const slow = new Promise<never>((_, no) => setTimeout(() => (ended++, no(new Error('ai 500'))), 5));
  await assert.rejects(settle([Promise.reject(new Later()), slow]), /ai 500/);
  assert.equal(ended, 1);
  await assert.rejects(settle([Promise.resolve(1), Promise.reject(new Later())]), Later);
});

test('the cap: what is paid for is used, a new ask and a direct one are stopped', async () => {
  let asks = 0;
  const cap = async () => {
    if (asks++ > 0) throw new Error('ai cap');
  };
  const used = await play(one(), [[{ text: '{"x":1}' }]], [], () => true, cap);
  assert.deepEqual(used.result, { x: 1 });
  asks = 0;
  const lost = await play(one(), [['expired']], [], () => true, cap);
  assert.deepEqual([lost.result, lost.asked.length], ['ai cap', 1]);
  // The next run wants one more of a task that has an answer already.
  asks = 0;
  let n = 0;
  const more = await play((job) => (n++, settle(Array.from({ length: n }, (_, i) => claude('flyer', 's', `${i}`, {}, { meter: job.meter })))), [[{ text: '{}' }]], [], () => true, cap);
  assert.deepEqual([more.result, more.asked.length], ['ai cap', 1]);
});

test('plan: wait, look, cancel, go on without; a run that died comes back twice', () => {
  const row = { state: 'waiting' as const, since: 0, at: 0, tries: 0 };
  assert.deepEqual([0, PATIENCE - 1, PATIENCE, PATIENCE + 30 * MIN].map((now) => plan(row, now)), ['look', 'look', 'cancel', 'direct']);
  assert.deepEqual([0, 15 * MIN].map((now) => plan({ ...row, state: 'sending' }, now)), ['leave', 'direct']); // a restart between the row and the batch
  assert.deepEqual([0, 1, 2].map((tries) => plan({ ...row, state: 'running', tries }, 15 * MIN)), ['again', 'again', 'drop']);
  assert.equal(plan({ ...row, state: 'running' }, 14 * MIN), 'leave');
  assert.deepEqual([mayWait(0, PATIENCE / 2 - 1), mayWait(0, PATIENCE / 2)], [true, false]);
});

test('soon: through tomorrow night', () => {
  const now = Date.parse('2026-12-22T18:35:00+01:00');
  assert.deepEqual(['2026-12-22T20:00:00+01:00', '2026-12-24T01:00:00+01:00', '2026-12-24T19:00:00+01:00'].map((d) => soon(Date.parse(d), now)), [true, true, false]);
});

test('the API: sent, still running, cancelled when told, results by id, deleted', async () => {
  const calls: string[] = [];
  let status = 'in_progress';
  const real = globalThis.fetch;
  globalThis.fetch = (async (url: string, init: { method: string; body?: string }) => {
    const path = String(url).replace('https://api.anthropic.com/v1/messages/batches', '');
    calls.push(`${init.method} ${path}`);
    if (path === '/b/results') return new Response([{ custom_id: 'y', result: { type: 'expired' } }, { custom_id: 'x', result: result({ text: '{}' }) }].map((l) => JSON.stringify(l)).join('\n'));
    return Response.json({ id: 'b', processing_status: status, results_url: 'https://api.anthropic.com/v1/messages/batches/b/results' });
  }) as typeof fetch;
  try {
    const params = { model: HAIKU, max_tokens: 10, messages: [] };
    assert.equal(await send([{ ask: { id: 'x', task: 'detail', model: HAIKU, up: false }, params, hold: 1 }]), 'b');
    assert.equal(await results('b', false), null);
    assert.equal(await results('b', true), null);
    status = 'canceling';
    assert.equal(await results('b', true), null); // not cancelled again
    status = 'ended';
    const got = await results('b', true);
    assert.deepEqual([got?.get('x')?.type, got?.get('y')?.type], ['succeeded', 'expired']);
    await forget('b');
    assert.deepEqual(calls, ['POST ', 'GET /b', 'GET /b', 'POST /b/cancel', 'GET /b', 'GET /b', 'GET /b', 'GET /b/results', 'DELETE /b']);
  } finally {
    globalThis.fetch = real;
  }
});
