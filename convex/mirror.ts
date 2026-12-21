import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, type ActionCtx, type MutationCtx } from './_generated/server';
import { fetchChecked } from './lib/fetchChecked';
import { imageType, MAX_IMAGE_BYTES } from './lib/images';

// Pasted image links and stock photos are copied into our own storage once, so no client ever loads a picture from a
// third-party host (it would see the user's IP; docs/tech/DATA_MODEL.md#images). Until the copy exists clients get no
// picture (brand fallback); a failed copy stays that way.
const table = v.union(v.literal('places'), v.literal('events'), v.literal('links'));
type Table = 'places' | 'events' | 'links';
type Item = { table: Table; id: string };
type Todo = Item & { link: string | null; stock: string | null };
const PAGE = 100;

const todoOf = (d: Doc<'places'> | Doc<'events'> | Doc<'links'>) => ({
  link: d.imageUrl && !d.imageCopyId ? d.imageUrl : null,
  stock: 'stockImage' in d && d.stockImage && !d.stockImage.storageId ? d.stockImage.url : null,
});

/** Call after writing an entry's imageUrl or stockImage: copies what is not copied yet, in the background. */
export async function mirrorImages(ctx: MutationCtx, items: { table: Table; id: Id<'places'> | Id<'events'> | Id<'links'> }[]) {
  if (items.length) await ctx.scheduler.runAfter(0, internal.mirror.run, { items });
}

export const todo = internalQuery({
  args: { items: v.array(v.object({ table, id: v.string() })) },
  handler: async (ctx, { items }) => {
    const out: Todo[] = [];
    for (const { table: t, id } of items) {
      const docId = ctx.db.normalizeId(t, id);
      const doc = docId && (await ctx.db.get(docId));
      const todo = doc && todoOf(doc);
      if (todo && (todo.link || todo.stock)) out.push({ table: t, id, ...todo });
    }
    return out;
  },
});

/** Saves a copy if the entry still points at the copied URL (it may have changed while we fetched). */
export const save = internalMutation({
  args: { table, id: v.string(), kind: v.union(v.literal('link'), v.literal('stock')), url: v.string(), storageId: v.id('_storage') },
  handler: async (ctx, { table: t, id, kind, url, storageId }) => {
    const docId = ctx.db.normalizeId(t, id);
    const doc = docId && (await ctx.db.get(docId));
    if (!docId || !doc) return false;
    if (kind === 'link' && doc.imageUrl === url && !doc.imageCopyId) await ctx.db.patch(docId, { imageCopyId: storageId });
    else if (kind === 'stock' && 'stockImage' in doc && doc.stockImage?.url === url && !doc.stockImage.storageId)
      await ctx.db.patch(docId, { stockImage: { ...doc.stockImage, storageId } });
    else return false;
    return true;
  },
});

/** Reads at most `max` bytes; null when the body is longer, unless `cut` (then the first `max` bytes). */
export async function readCapped(res: Response, max: number, cut = false) {
  if ((!cut && Number(res.headers.get('content-length') ?? 0) > max) || !res.body) return null;
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return parts;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return cut ? parts : null;
    }
    parts.push(value);
  }
}

/** Fetches one picture server-side; null if the host, a redirect, the type or the size is not allowed. */
async function fetchImage(url: string): Promise<Blob | null> {
  const got = await fetchChecked(url, { 'User-Agent': 'image-mirror/1.0', Accept: 'image/*' });
  if (!got) return null;
  const type = imageType(got.res.headers.get('content-type'));
  if (!got.res.ok || !type) return null;
  const parts = await readCapped(got.res, MAX_IMAGE_BYTES).catch(() => null);
  return parts?.length ? new Blob(parts as BlobPart[], { type }) : null;
}

/** Fetches one picture server-side and stores it; null if the host, a redirect, the type or the size is not allowed. */
export async function copy(ctx: ActionCtx, url: string): Promise<Id<'_storage'> | null> {
  const blob = await fetchImage(url);
  return blob ? await ctx.storage.store(blob) : null;
}

async function mirror(ctx: ActionCtx, items: Item[]) {
  const todo = await ctx.runQuery(internal.mirror.todo, { items });
  // The same stock photo is often picked for many entries: fetched once, but stored once per entry, because whoever
  // replaces an entry's picture deletes its file (one owner per file).
  const fetched = new Map<string, Blob | null>();
  for (const t of todo) {
    for (const [kind, url] of [
      ['link', t.link],
      ['stock', t.stock],
    ] as const) {
      if (!url) continue;
      if (!fetched.has(url)) fetched.set(url, await fetchImage(url).catch(() => null));
      const blob = fetched.get(url);
      if (!blob) {
        console.warn(`image copy failed: ${t.table}/${t.id} ${kind}`);
        continue;
      }
      const storageId = await ctx.storage.store(blob);
      // A copy the entry did not take (it changed meanwhile) is not kept.
      if (!(await ctx.runMutation(internal.mirror.save, { table: t.table, id: t.id, kind, url, storageId }))) await ctx.storage.delete(storageId);
    }
  }
}

/** Scheduled by mirrorImages. */
export const run = internalAction({
  args: { items: v.array(v.object({ table, id: v.string() })) },
  handler: (ctx, { items }) => mirror(ctx, items),
});

export const page = internalQuery({
  args: { table, cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, { table: t, cursor }) => {
    const res = await ctx.db.query(t).paginate({ numItems: PAGE, cursor });
    const items = res.page.filter((d) => {
      const todo = todoOf(d);
      return todo.link || todo.stock;
    });
    return { items: items.map((d) => ({ table: t, id: d._id as string })), cursor: res.continueCursor, done: res.isDone };
  },
});

/**
 * One-off migration: copies the pictures of every existing place, then every event, one page per run (each run schedules
 * the next). Safe to rerun; already copied entries are skipped. `npx convex run mirror:backfill`.
 */
export const backfill = internalAction({
  args: { table: v.optional(table), cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, { table: t = 'places', cursor = null }) => {
    const res = await ctx.runQuery(internal.mirror.page, { table: t, cursor });
    await mirror(ctx, res.items);
    if (!res.done) await ctx.scheduler.runAfter(0, internal.mirror.backfill, { table: t, cursor: res.cursor });
    else if (t === 'places') await ctx.scheduler.runAfter(0, internal.mirror.backfill, { table: 'events', cursor: null });
  },
});
