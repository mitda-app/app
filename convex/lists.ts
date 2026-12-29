// Lists: saved events and places (docs/tech/SOCIAL.md). The first save creates "Gemerkt"; every list has an
// unguessable link (/l/<shareToken>) that anyone can open without an account, like a vote link.
import { ConvexError, v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { eventCard, placeRow } from './feed';
import { authUserId, requireUser } from './lib/access';
import { cached } from './lib/cache';
import { activeDeal } from './lib/deals';
import { imageFor } from './lib/images';
import { itemDoc, publishedItem, type ItemRef } from './lib/items';
import { isOverEvent, newShareToken, overAt } from './lib/plan';
import { checkListTitle, currentItems, DEFAULT_LIST, firstName, hasItem, LISTS_MAX, toggleItem } from './lib/social';
import { CITY_TZ } from './lib/time';

const kind = v.union(v.literal('event'), v.literal('place'));
const PREVIEW = 6; // newest saves looked at per list
const PREVIEW_AHEAD = 2; // `mine` stops at this many that are still to come: its readers show one, the second is there once that has begun

/** Oldest first: the first one is "Gemerkt", the default for the bookmark button. */
export function listsOf(ctx: QueryCtx, ownerId: Id<'users'>) {
  return ctx.db
    .query('lists')
    .withIndex('by_owner', (q) => q.eq('ownerId', ownerId))
    .take(LISTS_MAX);
}

async function ownList(ctx: QueryCtx, userId: Id<'users'>, listId: Id<'lists'>) {
  const list = await ctx.db.get(listId);
  if (!list || list.ownerId !== userId) throw new ConvexError('unknown list');
  return list;
}

/** The published event or place behind an item; throws for anything else, so lists never hold junk ids. */
async function checkItem(ctx: QueryCtx, item: ItemRef) {
  const r = await itemDoc(ctx, item);
  const doc = r && (r.kind === 'event' ? r.event : r.place);
  if (!doc || doc.status !== 'published') throw new ConvexError('unknown item');
  return { kind: item.kind, id: doc._id as string };
}

/**
 * The list without what its page no longer shows: events that are over (by their end: an exhibition still running
 * stays, `overAt`), and things that are gone. (Something taken down for now stays: it may come back.) Without this "Gemerkt" filled up with last month's events and refused a
 * new save as "full" while looking empty.
 */
async function current(ctx: QueryCtx, items: ItemRef[], now: number) {
  const docs = await Promise.all(items.map((item) => itemDoc(ctx, item)));
  return currentItems(
    items,
    docs.map((d) => (!d ? undefined : d.kind === 'event' ? overAt(d.event) : null)),
    now,
  );
}

/** One saved thing as a small poster: published only. Events that are over are the client's to drop (no clock here). */
async function previewItem(ctx: QueryCtx, item: ItemRef) {
  const r = await publishedItem(ctx, item);
  if (!r) return null;
  if (r.kind === 'place') {
    const { place } = r;
    return { kind: 'place' as const, _id: place._id as string, title: place.name, startsAt: null, endsAt: null, placeName: null, categories: place.categories, ...(await imageFor(ctx, place)) };
  }
  const { event, place } = r;
  return {
    kind: 'event' as const,
    _id: event._id as string,
    title: event.title,
    startsAt: event.startsAt as number | null,
    endsAt: (event.endsAt ?? null) as number | null, // with `startsAt`, for the client's "is it over" (`isOverEvent`)
    placeName: place?.name ?? null,
    categories: event.categories,
    ...(await imageFor(ctx, event, place)),
  };
}

/**
 * My lists (the /saved page). `preview`: a list's newest saves, for the one saved thing Pläne and the widget name (the
 * first across the lists that is not over). So only the first lists have one, until enough is still to come. Empty for guests.
 */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await authUserId(ctx);
    if (!userId) return [];
    const now = Date.now();
    const out = [];
    let ahead = 0;
    for (const l of await listsOf(ctx, userId)) {
      const items = ahead < PREVIEW_AHEAD ? l.items.slice(0, PREVIEW) : [];
      const preview = (await Promise.all(items.map((item) => previewItem(ctx, item)))).filter((x) => x !== null);
      ahead += preview.filter((x) => x.startsAt === null || x.startsAt > now).length;
      out.push({ _id: l._id, title: l.title, token: l.shareToken, count: l.items.length, preview });
    }
    return out;
  },
});

