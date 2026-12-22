// Jobs nobody waits for, asked through the Message Batches API (docs/tech/AI.md "Batches", lib/batch.ts): `patient` wraps
// an action, one row of `aiJobs` stands for it while its asks are out, `collect` (convex/crons.ts) brings the answers.
import { makeFunctionReference, type RegisteredAction } from 'convex/server';
import { v, type ObjectType, type PropertyValidators } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, type ActionCtx, type MutationCtx, type QueryCtx } from './_generated/server';
import { bill, metered } from './ai';
import { forget, land, mayWait, plan, player, results, send, type Tape } from './lib/batch';
import { env } from './lib/env';
import { isLater, type Meter } from './lib/reader';

/**
 * What a job gets: `once` keeps what a step read (a page, the time, our memory), so the run that has the answer works
 * with the very input it was asked with; `meter` goes to every ask. `resumed`: a run after a wait.
 */
export type Job = { once: <T>(name: string, make: () => Promise<T>) => Promise<T>; meter: Meter; resumed: boolean };
/** A job that asks directly: someone waits, or batches are off. */
export const plain = (ctx: ActionCtx): Job => ({ once: (_, make) => make(), meter: metered(ctx), resumed: false });

/**
 * An internal action whose asks may wait. `run`: its own name ('finder:read'), to run it again. `keyOf`: what the job is
 * about, one row at a time each; null = ask directly. What `work` does before its last ask is done again by the next
 * run: put it into `once`, or let it bear being done twice. Every one also takes `now`: someone waits for it, so it asks
 * directly. Returns null when it waits, or is waited for already.
 */
export function patient<V extends PropertyValidators, R>(run: string, takes: V, keyOf: (args: ObjectType<V>) => string | null, work: (ctx: ActionCtx, args: ObjectType<V>, job: Job) => Promise<R>): RegisteredAction<'internal', ObjectType<V> & { now?: boolean; jobId?: Id<'aiJobs'> }, Promise<R | null>> {
  const handler = async (ctx: ActionCtx, { jobId, now, ...rest }: { jobId?: Id<'aiJobs'>; now?: boolean }): Promise<R | null> => {
    const args = rest as ObjectType<V>;
    const batching = env.AI_BATCH !== 'off' && !!env.ANTHROPIC_API_KEY;
    const key = jobId || now || !batching ? null : keyOf(args);
    if (!jobId && key === null) return work(ctx, args, plain(ctx));
    const row = jobId ? await ctx.runQuery(internal.batch.get, { id: jobId }) : null;
    if (jobId ? !row : await ctx.runQuery(internal.batch.isOut, { key: key! })) return null;
    const tape = row ? await load(ctx, row) : { steps: {}, asks: [] };
    if (!tape) return null;
    let id = row?._id;
    const over = async () => void (id && (await ctx.runMutation(internal.batch.end, { id })));
    for (let patience = batching && (!row || mayWait(row.since, Date.now())); ; patience = false) {
      let own: Meter;
      const play = player(tape, patience, (task) => own.may(task));
      own = metered(ctx, play.held);
      const meter: Meter = { ...own, later: play.later, may: async (task) => (play.answered(task) ? undefined : own.may(task)) }; // what is paid for is used, whatever the cap says by now
      try {
        const done = await work(ctx, args, { once: play.once, meter, resumed: !!row });
        await over();
        return done;
      } catch (e) {
        if (!isLater(e)) {
          await over();
          throw e;
        }
        const wanted = [...play.wanted.values()];
        const file = await keep(ctx, { steps: tape.steps, asks: [...tape.asks, ...wanted.map((w) => w.ask)] });
        const parked = await ctx.runMutation(internal.batch.park, { id, key: row?.key ?? key!, run, args, tape: file, hold: play.held() });
        if (!parked) return null; // the same job, started twice at once: the other one is out
        id = parked;
        try {
          await ctx.runMutation(internal.batch.sent, { id, batchId: await send(wanted) });
          return null;
        } catch (e) {
          console.warn(`batch: ${run} not sent, asked directly`, e);
          await ctx.runMutation(internal.batch.unpark, { id });
        }
      }
    }
  };
  // Nothing of this file's own top level here: ai.ts calls this while it loads, and the two import each other.
  return internalAction({ args: { ...takes, now: v.optional(v.boolean()), jobId: v.optional(v.id('aiJobs')) } as PropertyValidators, handler }) as unknown as ReturnType<typeof patient<V, R>>;
}

const keep = (ctx: ActionCtx, tape: Tape) => ctx.storage.store(new Blob([JSON.stringify(tape)]));
async function load(ctx: ActionCtx, row: Doc<'aiJobs'>): Promise<Tape | null> {
  const file = await ctx.storage.get(row.tape);
  if (file) return JSON.parse(await file.text()) as Tape;
  await ctx.runMutation(internal.batch.end, { id: row._id });
  return null;
}

