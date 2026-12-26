// Asks nobody waits for (docs/tech/AI.md "Batches"): Anthropic's Message Batches API answers them for half the price,
// within minutes to hours. A Convex action lives ten minutes at most, so a job that asks this way ends with `Later` and
// runs again from its first line when the answers are there: its tape gives back what it read before (`once`) and what
// the model said. Pure parts and the API calls; the rows and the schedule are convex/batch.ts.
import type Anthropic from '@anthropic-ai/sdk'; // the type only, see lib/reader.ts

import { holdOf } from './aiCost.ts';
import { env } from './env.ts';
import { isLater, Later, outcomeOf, sha, type Asked, type Params, type Said, type Task } from './reader.ts';
import { CITY_TZ, fromWallClock, HOUR, MIN, NIGHT_CUT_H, wallClock } from './time.ts';

/** One ask of a job. `message`: its answer; null = the batch brought none, so it is asked directly. */
type Ask = { id: string; task: Task; model: string; up: boolean; message?: Said | null };
export type Tape = { steps: Record<string, unknown>; asks: Ask[] };
export type Wanted = { ask: Ask; params: Params; hold: number };

/** All of them, each to its end: one that waits must not keep another from being put in line, or hide that it failed. */
export async function settle<T>(all: Promise<T>[]): Promise<T[]> {
  const got = await Promise.allSettled(all);
  const lost = got.flatMap((r) => (r.status === 'rejected' ? [r.reason as unknown] : []));
  if (lost.length > 0) throw lost.find((e) => !isLater(e)) ?? lost[0];
  return got.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
}

/**
 * One run of a job over its tape. An ask is found by the hash of everything it was asked with, so an answer never meets
 * another text than its own; one that is not on the tape is put in line, or null = ask directly. `may`: the switches and the cap.
 */
export function player(tape: Tape, patient: boolean, may: (task: Task) => Promise<void> = async () => {}) {
  const wanted = new Map<string, Wanted>();
  // Once an ask came back without an answer the rest goes directly too: a direct answer is on no tape, and another round would pay for it again.
  const waits = patient && tape.asks.every((a) => a.message);
  const making = new Map<string, Promise<unknown>>(); // two that want the same at once get the same
  const answered = (task: Task) => tape.asks.some((a) => a.task === task && a.message);
  return {
    wanted,
    held: () => [...wanted.values()].reduce((n, w) => n + w.hold, 0),
    answered,
    once: async <T>(name: string, make: () => Promise<T>): Promise<T> => {
      if (name in tape.steps) return tape.steps[name] as T;
      if (!making.has(name)) making.set(name, make());
      return (tape.steps[name] = await making.get(name)) as T;
    },
    later: async (task: Task, params: Params, up: boolean): Promise<Said | null> => {
      const id = await sha(JSON.stringify(params));
      const had = tape.asks.find((a) => a.id === id);
      if (had?.message) return had.message;
      if (!up && answered(task)) await may(task); // `claude` let it pass for the answers there are: this one is new
      if (!waits) return null;
      wanted.set(id, { ask: { id, task, model: params.model, up }, params, hold: holdOf(params) });
      throw new Later();
    },
  };
}

// --- The clock ---

export const PATIENCE = 2 * HOUR; // from a job's first batch; then what is still out is cancelled and asked directly
const GRACE = 30 * MIN; // for a cancelled batch to end: what it had finished is paid for, and used
const DEAD = 15 * MIN; // an action lives 10 minutes: a step older than this died with a restart or a deploy

/** May a job that has waited since `since` wait for another round? Only in the first half. */
export const mayWait = (since: number, now: number) => now - since < PATIENCE / 2;

/** What to do with a job's row now: 'direct' = go on without the batch, 'again' = its run died, the tape still has all. */
export function plan(r: { state: 'sending' | 'waiting' | 'running'; since: number; at: number; tries: number }, now: number): 'leave' | 'look' | 'cancel' | 'direct' | 'again' | 'drop' {
  if (r.state === 'running') return now - r.at < DEAD ? 'leave' : r.tries < 2 ? 'again' : 'drop';
  if (r.state === 'sending') return now - r.at < DEAD ? 'leave' : 'direct';
  const waited = now - r.since;
  return waited < PATIENCE ? 'look' : waited < PATIENCE + GRACE ? 'cancel' : 'direct';
}

/** Tonight or tomorrow night: too close for its details or the gate to wait. */
export function soon(startsAt: number, now = Date.now()) {
  const w = wallClock(now, CITY_TZ);
  return startsAt < fromWallClock(w.y, w.m, w.d + 2, NIGHT_CUT_H, CITY_TZ);
}

// --- The API ---

const batches = async () => new (await import('@anthropic-ai/sdk')).default({ apiKey: env.ANTHROPIC_API_KEY, timeout: 120_000, maxRetries: 2 }).messages.batches;
type Results = Map<string, Anthropic.Messages.MessageBatchResult>;

export const send = async (wanted: Wanted[]) => (await (await batches()).create({ requests: wanted.map((w) => ({ custom_id: w.ask.id, params: w.params })) })).id;

/** What a batch brought, by ask; null while it runs. `cancel`: end it, what is finished by then still comes. */
export async function results(batchId: string, cancel: boolean): Promise<Results | null> {
  const api = await batches();
  const { processing_status } = await api.retrieve(batchId);
  if (processing_status !== 'ended') {
    if (cancel && processing_status === 'in_progress') await api.cancel(batchId);
    return null;
  }
  const out: Results = new Map();
  for await (const r of await api.results(batchId)) out.set(r.custom_id, r.result);
  return out;
}

/** Anthropic keeps a batch for 29 days; ours is of no use once its answers are on the tape. */
export const forget = async (batchId: string) => void (await (await batches()).delete(batchId).catch(() => {}));

/** The answers onto the tape, and what the bill says of each: half price, and nothing for an ask that got none. */
export function land(tape: Tape, got: Results): { tape: Tape; bill: Asked[] } {
  const bill: Asked[] = [];
  const asks = tape.asks.map((a): Ask => {
    if (a.message !== undefined) return a;
    const r = got.get(a.id);
    const m = r?.type === 'succeeded' ? r.message : null;
    if (r?.type === 'errored') console.warn(`batch: ${a.task} not answered`, r.error.error);
    const { input_tokens = 0, output_tokens = 0, cache_read_input_tokens, cache_creation_input_tokens } = m?.usage ?? {};
    bill.push({ task: a.task, model: a.model, up: a.up, batch: true, outcome: m ? outcomeOf(m) : (r?.type ?? 'late'), input: input_tokens, output: output_tokens, cacheRead: cache_read_input_tokens ?? 0, cacheWrite: cache_creation_input_tokens ?? 0 });
    return { ...a, message: m && { content: m.content, stop_reason: m.stop_reason } };
  });
  return { tape: { ...tape, asks }, bill };
}
