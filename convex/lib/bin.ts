// The bin (docs/tech/BIN.md, convex/bin.ts): deleting takes a thing off every surface at once and keeps it 30 days, so
// "Wiederherstellen" brings it back under the same id (links, plans and follows keep working); then the daily job
// deletes it for good with everything that hangs off it. One kind per table; each kind says how it goes off, what goes
// with it and how it is purged (convex/lib/binKinds/).
import { ConvexError } from 'convex/values';

import type { Doc, Id, TableNames } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { audit } from './access.ts';
import { CONTENT_KINDS } from './binKinds/content.ts';
import { EVENT_KINDS } from './binKinds/events.ts';
import { PLACE_KINDS } from './binKinds/places.ts';
import { DAY } from './time.ts';

export const BIN_DAYS = 30;

/** A row of a binnable table: every one has `binnedAt` (convex/schema.ts). */
export type Binnable = { _id: string; binnedAt?: number } & Record<string, unknown>;

export type BinKind<T extends TableNames = TableNames> = {
  table: T;
  /** Who may bin and restore it: admins only, or also its organizer's team (role manager). */
  team: boolean;
  title: (doc: Doc<T>) => string;
  /** Whose team sees it in its own bin and may restore it (a deal: its place's organizer). */
  organizerId: (ctx: QueryCtx, doc: Doc<T>) => Id<'organizers'> | undefined | Promise<Id<'organizers'> | undefined>;
  /** The patch that takes it off every surface (a status guests never see), besides `binnedAt`. Its keys are saved for the restore. */
  out: (doc: Doc<T>) => Partial<Doc<T>>;
  /** Throws a ConvexError when it must not go (rounds given on a brand's deal…). */
  check?: (ctx: MutationCtx, doc: Doc<T>) => Promise<void>;
  /** What goes into the bin with it and comes back with it: a Place's events, series and deals. */
  children?: (ctx: MutationCtx, doc: Doc<T>) => Promise<{ kind: BinKindName; doc: Binnable }[]>;
  /** Runs after it went off (also as a child), with the row as it was: people who planned it hear about it. */
  binned?: (ctx: MutationCtx, before: Doc<T>) => Promise<void>;
  /** Runs after it is back (re-announce, re-index). */
  restored?: (ctx: MutationCtx, doc: Doc<T>) => Promise<void>;
  /** Deletes it for good with everything that points at it: no row may keep its id. Runs in one mutation per item. */
  purge: (ctx: MutationCtx, doc: Doc<T>) => Promise<void>;
};

export const KINDS = { ...PLACE_KINDS, ...EVENT_KINDS, ...CONTENT_KINDS } as const;
export type BinKindName = keyof typeof KINDS;
export const isKind = (k: string): k is BinKindName => k in KINDS;

// The kinds are typed per table; the engine handles them all alike.
const kindOf = (k: string) => {
  if (!isKind(k)) throw new ConvexError('bad kind');
  return KINDS[k] as unknown as BinKind<TableNames>;
};

/** The row behind a kind and an id from a client, or null. */
export async function itemOf(ctx: QueryCtx, kind: string, id: string) {
  const k = kindOf(kind);
  const nid = ctx.db.normalizeId(k.table, id);
  return nid ? ((await ctx.db.get(nid)) as unknown as Binnable | null) : null;
}

// Convex keeps no undefined inside a stored object: null stands for "was unset".
const saved = (doc: Binnable, patch: Record<string, unknown>) => Object.fromEntries(Object.keys(patch).map((f) => [f, doc[f] === undefined ? null : doc[f]]));
const unsaved = (save: Record<string, unknown>) => Object.fromEntries(Object.entries(save ?? {}).map(([f, x]) => [f, x === null ? undefined : x]));

async function takeOff(ctx: MutationCtx, kind: BinKindName, doc: Binnable, now: number) {
  const patch = kindOf(kind).out(doc as never) as Record<string, unknown>;
  await ctx.db.patch(doc._id as Id<TableNames>, { ...patch, binnedAt: now } as never);
  await kindOf(kind).binned?.(ctx, doc as never);
  return saved(doc, patch);
}

/** Into the bin, with its children. Permission is the caller's: convex/bin.ts `put`. */
export async function binItem(ctx: MutationCtx, who: { user: Doc<'users'>; asAdmin: boolean }, kind: BinKindName, doc: Binnable) {
  if (doc.binnedAt) throw new ConvexError('binned');
  const k = kindOf(kind);
  await k.check?.(ctx, doc as never);
  const now = Date.now();
  const children = [];
  for (const c of (await k.children?.(ctx, doc as never)) ?? []) {
    if (!c.doc.binnedAt) children.push({ kind: c.kind, itemId: c.doc._id, save: await takeOff(ctx, c.kind, c.doc, now) });
  }
  const save = await takeOff(ctx, kind, doc, now);
  const organizerId = await k.organizerId(ctx, doc as never);
  const purgeAt = now + BIN_DAYS * DAY;
  const binId = await ctx.db.insert('bin', { kind, itemId: doc._id, title: k.title(doc as never), organizerId, by: who.user._id, purgeAt, save, children });
  await audit(ctx, who, `${kind}.bin`, { organizerId, target: doc._id, detail: k.title(doc as never) });
  return { binId, purgeAt };
}

async function putBack(ctx: MutationCtx, kind: string, itemId: string, save: Record<string, unknown>) {
  const doc = await itemOf(ctx, kind, itemId);
  if (!doc) return; // purged meanwhile by another way: nothing to bring back
  await ctx.db.patch(doc._id as Id<TableNames>, { ...unsaved(save), binnedAt: undefined } as never);
  await kindOf(kind).restored?.(ctx, (await ctx.db.get(doc._id as Id<TableNames>)) as never);
}

/** Out of the bin: every field as it was, children too, and the row is gone. */
export async function restoreRow(ctx: MutationCtx, who: { user: Doc<'users'>; asAdmin: boolean }, row: Doc<'bin'>) {
  await putBack(ctx, row.kind, row.itemId, row.save);
  for (const c of row.children ?? []) await putBack(ctx, c.kind, c.itemId, c.save);
  await ctx.db.delete(row._id);
  await audit(ctx, who, `${row.kind}.restore`, { organizerId: row.organizerId, target: row.itemId, detail: row.title });
}

/** Gone for good: the thing, then the row. What went in with it goes with its purge (convex/purge.ts), not by a job each. */
export async function purgeRow(ctx: MutationCtx, row: Doc<'bin'>) {
  const doc = await itemOf(ctx, row.kind, row.itemId);
  if (doc) await kindOf(row.kind).purge(ctx, doc as never);
  await ctx.db.delete(row._id);
}

/** Does its organizer's team bin and restore it too (role manager), or only admins? */
export const teamKind = (kind: string) => kindOf(kind).team;
export const organizerOf = async (ctx: QueryCtx, kind: string, doc: Binnable) => kindOf(kind).organizerId(ctx, doc as never);
