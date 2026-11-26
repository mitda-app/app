import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, type MutationCtx, type QueryCtx } from './_generated/server';
import { mirrorImages } from './mirror';
import { fromCommons, pickStock, searchUrl, termFor } from './lib/stock';

// Free Wikimedia Commons photos for entries without a picture (docs/tech/DATA_MODEL.md#images). Searched once, when the
// entry is created; nothing is generated, and a venue's own picture always wins.
const BATCH = 200;
const table = v.union(v.literal('places'), v.literal('events'));
const stockValidator = v.object({
  url: v.string(),
  title: v.string(),
  creator: v.string(),
  license: v.string(),
  licenseUrl: v.string(),
  pageUrl: v.string(),
});

type Bare = { imageId?: unknown; imageUrl?: string; imageHidden?: boolean; stockImage?: unknown };
const bare = (d: Bare) => !d.imageId && !d.imageUrl && !d.imageHidden && !d.stockImage;
type Todo = { table: 'places' | 'events'; id: string; seed: string; term: string };

/** Call right after inserting a place or event: finds it a photo in the background if it has none. */
export async function findStockPhoto(ctx: MutationCtx, items: { table: 'places' | 'events'; id: Id<'places'> | Id<'events'> }[]) {
  if (items.length) await ctx.scheduler.runAfter(0, internal.stock.fill, { items });
}

async function todoFor(ctx: QueryCtx, t: 'places' | 'events', id: string): Promise<Todo | null> {
  if (t === 'places') {
    const placeId = ctx.db.normalizeId('places', id);
    const p = placeId && (await ctx.db.get(placeId));
    return p && bare(p) ? { table: t, id, seed: p._id, term: termFor(p.categories, 'place') } : null;
  }
  const eventId = ctx.db.normalizeId('events', id);
  const e = eventId && (await ctx.db.get(eventId));
  if (!e || !bare(e)) return null;
  const place = e.placeId ? await ctx.db.get(e.placeId) : null;
  if (place && !place.imageHidden && (place.imageId || place.imageUrl)) return null; // the venue's real photo shows
  // Every date of a series gets the same photo.
  return { table: t, id, seed: e.seriesId ?? e._id, term: termFor(e.categories, 'event') };
}

/** The given entries that still need a photo; without `items`, every bare place and upcoming event (backfill). */
export const todo = internalQuery({
  args: { items: v.optional(v.array(v.object({ table, id: v.string() }))), now: v.number() },
  handler: async (ctx, { items, now }) => {
    if (!items) {
      items = [];
      for (const city of await ctx.db.query('cities').collect()) {
        for (const p of await ctx.db.query('places').withIndex('by_city', (q) => q.eq('cityId', city._id)).collect()) {
          items.push({ table: 'places', id: p._id });
        }
        const events = await ctx.db
          .query('events')
          .withIndex('by_city_status_start', (q) => q.eq('cityId', city._id).eq('status', 'published').gte('startsAt', now))
          .take(BATCH * 5);
        for (const e of events) items.push({ table: 'events', id: e._id });
      }
    }
    const out: Todo[] = [];
    for (const i of items) {
      const t = await todoFor(ctx, i.table, i.id);
      if (t) out.push(t);
      if (out.length >= BATCH) break;
    }
    return out;
  },
});

export const save = internalMutation({
  args: { items: v.array(v.object({ table, id: v.string(), stock: stockValidator })) },
  handler: async (ctx, { items }) => {
    const saved = [];
    for (const { table: t, id, stock } of items) {
      const docId = ctx.db.normalizeId(t, id);
      const doc = docId && (await ctx.db.get(docId));
      // Re-check: the venue may have added a picture while the search ran.
      if (docId && doc && bare(doc)) {
        await ctx.db.patch(docId, { stockImage: stock });
        saved.push({ table: t, id: docId });
      }
    }
    await mirrorImages(ctx, saved); // clients get our copy, never Wikimedia's link
  },
});

/**
 * One Commons search per distinct term, then one photo per entry. Scheduled by findStockPhoto; run it without
 * arguments once to backfill existing entries: `npx convex run stock:fill`.
 */
export const fill = internalAction({
  args: { items: v.optional(v.array(v.object({ table, id: v.string() }))) },
  handler: async (ctx, { items }) => {
    const todo = await ctx.runQuery(internal.stock.todo, { items, now: Date.now() });
    const found = [];
    for (const [n, term] of [...new Set(todo.map((t) => t.term))].entries()) {
      if (n) await new Promise((r) => setTimeout(r, 1500)); // Commons answers bursts with 429
      // Wikimedia asks API clients for their own User-Agent instead of the runtime default.
      const res = await fetch(searchUrl(term), { headers: { 'User-Agent': 'stock-photo-fill/1.0' }, signal: AbortSignal.timeout(10_000) }).catch(
        () => null,
      );
      if (!res?.ok) {
        // Not retried: the entry keeps the brand fallback (or gets one from the next backfill).
        console.warn(`Commons search "${term}" failed: ${res?.status ?? 'network'}`);
        continue;
      }
      const photos = fromCommons(await res.json());
      for (const t of todo) {
        if (t.term !== term) continue;
        const stock = pickStock(photos, t.seed);
        if (stock) found.push({ table: t.table, id: t.id, stock });
      }
    }
    if (found.length) await ctx.runMutation(internal.stock.save, { items: found });
  },
});