export const get = internalQuery({ args: { id: v.id('aiJobs') }, handler: (ctx, { id }) => ctx.db.get(id) });
const byKey = (ctx: QueryCtx, key: string) =>
  ctx.db
    .query('aiJobs')
    .withIndex('by_key', (q) => q.eq('key', key))
    .first();
export const isOut = internalQuery({ args: { key: v.string() }, handler: async (ctx, { key }) => !!(await byKey(ctx, key)) });

/** Before the batch is sent, so a job that dies in between is found (`plan`) and asked directly. */
export const park = internalMutation({
  args: { id: v.optional(v.id('aiJobs')), key: v.string(), run: v.string(), args: v.any(), tape: v.id('_storage'), hold: v.number() },
  handler: async (ctx, { id, tape, hold, ...job }): Promise<Id<'aiJobs'> | null> => {
    const old = id ? await ctx.db.get(id) : await byKey(ctx, job.key);
    if (!!id !== !!old) {
      await ctx.storage.delete(tape);
      return null;
    }
    const now = Date.now();
    const doc = { tape, hold, batchId: undefined, state: 'sending' as const, at: now };
    if (!old) return ctx.db.insert('aiJobs', { ...job, ...doc, since: now, tries: 0 });
    await ctx.storage.delete(old.tape);
    await ctx.db.patch(old._id, doc);
    return old._id;
  },
});
export const sent = internalMutation({
  args: { id: v.id('aiJobs'), batchId: v.string() },
  handler: (ctx, { id, batchId }) => ctx.db.patch(id, { batchId, state: 'waiting', at: Date.now() }),
});
export const unpark = internalMutation({ args: { id: v.id('aiJobs') }, handler: (ctx, { id }) => ctx.db.patch(id, { state: 'running', hold: 0, at: Date.now() }) });

async function drop(ctx: MutationCtx, r: Doc<'aiJobs'>) {
  await ctx.storage.delete(r.tape);
  await ctx.db.delete(r._id);
}
export const end = internalMutation({
  args: { id: v.id('aiJobs') },
  handler: async (ctx, { id }) => {
    const r = await ctx.db.get(id);
    if (r) await drop(ctx, r);
  },
});

async function goOn(ctx: MutationCtx, r: Doc<'aiJobs'>, patch: Partial<Doc<'aiJobs'>>) {
  await ctx.db.patch(r._id, { ...patch, state: 'running', at: Date.now() });
  await ctx.scheduler.runAfter(0, makeFunctionReference<'action'>(r.run), { ...r.args, jobId: r._id });
}

/** Every 5 minutes: looks after every job that is out (lib/batch.ts `plan`). */
export const collect = internalMutation({
  args: {},
  handler: async (ctx) => {
    for (const r of await ctx.db.query('aiJobs').take(1000)) {
      const next = plan(r, Date.now());
      if (next === 'again') await goOn(ctx, r, { tries: r.tries + 1 });
      else if (next === 'drop') await drop(ctx, r);
      else if (next !== 'leave') await ctx.scheduler.runAfter(0, internal.batch.pick, { id: r._id, how: next });
    }
  },
});

/** One batch: when it has ended, its answers go onto the job's tape and the job goes on. `how`: `plan`'s word. */
export const pick = internalAction({
  args: { id: v.id('aiJobs'), how: v.union(v.literal('look'), v.literal('cancel'), v.literal('direct')) },
  handler: async (ctx, { id, how }): Promise<void> => {
    const row: Doc<'aiJobs'> | null = await ctx.runQuery(internal.batch.get, { id });
    if (!row || row.state === 'running') return;
    const got = how === 'direct' || !row.batchId ? new Map() : await results(row.batchId, how === 'cancel');
    const tape = got && (await load(ctx, row));
    if (!tape) return;
    const landed = land(tape, got);
    const mine: boolean = await ctx.runMutation(internal.batch.landed, { id, batchId: row.batchId, tape: await keep(ctx, landed.tape), bill: landed.bill });
    if (mine && row.batchId) await forget(row.batchId);
  },
});

/** The bill, the tape and the next run in one transaction: an answer picked up twice counts once. */
export const landed = internalMutation({
  args: { id: v.id('aiJobs'), batchId: v.optional(v.string()), tape: v.id('_storage'), bill: v.array(v.any()) },
  handler: async (ctx, { id, batchId, tape, bill: asked }): Promise<boolean> => {
    const r = await ctx.db.get(id);
    if (!r || r.state === 'running' || r.batchId !== batchId) {
      await ctx.storage.delete(tape);
      return false;
    }
    for (const a of asked) await bill(ctx, a);
    await ctx.storage.delete(r.tape);
    await goOn(ctx, r, { tape, hold: 0 });
    return true;
  },
});