/** For the bookmark button and the save sheet: my lists and whether each holds this item. Empty for guests. */
export const forItem = query({
  args: { kind, id: v.string() },
  handler: async (ctx, item) => {
    const userId = await authUserId(ctx);
    if (!userId) return [];
    return (await listsOf(ctx, userId)).map((l) => ({ _id: l._id, title: l.title, has: hasItem(l.items, item) }));
  },
});

/** Saves the item or takes it out. Without `listId`: the default list, created on the first save. Returns "is saved now". */
export const toggle = mutation({
  args: { kind, id: v.string(), listId: v.optional(v.id('lists')) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const item = await checkItem(ctx, args);
    const list = args.listId ? await ownList(ctx, user._id, args.listId) : (await listsOf(ctx, user._id))[0];
    if (!list) {
      await ctx.db.insert('lists', { ownerId: user._id, title: DEFAULT_LIST, shareToken: newShareToken(), items: [item] });
      return true;
    }
    // A new save first clears out what is over, so the cap counts what the list shows.
    const items = toggleItem(hasItem(list.items, item) ? list.items : await current(ctx, list.items, Date.now()), item);
    await ctx.db.patch(list._id, { items });
    return hasItem(items, item);
  },
});

/** A new named list, optionally with its first item. Returns its share token. */
export const create = mutation({
  args: { title: v.string(), kind: v.optional(kind), id: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const title = checkListTitle(args.title);
    if ((await listsOf(ctx, user._id)).length >= LISTS_MAX) throw new ConvexError('too many');
    const items = args.kind && args.id ? [await checkItem(ctx, { kind: args.kind, id: args.id })] : [];
    const shareToken = newShareToken();
    await ctx.db.insert('lists', { ownerId: user._id, title, shareToken, items });
    return shareToken;
  },
});

export const rename = mutation({
  args: { listId: v.id('lists'), title: v.string() },
  handler: async (ctx, { listId, title }) => {
    const user = await requireUser(ctx);
    await ctx.db.patch((await ownList(ctx, user._id, listId))._id, { title: checkListTitle(title) });
  },
});

export const remove = mutation({
  args: { listId: v.id('lists') },
  handler: async (ctx, { listId }) => {
    const user = await requireUser(ctx);
    await ctx.db.delete((await ownList(ctx, user._id, listId))._id);
  },
});

/**
 * The list page (/l/<token>), public like a vote link. Rows are feed rows, so the feed's cards render them.
 * Events that are over (`isOverEvent`: by their end, so a long run stays while it is on) and anything unpublished are left out.
 */
export const get = query({
  args: { token: v.string(), now: v.number() },
  handler: async (ctx, { token, now }) => {
    const list = await ctx.db
      .query('lists')
      .withIndex('by_token', (q) => q.eq('shareToken', token))
      .unique();
    if (!list) return null;
    const owner = await ctx.db.get(list.ownerId);
    const get = cached(ctx);
    const rows = await Promise.all(
      list.items.map(async (item) => {
        const r = await publishedItem(ctx, item);
        if (r?.kind === 'place') return { kind: 'place' as const, place: await placeRow(ctx, r.place, await activeDeal(ctx, r.place._id)) };
        if (!r || isOverEvent(r.event, now)) return null;
        const tz = (await get(r.event.cityId))?.timezone ?? CITY_TZ; // a list may mix cities: each read once
        return { kind: 'event' as const, event: await eventCard(ctx, r.event, r.place, tz) };
      }),
    );
    return {
      _id: list._id,
      title: list.title,
      owner: firstName(owner?.name),
      mine: list.ownerId === (await authUserId(ctx)),
      // Events first, soonest on top; then the places in saved order.
      events: rows.flatMap((r) => (r?.kind === 'event' ? [r.event] : [])).sort((a, b) => a.startsAt - b.startsAt),
      places: rows.flatMap((r) => (r?.kind === 'place' ? [r.place] : [])),
    };
  },
});

/** Account deletion. */
export async function removeUserLists(ctx: MutationCtx, userId: Id<'users'>) {
  await Promise.all((await listsOf(ctx, userId)).map((l) => ctx.db.delete(l._id)));
}
