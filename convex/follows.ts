// "Folgen": follow a place (bar, club, Studentenclub) or an organizer (a Fachschaft, a collective that plays in other
// people's venues) to hear once about each new event there, and each new deal of a place (docs/tech/SOCIAL.md).
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { crewOf } from './crew';
import { authUserId, optionalUser, requireUser } from './lib/access';
import { dealAgeMin } from './lib/age';
import { pushTo } from './lib/notify';
import { ageOf, firstName, isAdult, pushTooYoung } from './lib/social';

const FOLLOW_MAX = 200; // places and organizers together
const FAN_OUT = 2000; // shortcut: one read of up to 2000 followers per place or organizer; page through them past that

type Target = { placeId: Id<'places'> } | { organizerId: Id<'organizers'> };

const rowsOf = (ctx: QueryCtx, userId: Id<'users'>, max = FOLLOW_MAX) =>
  ctx.db
    .query('follows')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .take(max);

/** Ids of the places and organizers the user follows, in one set (ids of two tables never collide). */
export async function followedIds(ctx: QueryCtx, userId: Id<'users'>) {
  return new Set<string>((await rowsOf(ctx, userId)).map((r) => r.placeId ?? r.organizerId!));
}

function followRow(ctx: QueryCtx, userId: Id<'users'>, target: Target) {
  const follows = ctx.db.query('follows');
  return (
    'placeId' in target
      ? follows.withIndex('by_user', (q) => q.eq('userId', userId).eq('placeId', target.placeId))
      : follows.withIndex('by_user_organizer', (q) => q.eq('userId', userId).eq('organizerId', target.organizerId))
  ).unique();
}

/**
 * An organizer as guests may see it: the id and the name, never the contact fields. Null for an unknown or suspended
 * one and for the house organizer, which stands for what mitda entered itself.
 */
async function publicOrganizer(ctx: QueryCtx, id: Id<'organizers'> | undefined) {
  const organizer = id ? await ctx.db.get(id) : null;
  return organizer && organizer.status === 'active' && !organizer.isHouse ? { _id: organizer._id, name: organizer.name } : null;
}

/**
 * The organizer the event page offers to follow, or null. Not the business behind the event's own place: following
 * the place already covers that. `place` = the event's published place.
 */
export async function followableOrganizer(ctx: QueryCtx, event: Pick<Doc<'events'>, 'organizerId'>, place: Pick<Doc<'places'>, 'organizerId'> | null) {
  return place?.organizerId === event.organizerId ? null : publicOrganizer(ctx, event.organizerId);
}

/** For the follow button: one of `placeId` / `organizerId`. False for guests. */
export const state = query({
  args: { placeId: v.optional(v.string()), organizerId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await authUserId(ctx);
    const placeId = args.placeId ? ctx.db.normalizeId('places', args.placeId) : null;
    const organizerId = args.organizerId ? ctx.db.normalizeId('organizers', args.organizerId) : null;
    const target = placeId ? { placeId } : organizerId ? { organizerId } : null;
    return !!userId && !!target && (await followRow(ctx, userId, target)) !== null;
  },
});

/**
 * "Maya folgt" next to the follow button: first names of crew members who follow the place or the organizer (either,
 * for an event page offering both). Only members who left `crewVisible` on, like the friend signals. Empty for guests.
 */
export const crew = query({
  args: { placeId: v.optional(v.string()), organizerId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const me = await optionalUser(ctx);
    const placeId = args.placeId ? ctx.db.normalizeId('places', args.placeId) : null;
    const organizerId = args.organizerId ? ctx.db.normalizeId('organizers', args.organizerId) : null;
    if (!me || (!placeId && !organizerId)) return [];
    // The followers once, intersected with the crew, instead of two lookups per member.
    const [crew, atPlace, ofOrganizer] = await Promise.all([
      crewOf(ctx, me),
      placeId ? ctx.db.query('follows').withIndex('by_place', (q) => q.eq('placeId', placeId)).take(FAN_OUT) : [],
      organizerId ? ctx.db.query('follows').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId)).take(FAN_OUT) : [],
    ]);
    const fans = new Set([...atPlace, ...ofOrganizer].map((f) => f.userId));
    return [...new Set(crew.filter((m) => m.crewVisible !== false && fans.has(m._id)).map((m) => firstName(m.name)))].filter(Boolean);
  },
});

