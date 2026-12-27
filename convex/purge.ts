// The bin's purge (docs/tech/BIN.md): `item` deletes one Place, event, series or deal for good with what hangs off it by
// index (convex/lib/binKinds/), batch by batch; `sweep` then takes the gone ids out of the arrays and unindexed fields
// of the tables in lib/purge.ts SWEEP, one page per run, for all ids of a day at once.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc } from './_generated/dataModel';
import { internalMutation, type MutationCtx } from './_generated/server';
import { purgeDeal, purgeEvent, purgeSeries } from './lib/binKinds/events';
import { purgePlace } from './lib/binKinds/places';
import { MAX_VOTE_ROWS } from './lib/plan';
import { stripped, SWEEP } from './lib/purge';

const kindV = v.union(v.literal('place'), v.literal('event'), v.literal('series'), v.literal('deal'));

export const item = internalMutation({
  args: { kind: kindV, id: v.string() },
  handler: async (ctx, { kind, id }) => {
    let done = true;
    // Gone already (another run, a Place's purge took its events along): nothing to do.
    const get = async <T extends 'places' | 'events' | 'eventSeries' | 'deals'>(table: T) => {
      const nid = ctx.db.normalizeId(table, id);
      return nid && (await ctx.db.get(nid));
    };
    if (kind === 'place') {
      const p = await get('places');
      if (p) done = await purgePlace(ctx, p);
    } else if (kind === 'event') {
      const e = await get('events');
      if (e) await purgeEvent(ctx, e);
    } else if (kind === 'series') {
      const s = await get('eventSeries');
      if (s) done = await purgeSeries(ctx, s);
    } else {
      const d = await get('deals');
      if (d) done = await purgeDeal(ctx, d);
    }
    if (!done) await ctx.scheduler.runAfter(0, internal.purge.item, { kind, id });
  },
});

const BATCH = 1000; // gone ids per sweep
const PAGE = 200; // rows per run

/** Starts a sweep over every SWEEP table for the ids gone since the last one. */
export const sweep = internalMutation({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db
      .query('purged')
      .withIndex('by_swept', (q) => q.eq('swept', undefined))
      .take(BATCH);
    if (rows.length === 0) return;
    const names = Object.fromEntries(rows.filter((r) => r.kind === 'place').map((r) => [r.itemId, r.name]));
    await ctx.scheduler.runAfter(0, internal.purge.sweepPage, { rows: rows.map((r) => r._id), ids: rows.map((r) => r.itemId), names, table: 0, cursor: null });
  },
});

export const sweepPage = internalMutation({
  args: { rows: v.array(v.id('purged')), ids: v.array(v.string()), names: v.record(v.string(), v.string()), table: v.number(), cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, args) => {
    const { rows, ids, names, table, cursor } = args;
    if (table >= SWEEP.length) {
      // Swept: a Place's row stays as its tombstone, the rest goes. Ids gone meanwhile get their own sweep.
      for (const id of rows) {
        const r = await ctx.db.get(id);
        if (r?.kind === 'place') await ctx.db.patch(id, { swept: true });
        else if (r) await ctx.db.delete(id);
      }
      await ctx.scheduler.runAfter(0, internal.purge.sweep, {});
      return;
    }
    const name = SWEEP[table];
    const gone = new Set(ids);
    const page = await ctx.db.query(name).paginate({ cursor, numItems: PAGE });
    for (const row of page.page) {
      const out = stripped(name, row as Record<string, unknown>, gone, names);
      if (!out) continue;
      if (name === 'plans') await dropVotes(ctx, row as Doc<'plans'>, out === 'delete', gone);
      if (out === 'delete') await ctx.db.delete(row._id);
      else await ctx.db.patch(row._id, out as never);
    }
    await ctx.scheduler.runAfter(0, internal.purge.sweepPage, page.isDone ? { ...args, table: table + 1, cursor: null } : { ...args, cursor: page.continueCursor });
  },
});

/** A plan's votes for what went, or all of them when the plan goes. */
async function dropVotes(ctx: MutationCtx, plan: Doc<'plans'>, all: boolean, gone: Set<string>) {
  const votes = await ctx.db
    .query('votes')
    .withIndex('by_plan_guest', (q) => q.eq('planId', plan._id))
    .take(MAX_VOTE_ROWS);
  for (const vote of votes) if (all || (vote.eventId && gone.has(vote.eventId)) || (vote.placeId && gone.has(vote.placeId))) await ctx.db.delete(vote._id);
}
