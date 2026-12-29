// Bin kinds for what admins make (convex/lib/bin.ts, docs/tech/BIN.md): announcements, brand campaigns, drops, Listen
// and their authors, Presse & Posts links, finder sources, the model's rules, saved replies. Admins only, but a link:
// its event's or Place's team adds and removes it, so it bins and restores it too.
import { ConvexError } from 'convex/values';

import { internal } from '../../_generated/api';
import type { Id } from '../../_generated/dataModel';
import type { MutationCtx } from '../../_generated/server';
import type { BinKind } from '../bin.ts';

const none = () => undefined;

const announcement: BinKind<'announcements'> = {
  table: 'announcements',
  team: false,
  title: (a) => a.title,
  organizerId: none,
  out: () => ({ status: 'draft' }),
  // Its push waited for the start and found a draft: back as published, it still goes out once (announcements.send stops a second).
  restored: async (ctx, a) => {
    if (a.status === 'published' && a.push && !a.pushedAt) await ctx.scheduler.runAt(Math.max(a.startsAt, Date.now()), internal.announcements.send, { id: a._id, cursor: null });
  },
  purge: async (ctx, a) => {
    await ctx.db.delete(a._id);
  },
};

// Its deals are the venues' (and its numbers the brand's): only a campaign nobody joined can go, as before the bin.
// A draft can't be joined, so none joins while it waits.
const campaign: BinKind<'campaigns'> = {
  table: 'campaigns',
  team: false,
  title: (c) => `${c.brand}: ${c.title}`,
  organizerId: none,
  out: () => ({ status: 'draft' }),
  check: async (ctx, c) => {
    if (await ctx.db.query('deals').withIndex('by_campaign', (q) => q.eq('campaignId', c._id)).first()) throw new ConvexError('campaign joined');
  },
  purge: async (ctx, c) => {
    if (c.logoId) await ctx.storage.delete(c.logoId);
    await ctx.db.delete(c._id);
  },
};

const drop: BinKind<'drops'> = {
  table: 'drops',
  team: false,
  title: (d) => d.title,
  organizerId: none,
  out: () => ({ status: 'draft' }),
  // Published is final: its push went out (drop.ts `editableDrop`).
  check: async (_ctx, d) => {
    if (d.status === 'published') throw new ConvexError('bad status');
  },
  purge: async (ctx, d) => {
    await ctx.db.delete(d._id);
  },
};

const guide: BinKind<'guides'> = {
  table: 'guides',
  team: false,
  title: (g) => g.title,
  organizerId: none,
  out: () => ({ status: 'draft' }),
  // The suggestion it began as stays (its theme is not proposed again), without the list.
  purge: async (ctx, g) => {
    for (const idea of await ctx.db.query('guideIdeas').withIndex('by_guide', (q) => q.eq('guideId', g._id)).take(10)) await ctx.db.patch(idea._id, { guideId: undefined });
    await ctx.db.delete(g._id);
  },
};

// No status: every reader skips `binnedAt` (guides.ts). Only one without lists, binned ones too: a list restored needs its author.
const author: BinKind<'authors'> = {
  table: 'authors',
  team: false,
  title: (a) => a.name,
  organizerId: none,
  out: () => ({}),
  check: async (ctx, a) => {
    if (a.house || (await ctx.db.query('guides').withIndex('by_author', (q) => q.eq('authorId', a._id)).first())) throw new ConvexError('in use');
  },
  purge: async (ctx, a) => {
    if (a.imageId) await ctx.storage.delete(a.imageId);
    await ctx.db.delete(a._id);
  },
};

// No status: every reader skips `binnedAt` (links.ts). A city link (no event, no Place) has no team: admins only.
const link: BinKind<'links'> = {
  table: 'links',
  team: true,
  title: (l) => l.customTitle ?? l.title ?? l.source,
  organizerId: async (ctx, l) => (l.eventId ? (await ctx.db.get(l.eventId))?.organizerId : l.placeId ? (await ctx.db.get(l.placeId))?.organizerId : undefined),
  out: () => ({}),
  purge: async (ctx, l) => {
    if (l.imageCopyId) await ctx.storage.delete(l.imageCopyId);
    await ctx.db.delete(l._id);
  },
};

// Off = not read any more (finder reads active ones). Its events and places stay, as before the bin.
const source: BinKind<'sources'> = {
  table: 'sources',
  team: false,
  title: (s) => s.name,
  organizerId: none,
  out: () => ({ active: false }),
  purge: (ctx, s) => purgeSource(ctx, s._id),
};

// `deleted` is what every reader of rules already skips. Gone for good, the row stays so marked, as before the bin: it
// is what keeps the weekly run from learning the rule again.
const aiRule: BinKind<'aiRules'> = {
  table: 'aiRules',
  team: false,
  title: (r) => r.text,
  organizerId: none,
  out: () => ({ deleted: true }),
  purge: async (ctx, r) => {
    if (r.binnedAt) await ctx.db.patch(r._id, { binnedAt: undefined, deleted: true });
  },
};

const savedReply: BinKind<'savedReplies'> = {
  table: 'savedReplies',
  team: false,
  title: (r) => r.title,
  organizerId: none,
  out: () => ({}),
  purge: async (ctx, r) => {
    await ctx.db.delete(r._id);
  },
};

export const CONTENT_KINDS = { announcement, campaign, drop, guide, author, link, source, aiRule, savedReply };

/** Rows one purge step of a source deletes or patches. */
export const SOURCE_BATCH = 1000;

/**
 * A source gone for good: what it remembers (finds, with the photo copies of the places that never became ours), its
 * cinema showings, its rules, then the row. Its lessons stay without it (gone after a year, convex/retention.ts). A
 * long memory takes several steps: the next one is scheduled (finds.purgeSourceRest) and the row goes with the last.
 */
export async function purgeSource(ctx: MutationCtx, sourceId: Id<'sources'>) {
  let left = SOURCE_BATCH;
  for (const f of await ctx.db.query('finds').withIndex('by_source_key', (q) => q.eq('sourceId', sourceId)).take(left)) {
    if (!f.placeId) for (const x of new Set([f.spot?.image?.storageId, ...(f.spot?.photos ?? []).map((p) => p.storageId)])) if (x) await ctx.storage.delete(x);
    if (f.site?.image) await ctx.storage.delete(f.site.image.storageId); // there only until the find is answered
    await ctx.db.delete(f._id);
    left--;
  }
  for (const s of left > 0 ? await ctx.db.query('showings').withIndex('by_source_start', (q) => q.eq('sourceId', sourceId)).take(left) : []) {
    await ctx.db.delete(s._id);
    left--;
  }
  for (const c of left > 0 ? await ctx.db.query('aiCorrections').withIndex('by_source', (q) => q.eq('sourceId', sourceId)).take(left) : []) {
    await ctx.db.patch(c._id, { sourceId: undefined });
    left--;
  }
  for (const r of left > 0 ? await ctx.db.query('aiRules').withIndex('by_source', (q) => q.eq('sourceId', sourceId)).take(left) : []) {
    await ctx.db.delete(r._id);
    left--;
  }
  if (left > 0) await ctx.db.delete(sourceId);
  else await ctx.scheduler.runAfter(0, internal.finds.purgeSourceRest, { sourceId });
}