/** Follow or unfollow a place or an organizer (exactly one of the two); returns the new state. */
export const toggle = mutation({
  args: { placeId: v.optional(v.id('places')), organizerId: v.optional(v.id('organizers')) },
  handler: async (ctx, { placeId, organizerId }) => {
    const user = await requireUser(ctx);
    if (!placeId === !organizerId) throw new ConvexError('one of place and organizer');
    const target: Target = placeId ? { placeId } : { organizerId: organizerId! };
    const row = await followRow(ctx, user._id, target);
    if (row) {
      await ctx.db.delete(row._id);
      return false;
    }
    if (placeId) {
      const place = await ctx.db.get(placeId);
      if (!place || place.status !== 'published') throw new ConvexError('unknown place');
    } else if (!(await publicOrganizer(ctx, organizerId))) throw new ConvexError('unknown organizer');
    if ((await rowsOf(ctx, user._id)).length >= FOLLOW_MAX) throw new ConvexError('too many');
    await ctx.db.insert('follows', { userId: user._id, ...target });
    return true;
  },
});

/** "Folge ich": the places and organizers I follow, by name. Hidden places and suspended organizers drop out. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await authUserId(ctx);
    if (!userId) return [];
    const items = await Promise.all(
      (await rowsOf(ctx, userId)).map(async (r) => {
        if (!r.placeId) {
          const organizer = await publicOrganizer(ctx, r.organizerId);
          return organizer && { kind: 'organizer' as const, ...organizer };
        }
        const place = await ctx.db.get(r.placeId);
        return place?.status === 'published' ? { kind: 'place' as const, _id: place._id, name: place.name } : null;
      }),
    );
    return items.filter((i) => i !== null).sort((a, b) => a.name.localeCompare(b.name));
  },
});

/**
 * Tells the followers of a place about a new event or deal there, and the followers of an event's organizer about the
 * event (with or without a place), once per item (`announcedAt`) and once per person. Deals are a place matter. Call it
 * after every mutation that may have put the item live; it does nothing for drafts, past events, dates of a series and
 * items already announced.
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
  const found = placeId ? await ctx.db.get(placeId) : null;
  const place = found?.status === 'published' ? found : null;
  const organizer = event ? await publicOrganizer(ctx, event.organizerId) : null;
  if (!place && !organizer) return;
  await ctx.db.patch(item._id, { announcedAt: now });

  const [atPlace, ofOrganizer] = await Promise.all([
    place ? ctx.db.query('follows').withIndex('by_place', (q) => q.eq('placeId', place._id)).take(FAN_OUT) : [],
    organizer ? ctx.db.query('follows').withIndex('by_organizer', (q) => q.eq('organizerId', organizer._id)).take(FAN_OUT) : [],
  ]);
  const minAge = deal ? dealAgeMin(deal) : undefined;
  const allowed = async (ids: Id<'users'>[]) =>
    (await Promise.all(ids.map((userId) => ctx.db.get(userId))))
      .filter((u) => u !== null)
      .filter((u) => {
        const age = ageOf(u, now);
        return !pushTooYoung(u, now) && (minAge === undefined || (age !== undefined && isAdult(age)));
      })
      .map((u) => u._id);
  const body = event ? `Neu: ${event.title}` : `Neuer Deal: ${deal!.title}`;
  const url = event ? `/e/${event._id}` : `/p/${place!._id}`;
  // Each person once: who follows both hears it under the place's name.
  const fans = new Set(atPlace.map((f) => f.userId));
  if (place) await pushTo(ctx, await allowed([...fans]), place.name, body, url);
  if (organizer) await pushTo(ctx, await allowed(ofOrganizer.map((f) => f.userId).filter((userId) => !fans.has(userId))), organizer.name, body, url);
}

/** Account deletion: every follow, of places and of organizers. */
export async function removeUserFollows(ctx: MutationCtx, userId: Id<'users'>) {
  await Promise.all((await rowsOf(ctx, userId, FOLLOW_MAX + 50)).map((r) => ctx.db.delete(r._id)));
}
