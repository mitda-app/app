// Lists: saved events and places (docs/tech/SOCIAL.md). The first save creates "Gemerkt"; every list has an
// unguessable link (/l/<shareToken>) that anyone can open without an account, like a vote link.
import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { eventRow, placeRow } from './feed';
import { requireUser } from './lib/access';
import { activeDeal, dealValidAt } from './lib/deals';
import { imageFor } from './lib/images';
import { newShareToken } from './lib/plan';
import { checkListTitle, DEFAULT_LIST, firstName, hasItem, LISTS_MAX, toggleItem } from './lib/social';

const kind = v.union(v.literal('event'), v.literal('place'));
const HOUR = 3_600_000;
const PREVIEW = 6; // newest saves per list on the Pläne tab's rail

/** Oldest first: the first one is "Gemerkt", the default for the bookmark button. */
function listsOf(ctx: QueryCtx, ownerId: Id<'users'>) {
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
async function checkItem(ctx: QueryCtx, item: { kind: 'event' | 'place'; id: string }) {
  const id = ctx.db.normalizeId(item.kind === 'event' ? 'events' : 'places', item.id);
  const doc = id && (await ctx.db.get(id));
  if (!doc || doc.status !== 'published') throw new ConvexError('unknown item');
  return { kind: item.kind, id: doc._id as string };
}

/** One saved thing as a small poster: published only. Events that are over are the client's to drop (no clock here). */
async function previewItem(ctx: QueryCtx, item: { kind: 'event' | 'place'; id: string }) {
  if (item.kind === 'place') {
    const id = ctx.db.normalizeId('places', item.id);
    const place = id && (await ctx.db.get(id));
    if (!place || place.status !== 'published') return null;
    return { kind: 'place' as const, _id: place._id as string, title: place.name, startsAt: null, placeName: null, categories: place.categories, ...(await imageFor(ctx, place)) };
  }
  const id = ctx.db.normalizeId('events', item.id);
  const event = id && (await ctx.db.get(id));
  if (!event || event.status !== 'published') return null;
  const found = event.placeId ? await ctx.db.get(event.placeId) : null;
  const place = found?.status === 'published' ? found : null;
  return {
    kind: 'event' as const,
    _id: event._id as string,
    title: event.title,
    startsAt: event.startsAt as number | null,
    placeName: place?.name ?? null,
    categories: event.categories,
    ...(await imageFor(ctx, event, place)),
  };
}

/** My lists (the /saved page), each with its newest saves as `preview` for the "Gemerkt" rail of the Pläne tab. Empty for guests. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return Promise.all(
      (await listsOf(ctx, userId)).map(async (l) => ({
        _id: l._id,
        title: l.title,
        token: l.shareToken,
        count: l.items.length,
        preview: (await Promise.all(l.items.slice(0, PREVIEW).map((item) => previewItem(ctx, item)))).filter((x) => x !== null),
      })),
    );
  },
});

/** For the bookmark button and the save sheet: my lists and whether each holds this item. Empty for guests. */
export const forItem = query({
  args: { kind, id: v.string() },
  handler: async (ctx, item) => {
    const userId = await getAuthUserId(ctx);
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
    const items = toggleItem(list.items, item);
    await ctx.db.patch(list._id, { items });
    return items.length > list.items.length;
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
 * Events that are over (6 h after start) and anything unpublished are left out.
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
    const rows = await Promise.all(
      list.items.map(async (item) => {
        if (item.kind === 'place') {
          const id = ctx.db.normalizeId('places', item.id);
          const place = id && (await ctx.db.get(id));
          if (!place || place.status !== 'published') return null;
          return { kind: 'place' as const, place: await placeRow(ctx, place, await activeDeal(ctx, place._id)) };
        }
        const id = ctx.db.normalizeId('events', item.id);
        const event = id && (await ctx.db.get(id));
        if (!event || event.status !== 'published' || event.startsAt < now - 6 * HOUR) return null;
        const found = event.placeId ? await ctx.db.get(event.placeId) : null;
        const place = found?.status === 'published' ? found : null;
        const city = await ctx.db.get(event.cityId);
        const deal = place ? await activeDeal(ctx, place._id) : null;
        const valid = deal && city && dealValidAt(deal, event.startsAt, city.timezone) ? deal : null;
        return { kind: 'event' as const, event: await eventRow(ctx, event, place, valid) };
      }),
    );
    return {
      _id: list._id,
      title: list.title,
      owner: firstName(owner?.name),
      mine: list.ownerId === (await getAuthUserId(ctx)),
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
