// What the purges of Places, events, series and deals share (docs/tech/BIN.md "What a purge deletes").
import { internal } from '../../_generated/api';
import type { Doc, Id } from '../../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../../_generated/server';
import { forget } from '../../moderation';
import { claimKey, clearClaim } from '../inbox.ts';
import { MIN } from '../time.ts';

/** Every index read of a purge takes at most this many rows; a fuller one leaves the rest to the next run (`purge.item`). */
export const ROWS = 500;

/** Deletes the rows; true when that was all of them. */
export async function drop(ctx: MutationCtx, rows: { _id: Id<any> }[]) {
  for (const r of rows) await ctx.db.delete(r._id);
  return rows.length < ROWS;
}

/**
 * The thing is gone for good: written down for the sweep (convex/purge.ts), which takes its id out of every array and
 * unindexed field. The first id after a sweep wakes the next one, a few minutes on, so a day's purges share one sweep.
 */
export async function gone(ctx: MutationCtx, kind: 'place' | 'event' | 'series' | 'deal', itemId: string, row: { name: string; cityId?: Id<'cities'>; lat?: number; lng?: number }) {
  const waiting = await ctx.db
    .query('purged')
    .withIndex('by_swept', (q) => q.eq('swept', undefined))
    .first();
  await ctx.db.insert('purged', { kind, itemId, ...row });
  if (!waiting) await ctx.scheduler.runAfter(5 * MIN, internal.purge.sweep, {});
}

/** What hangs off any thing by its id alone: the model's verdicts and corrections, open counts, admin claims. */
export async function byId(ctx: MutationCtx, id: string) {
  await forget(ctx, id);
  await drop(ctx, await ctx.db.query('aiCorrections').withIndex('by_target', (q) => q.eq('target', id)).take(ROWS));
  await drop(ctx, await ctx.db.query('opens').withIndex('by_item_day', (q) => q.eq('item', id)).take(ROWS));
  for (const lane of ['review', 'look'] as const) await clearClaim(ctx, claimKey(lane, id));
  await clearClaim(ctx, claimKey('look', id, 'page'));
  await clearClaim(ctx, claimKey('review', id, 'awareness'));
}

/** Reminders to get home from it (`/e/<id>`, `/p/<id>`), with their waiting checks. */
export async function dropReminders(ctx: MutationCtx, target: string) {
  for (const r of await ctx.db.query('homeReminders').withIndex('by_target', (q) => q.eq('target', target)).take(ROWS)) {
    if (r.jobId) await ctx.scheduler.cancel(r.jobId);
    if (r.cleanupJobId) await ctx.scheduler.cancel(r.cleanupJobId);
    await ctx.db.delete(r._id);
  }
}

export async function dropLinks(ctx: MutationCtx, links: Doc<'links'>[]) {
  for (const l of links) {
    await ctx.db.delete(l._id);
    if (l.imageCopyId) await ctx.storage.delete(l.imageCopyId);
  }
}

/**
 * A source's finds of it stay, without the id, as the memory that it was deleted: the source never brings it back
 * (finds.ts `takeFact`, `takeSpot`; maps.ts `planLookups` skips `quiet` ones). A hand-made "Doppelt?" pair is answered by its going.
 */
export async function forgetFinds(ctx: MutationCtx, field: 'eventId' | 'placeId', id: string) {
  const other = field === 'eventId' ? 'otherEventId' : 'otherPlaceId';
  const mine =
    field === 'eventId'
      ? await ctx.db.query('finds').withIndex('by_event', (q) => q.eq('eventId', id as Id<'events'>)).take(ROWS)
      : await ctx.db.query('finds').withIndex('by_place', (q) => q.eq('placeId', id as Id<'places'>)).take(ROWS);
  // shortcut: the first 500 open "Doppelt?" questions are read (no index by the other entry); a queue, never that long.
  const asks = (await ctx.db.query('finds').withIndex('by_ask', (q) => q.eq('ask', 'duplicate')).take(500)).filter((f) => f[other] === id);
  for (const f of [...mine, ...asks]) {
    if (!f.sourceId) {
      if (await ctx.db.get(f._id)) await ctx.db.delete(f._id);
      continue;
    }
    // Quiet only where nothing of ours stands for it any more: a live entry's find keeps its questions.
    const lost = f[field] === id || f[field] === undefined;
    const patch = { ...(f[field] === id && { [field]: undefined }), ...(f[other] === id && { [other]: undefined }), ask: undefined, askedAt: undefined, ...(lost && { quiet: true }) };
    await ctx.db.patch(f._id, patch as Partial<Doc<'finds'>>);
  }
}

/** The city's deleted Places (`purged`), for the place sources (lib/purge.ts `wasPurged`). */
export const tombsOf = (ctx: QueryCtx, cityId: Id<'cities'>) =>
  ctx.db
    .query('purged')
    .withIndex('by_city_kind', (q) => q.eq('cityId', cityId).eq('kind', 'place'))
    .take(2000);
