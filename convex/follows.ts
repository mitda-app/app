// "Folgen": follow a place (bar, club, Studentenclub) or an organizer (a Fachschaft, a collective that plays in other
// people's venues) to hear about what is new there: events, series and a place's deals, as one push per follower for
// what was published within ten minutes (docs/tech/SOCIAL.md).
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { crewOf } from './crew';
import { authUserId, optionalUser, requireUser } from './lib/access';
import { dealAgeMin } from './lib/age';
import { placeHears } from './lib/manage';
import { bundleAt, newsArgs, pushTo } from './lib/notify';
import { ageOf, firstName, isAdult, pushTooYoung } from './lib/social';
import { CITY_TZ, DAY } from './lib/time';

const FOLLOW_MAX = 200; // places and organizers together
const NEWS_MAX = 50; // items in one bundle: a bulk import says "50 neue Events", not a longer row
const SERIES_NEW_MS = 14 * DAY; // an older series was live before series were announced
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
    const targets: Target[] = [...(placeId ? [{ placeId }] : []), ...(organizerId ? [{ organizerId }] : [])];
    // Point lookups per member (a crew is 50 at most), not the followers: a place can have thousands, and each new one would run this again.
    const names = await Promise.all(
      (await crewOf(ctx, me))
        .filter((m) => m.crewVisible !== false)
        .map(async (m) => ((await Promise.all(targets.map((target) => followRow(ctx, m._id, target)))).some(Boolean) ? firstName(m.name) : '')),
    );
    return [...new Set(names)].filter(Boolean);
  },
});

