// The bin (docs/tech/BIN.md): "Löschen" everywhere puts a thing here for 30 days; "Wiederherstellen" brings it back
// as it was; the daily job, or "Endgültig löschen", deletes it for good. The kinds: convex/lib/bin.ts.
import { ConvexError, v } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import { internal } from './_generated/api';
import { internalMutation, mutation, query, type QueryCtx } from './_generated/server';
import { gateManager, requireAdmin, requireRole, requireUser } from './lib/access';
import { cached } from './lib/cache';
import { DEBOUNCE_MS } from './lib/changes';
import { noteShown } from './lib/note';
import { MIN } from './lib/time';
import { binItem, isKind, itemOf, organizerOf, purgeRow, restoreRow, teamKind } from './lib/bin';

/** Who may touch a thing of this kind of this organizer: admins always, a team (manager) its own events, series and deals. */
async function allowed(ctx: QueryCtx, kind: string, organizerId: Doc<'bin'>['organizerId']) {
  if (teamKind(kind) && organizerId) {
    const access = await requireRole(ctx, organizerId, 'manager');
    return { user: access.user, asAdmin: access.asAdmin };
  }
  return { user: await requireAdmin(ctx), asAdmin: true };
}

/** "Löschen": into the bin. Returns the row for "Rückgängig". */
export const put = mutation({
  args: { kind: v.string(), id: v.string() },
  handler: async (ctx, { kind, id }) => {
    if (!isKind(kind)) throw new ConvexError('bad kind');
    const doc = await itemOf(ctx, kind, id);
    if (!doc) throw new ConvexError('not found');
    const who = await allowed(ctx, kind, await organizerOf(ctx, kind, doc));
    if (kind === 'place' && who.asAdmin) await noteShown(ctx, doc as unknown as Doc<'places'>, false, who.user._id);
    return binItem(ctx, who, kind, doc);
  },
});

async function rowOf(ctx: QueryCtx, binId: string) {
  const id = ctx.db.normalizeId('bin', binId);
  const row = id && (await ctx.db.get(id));
  if (!row) throw new ConvexError('not found');
  return { row, who: await allowed(ctx, row.kind, row.organizerId) };
}

export const restore = mutation({
  args: { binId: v.string() },
  handler: async (ctx, { binId }) => {
    const { row, who } = await rowOf(ctx, binId);
    await restoreRow(ctx, who, row);
    const place = row.kind === 'place' && who.asAdmin ? await ctx.db.get(row.itemId as Doc<'places'>['_id']) : null;
    if (place) await noteShown(ctx, place, true, who.user._id);
    return { kind: row.kind, itemId: row.itemId };
  },
});

/** "Endgültig löschen": now instead of after 30 days. */
export const purgeNow = mutation({
  args: { binId: v.string() },
  handler: async (ctx, { binId }) => {
    const { row } = await rowOf(ctx, binId);
    // One item per mutation, like the daily job: a Place with a long past may not fit next to anything else.
    await ctx.db.patch(row._id, { purgeAt: 0 });
    // Not before the notice to those who planned it is out (convex/changes.ts `flush` reads the event).
    const wait = Math.max(0, row._creationTime + DEBOUNCE_MS + MIN - Date.now());
    await ctx.scheduler.runAfter(wait, internal.bin.purgeOne, { binId: row._id });
  },
});

/**
 * The bin, newest first: a team's own (`organizerId`), or for admins everything. `purgeAt` 0 = being deleted right now.
 */
export const list = query({
  args: { organizerId: v.optional(v.string()) },
  handler: async (ctx, { organizerId }) => {
    let rows: Doc<'bin'>[];
    if (organizerId) {
      const access = await gateManager(ctx, organizerId);
      rows = await ctx.db
        .query('bin')
        .withIndex('by_organizer', (q) => q.eq('organizerId', access.organizer._id))
        .order('desc')
        .take(300);
    } else {
      await requireAdmin(ctx);
      rows = await ctx.db.query('bin').order('desc').take(300);
    }
    const get = cached(ctx);
    return Promise.all(
      rows.map(async (r) => ({
        _id: r._id,
        kind: r.kind,
        itemId: r.itemId,
        title: r.title,
        at: r._creationTime,
        purgeAt: r.purgeAt,
        by: (await get(r.by))?.name ?? null,
        organizerId: r.organizerId ?? null,
        // What went with it, by kind: { event: 12, deal: 1 }.
        with: (r.children ?? []).reduce<Record<string, number>>((n, c) => ({ ...n, [c.kind]: (n[c.kind] ?? 0) + 1 }), {}),
      })),
    );
  },
});

/** Is this thing in the bin, and under which row? For the page of a binned thing an admin or its team still opens. */
export const of = query({
  args: { itemId: v.string() },
  handler: async (ctx, { itemId }) => {
    await requireUser(ctx);
    const row = await ctx.db
      .query('bin')
      .withIndex('by_item', (q) => q.eq('itemId', itemId))
      .unique();
    if (!row) return null;
    try {
      await allowed(ctx, row.kind, row.organizerId);
    } catch {
      return null;
    }
    return { binId: row._id, purgeAt: row.purgeAt };
  },
});

/** Daily: what is due goes, one item per mutation. */
export const purgeDue = internalMutation({
  args: {},
  handler: async (ctx) => {
    const due = await ctx.db
      .query('bin')
      .withIndex('by_purge', (q) => q.lte('purgeAt', Date.now()))
      .take(200);
    for (const r of due) await ctx.scheduler.runAfter(0, internal.bin.purgeOne, { binId: r._id });
  },
});

export const purgeOne = internalMutation({
  args: { binId: v.id('bin') },
  handler: async (ctx, { binId }) => {
    const row = await ctx.db.get(binId);
    if (row) await purgeRow(ctx, row);
  },
});
