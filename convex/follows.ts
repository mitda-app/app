// "Folgen": follow a place (bar, club, Studentenclub) to hear once about each new event and deal there (docs/tech/SOCIAL.md).
import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { requireUser } from './lib/access';
import { dealAgeMin } from './lib/age';
import { pushTo } from './lib/notify';
import { ageOf } from './lib/social';

const FOLLOW_MAX = 200;
const FAN_OUT = 2000; // shortcut: one read of up to 2000 followers per place; page through them past that

/** Place ids the user follows. */
export async function followedPlaces(ctx: QueryCtx, userId: Id<'users'>) {
  const rows = await ctx.db
    .query('follows')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(FOLLOW_MAX);
  return new Set(rows.map((r) => r.placeId));
}

function followRow(ctx: QueryCtx, userId: Id<'users'>, placeId: Id<'places'>) {
  return ctx.db
    .query('follows')
    .withIndex('by_user', (q) => q.eq('userId', userId).eq('placeId', placeId))
    .unique();
}

/** For the follow button on a place page. False for guests. */
export const state = query({
  args: { placeId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    const placeId = ctx.db.normalizeId('places', args.placeId);
    return !!userId && !!placeId && (await followRow(ctx, userId, placeId)) !== null;
  },
});

/** Follow or unfollow; returns the new state. */
export const toggle = mutation({
  args: { placeId: v.id('places') },
  handler: async (ctx, { placeId }) => {
    const user = await requireUser(ctx);
    const row = await followRow(ctx, user._id, placeId);
    if (row) {
      await ctx.db.delete(row._id);
      return false;
    }
    const place = await ctx.db.get(placeId);
    if (!place || place.status !== 'published') throw new ConvexError('unknown place');
    if ((await followedPlaces(ctx, user._id)).size >= FOLLOW_MAX) throw new ConvexError('too many');
    await ctx.db.insert('follows', { userId: user._id, placeId });
    return true;
  },
});

/** Account screen: the places I follow, by name. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const places = await Promise.all([...(await followedPlaces(ctx, userId))].map((id) => ctx.db.get(id)));
    return places
      .filter((p) => p !== null && p.status === 'published')
      .map((p) => ({ _id: p!._id, name: p!.name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  },
});

/**
 * Tells a place's followers about a new event or deal, once per item (`announcedAt`). Call it after every mutation that
 * may have put the item live; it does nothing for drafts, past events, dates of a series and items already announced.
 * Age rules (docs/tech/AGE.md rule 8): nobody known to be under 16, and an alcohol deal only to people known to be old enough.
 */
export async function announce(ctx: MutationCtx, table: 'events' | 'deals', id: Id<'events'> | Id<'deals'>) {
  const now = Date.now();
  const event = table === 'events' ? await ctx.db.get(id as Id<'events'>) : null;
  const deal = table === 'deals' ? await ctx.db.get(id as Id<'deals'>) : null;
  const item = event ?? deal;
  if (!item || item.announcedAt) return;
  if (event && (event.status !== 'published' || event.seriesId || event.startsAt < now)) return;
  if (deal && deal.status !== 'active') return;
  const placeId = event ? event.placeId : deal!.placeId;
  const place = placeId ? await ctx.db.get(placeId) : null;
  if (!place || place.status !== 'published') return;
  await ctx.db.patch(item._id, { announcedAt: now });

  const follows = await ctx.db
    .query('follows')
    .withIndex('by_place', (q) => q.eq('placeId', place._id))
    .take(FAN_OUT);
  const minAge = deal ? dealAgeMin(deal) : undefined;
  const users = await Promise.all(follows.map((f) => ctx.db.get(f.userId)));
  const userIds = users
    .filter((u) => u !== null)
    .filter((u) => {
      const age = ageOf(u, now);
      return !(age !== undefined && age < 16) && (minAge === undefined || (age !== undefined && age >= 18));
    })
    .map((u) => u._id);
  const body = event ? `Neu: ${event.title}` : `Neuer Deal: ${deal!.title}`;
  await pushTo(ctx, userIds, place.name, body, event ? `/e/${event._id}` : `/p/${place._id}`);
}

/** Account deletion. */
export async function removeUserFollows(ctx: MutationCtx, userId: Id<'users'>) {
  const rows = await ctx.db
    .query('follows')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(FOLLOW_MAX + 50);
  await Promise.all(rows.map((r) => ctx.db.delete(r._id)));
}