/** Follow or unfollow a place or an organizer (exactly one of the two); returns the new state. `on`: the state wanted, so a tap kept over the sign-in never undoes a follow that was there. */
export const toggle = mutation({
  args: { placeId: v.optional(v.id('places')), organizerId: v.optional(v.id('organizers')), on: v.optional(v.boolean()) },
  handler: async (ctx, { placeId, organizerId, on }) => {
    const user = await requireUser(ctx);
    if (!placeId === !organizerId) throw new ConvexError('one of place and organizer');
    const target: Target = placeId ? { placeId } : { organizerId: organizerId! };
    const row = await followRow(ctx, user._id, target);
    if (on === !!row) return on;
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

type News = Doc<'followNews'>['items'][number];

/**
 * Adds an item to what the source's followers have not heard yet; the first one sets the moment of the one push.
 * `startsAt`: an event that begins before that moment takes the bundle out at once (`bundleAt`).
 */
async function queue(ctx: MutationCtx, source: Id<'places'> | Id<'organizers'>, item: News, tz: string, startsAt?: number) {
  const now = Date.now();
  const row = await ctx.db
    .query('followNews')
    .withIndex('by_source', (q) => q.eq('source', source))
    .first();
  if (row) {
    if (row.items.some((i) => i.id === item.id)) return;
    await ctx.db.patch(row._id, { items: [...row.items, item].slice(-NEWS_MAX) });
    // The bundle's own run finds nothing left, or what came after: both are fine.
    // A due moment in the past means its run failed and rolled back: nothing else would ever send the bundle.
    if ((startsAt !== undefined && startsAt <= (row.at ?? now)) || (row.at ?? 0) <= now) await ctx.scheduler.runAfter(0, internal.follows.flush, { source });
    return;
  }
  const at = bundleAt(now, tz, startsAt);
  await ctx.db.insert('followNews', { source, items: [item], at });
  await ctx.scheduler.runAt(at, internal.follows.flush, { source });
}

/**
 * The published place and the public organizer whose followers hear about something there, or by them. An organizer's
 * event at a place that is not its own is told to the organizer's followers only (lib/manage.ts `placeHears`). What we
 * enter ourselves belongs to the place's organizer or to the house, so both hear it as ever.
 */
async function sourcesOf(ctx: QueryCtx, placeId: Id<'places'> | undefined, organizerId: Id<'organizers'> | undefined) {
  const found = placeId ? await ctx.db.get(placeId) : null;
  const by = organizerId ? await ctx.db.get(organizerId) : null;
  const place = found?.status === 'published' && placeHears(organizerId, found.organizerId, !!by?.isHouse) ? found : null;
  return { place, organizer: await publicOrganizer(ctx, organizerId) };
}

/**
 * Notes a new event or deal for the followers of its place (an event only by the place's own organizer or by us), and
 * a new event for the followers of its organizer (with or without a place), once per item (`announcedAt`). Deals are a place matter. Call it after every mutation that may
 * have put the item live; it does nothing for drafts, past events, dates of a series (`announceSeries`) and items
 * already announced. The push goes out later, one for everything the place or organizer published in the window (`flush`).
 */
export async function announce(ctx: MutationCtx, table: 'events' | 'deals', id: Id<'events'> | Id<'deals'>) {
  const now = Date.now();
  const event = table === 'events' ? await ctx.db.get(id as Id<'events'>) : null;
  const deal = table === 'deals' ? await ctx.db.get(id as Id<'deals'>) : null;
  const item = event ?? deal;
  if (!item || item.announcedAt) return;
  if (event && (event.status !== 'published' || event.seriesId || event.startsAt < now)) return;
  if (deal && deal.status !== 'active') return;
  const { place, organizer } = await sourcesOf(ctx, event ? event.placeId : deal!.placeId, event?.organizerId);
  if (!place && !organizer) return;
  await ctx.db.patch(item._id, { announcedAt: now });
  const tz = (await ctx.db.get(event?.cityId ?? place!.cityId))?.timezone ?? CITY_TZ;
  const news: News = event
    ? { kind: 'event', id: event._id, title: event.title, placeId: place?._id }
    : { kind: 'deal', id: deal!._id, title: deal!.title, placeId: place!._id, ...(dealAgeMin(deal!) !== undefined && { adult: true }) };
  if (place) await queue(ctx, place._id, news, tz, event?.startsAt);
  if (organizer) await queue(ctx, organizer._id, news, tz, event?.startsAt);
}

/**
 * A new series, told once instead of once per date: call it after its dates were written (convex/series.ts
 * `materialize`). Nothing for a series in review, an ended one, one without a date ahead, or one already told. A
 * series that was live before this existed is marked without a push: it is not news.
 */
export async function announceSeries(ctx: MutationCtx, series: Doc<'eventSeries'>) {
  if (series.announcedAt || series.status !== 'active' || series.review) return;
  const now = Date.now();
  if (series._creationTime < now - SERIES_NEW_MS) {
    await ctx.db.patch(series._id, { announcedAt: now });
    return;
  }
  const dates = await ctx.db
    .query('events')
    .withIndex('by_series_occurrence', (q) => q.eq('seriesId', series._id))
    .take(20);
  const next = dates.filter((e) => e.status === 'published' && e.startsAt > now).sort((a, b) => a.startsAt - b.startsAt)[0];
  if (!next) return;
  const { place, organizer } = await sourcesOf(ctx, series.placeId, series.organizerId);
  if (!place && !organizer) return;
  await ctx.db.patch(series._id, { announcedAt: now });
  const tz = (await ctx.db.get(series.cityId))?.timezone ?? CITY_TZ;
  // The push opens the next date: a series has no page of its own.
  const news: News = { kind: 'series', id: next._id, title: series.title, placeId: place?._id };
  if (place) await queue(ctx, place._id, news, tz, next.startsAt);
  if (organizer) await queue(ctx, organizer._id, news, tz, next.startsAt);
}

/**
 * Scheduled by `queue`: one push per follower for what the place or organizer published since. Each person once: who
 * follows the place too hears an item under the place's name, not again under the organizer's.
 * Age rules (docs/tech/AGE.md rule 8): nobody known to be under 16, and an alcohol deal only to people known to be old enough.
 */
export const flush = internalMutation({
  args: { source: v.string() },
  returns: v.null(),
  handler: async (ctx, { source }) => {
    const row = await ctx.db
      .query('followNews')
      .withIndex('by_source', (q) => q.eq('source', source))
      .first();
    if (!row) return null;
    await ctx.db.delete(row._id);
    const now = Date.now();
    const placeId = ctx.db.normalizeId('places', source);
    const organizerId = placeId ? null : ctx.db.normalizeId('organizers', source);
    const place = placeId ? await ctx.db.get(placeId) : null;
    const name = place ? (place.status === 'published' ? place.name : null) : ((await publicOrganizer(ctx, organizerId ?? undefined))?.name ?? null);
    if (!name) return null;
    // What is still live: something taken down within the window is no news.
    const live: News[] = [];
    for (const item of row.items) {
      const doc = item.kind === 'deal' ? await ctx.db.get(item.id as Id<'deals'>) : await ctx.db.get(item.id as Id<'events'>);
      if (doc && ('startsAt' in doc ? doc.status === 'published' && doc.startsAt > now : doc.status === 'active')) live.push(item);
    }
    if (!live.length) return null;
    const followers = placeId
      ? await ctx.db.query('follows').withIndex('by_place', (q) => q.eq('placeId', placeId)).take(FAN_OUT)
      : await ctx.db.query('follows').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId!)).take(FAN_OUT);
    // An organizer's follower who follows an item's place too hears it there: one point lookup per follower and place
    // of the bundle (`by_user`), all in parallel; not their whole follow list, nor every place's whole following.
    const itemPlaces = organizerId ? [...new Set(live.flatMap((i) => (i.placeId ? [i.placeId] : [])))] : [];
    const people = await Promise.all(
      followers.map(async (f) => {
        const [user, rows] = await Promise.all([ctx.db.get(f.userId), Promise.all(itemPlaces.map((placeId) => followRow(ctx, f.userId, { placeId })))]);
        return { user, theirs: new Set(rows.flatMap((r) => (r?.placeId ? [r.placeId] : []))) };
      }),
    );
    // People who hear the same items share one scheduled push.
    const groups = new Map<string, { items: News[]; userIds: Id<'users'>[] }>();
    for (const { user, theirs } of people) {
      if (!user || pushTooYoung(user, now)) continue;
      const age = ageOf(user, now);
      const items = live.filter((i) => (!i.adult || (age !== undefined && isAdult(age))) && !(i.placeId && theirs.has(i.placeId)));
      if (!items.length) continue;
      const key = items.map((i) => i.id).join();
      const group = groups.get(key) ?? groups.set(key, { items, userIds: [] }).get(key)!;
      group.userIds.push(user._id);
    }
    for (const { items, userIds } of groups.values()) {
      const [first] = items;
      const url = items.length === 1 || !placeId ? (first.kind === 'deal' ? `/p/${first.placeId}` : `/e/${first.id}`) : `/p/${placeId}`;
      await pushTo(ctx, userIds, 'follow.news', { name, ...newsArgs(items) }, url);
    }
    return null;
  },
});

/** Account deletion: every follow, of places and of organizers. */
export async function removeUserFollows(ctx: MutationCtx, userId: Id<'users'>) {
  await Promise.all((await rowsOf(ctx, userId, FOLLOW_MAX + 50)).map((r) => ctx.db.delete(r._id)));
}
