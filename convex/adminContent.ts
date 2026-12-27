// Admin content tools (docs/tech/MANAGE.md "Rework v2"): overview, lists across all venues, organizers, users, house organizer.
// The review queue and the single-item actions live in convex/admin.ts.
import { ConvexError, v, type PropertyValidators, type Validator } from 'convex/values';

import { components } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import {
  allPlaces,
  cityEvents,
  dealOut,
  eventOut,
  EVENT_STATUSES,
  imageLink,
  organizerText,
  pendingChanges,
  pendingQueue,
  placeText,
  seriesOut,
  STALE_AFTER,
  stalePlaces,
} from './admin';
import { townIdFor } from './cities';
import { fillPlace, flagDuplicate, openFinds } from './finds';
import { awarenessQueue } from './awareness';
import { audit, ensureHouse as ensureHouseOf, houseOf, requireAdmin } from './lib/access';
import { mailOf } from './lib/address';
import { banUser as ban, revokeAllSessions, unbanUser as unban } from './lib/bans';
import { cached } from './lib/cache';
import { cityBySlug } from './lib/city';
import { env } from './lib/env';
import { handPlace } from './lib/handPlace';
import { imageFor } from './lib/images';
import { signInHelpMail } from './lib/mail';
import { langOf } from './lib/notify';
import { mailTo } from './lib/send';
import { emailKey } from './lib/signIns';
import { counted } from './lib/redeem';
import { ruleFor } from './lib/facts';
import { checkCoords, checkPriceLevel, checkSite, labels, text } from './lib/manage';
import { checkDescription } from './lib/description';
import { translateLater } from './descriptions';
import { noteWritten } from './lib/note';
import { newShareToken } from './lib/plan';
import { INVITE_TTL } from './lib/team';
import { placeGaps } from './lib/placeGaps';
import { daysSince, stuckFirst } from './lib/digest';
import { stageOf, waitingOn, type Stage } from './lib/journey';
import { matches as matchesAll } from './lib/search';
import { trustOf, TRUST_AFTER } from './lib/trust';
import { CITY_TZ, DAY, endOf, fromWallClock, localDate, nightOf, wallClock } from './lib/time';
import { mirrorImages } from './mirror';
import { entrance, setting, spot as spotV } from './schema';
import { findStockPhoto } from './stock';
import { openInvites } from './team';
import { removeUser, waysOf } from './users';

const ROWS = 200; // rows one list returns
const reviewState = v.union(v.literal('pending'), v.literal('rejected'));
const cityArgs = { cityId: v.optional(v.id('cities')), citySlug: v.optional(v.string()) };

/** The args of an "Inhalte" list: a name search and filters by status, venue and more. */
const listArgs = <S extends Validator<string, 'required', string>, E extends PropertyValidators>(status: S, extra: E) => ({
  search: v.optional(v.string()),
  filter: v.optional(v.object({ status: v.optional(status), organizerId: v.optional(v.id('organizers')), ...extra })),
});

/** The city by id or slug; neither is an error (no silent default region). */
async function cityOf(ctx: QueryCtx, { cityId, citySlug }: { cityId?: Id<'cities'>; citySlug?: string }) {
  const city = cityId ? await ctx.db.get(cityId) : citySlug ? await cityBySlug(ctx, citySlug) : null;
  if (!city) throw new ConvexError('no city');
  return city;
}

/** Case-insensitive "contains" over a row's names; no search = everything matches. */
function matches(search: string | undefined, ...texts: (string | null | undefined)[]) {
  const q = search?.trim().toLowerCase();
  return !q || texts.some((t) => t?.toLowerCase().includes(q));
}

const hasOwnImage = (doc: { imageId?: unknown; imageUrl?: string }) => !!(doc.imageId || doc.imageUrl);

// --- House organizer ---

/** Id of the city's house organizer ("mitda Redaktion"), or null when it was not created yet. */
export const houseOrganizer = query({
  args: cityArgs,
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    return (await houseOf(ctx, (await cityOf(ctx, args))._id))?._id ?? null;
  },
});

export const ensureHouse = mutation({
  args: cityArgs,
  handler: async (ctx, args) => {
    const user = await requireAdmin(ctx);
    const city = await cityOf(ctx, args);
    const existing = await houseOf(ctx, city._id);
    if (existing) return existing._id;
    const organizerId = await ensureHouseOf(ctx, city._id);
    await audit(ctx, { user }, 'admin.house.create', { organizerId, target: organizerId });
    return organizerId;
  },
});

/** Gives the city's organizer-less places and events to the house organizer. Call again while `more` is true. */
export const adoptCurated = mutation({
  args: cityArgs,
  handler: async (ctx, args) => {
    const user = await requireAdmin(ctx);
    const city = await cityOf(ctx, args);
    const organizerId = await ensureHouseOf(ctx, city._id);
    const BATCH = 200; // documents patched per call and table
    const SCAN = 1000;
    const places = (
      await ctx.db
        .query('places')
        .withIndex('by_city_status', (q) => q.eq('cityId', city._id))
        .take(SCAN)
    ).filter((p) => !p.organizerId);
    // shortcut: looks at the first 1000 places and the 1000 oldest events per status (no index on a missing organizerId);
    // rows behind that window are never seen. Page with a cursor when a city passes 1000 events in one status.
    const events = (await cityEvents(ctx, city._id, SCAN)).filter((e) => !e.organizerId);
    await Promise.all([...places.slice(0, BATCH), ...events.slice(0, BATCH)].map((doc) => ctx.db.patch(doc._id, { organizerId })));
    const counts = { places: Math.min(places.length, BATCH), events: Math.min(events.length, BATCH) };
    await audit(ctx, { user }, 'admin.house.adopt', { organizerId, detail: `${counts.places} places, ${counts.events} events` });
    return { ...counts, more: places.length > BATCH || events.length > BATCH };
  },
});

// --- Overview ---

/** A venue's own place (not the editorial's) whose profile still lacks something: the venue is the one to fill it. */
const venueGaps = async (get: ReturnType<typeof cached>, p: Doc<'places'>) =>
  placeGaps(p).length > 0 && !!p.organizerId && !(await get(p.organizerId))?.isHouse;

/** Published events per city-local calendar day, today and the 6 days after ("Zahlen" and the digest's thin days). */
export async function coverageOf(ctx: QueryCtx, city: Doc<'cities'>, now: number) {
  const w = wallClock(now, city.timezone);
  const starts = Array.from({ length: 8 }, (_, i) => fromWallClock(w.y, w.m, w.d + i, 0, city.timezone));
  // The week's own range: a city with more than 2000 events in total still counts its next 7 days right.
  const week = await ctx.db
    .query('events')
    .withIndex('by_city_status_start', (q) => q.eq('cityId', city._id).eq('status', 'published').gte('startsAt', starts[0]).lt('startsAt', starts[7]))
    .take(2000);
  return {
    cityId: city._id,
    cityName: city.name,
    citySlug: city.slug,
    days: starts.slice(0, 7).map((from, i) => ({
      date: localDate(from, city.timezone),
      from,
      count: week.filter((e) => e.startsAt >= from && e.startsAt < starts[i + 1]).length,
    })),
  };
}

/** "Übersicht": open work, feed coverage of the next 7 days, raw numbers. `now` comes from the client (cacheable). */
export const overview = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    // shortcut: every number is a bounded read (limits below) and stops growing at its limit; fine for one city and a few
    // thousand rows. Keep counters in a table when a number gets near its limit.
    const cities = await ctx.db.query('cities').collect();
    const [[requests, events, deals, activeSeries], places, placeChanges, stale, awareness, users, organizers, allDeals, plans, redemptions] = await Promise.all([
      pendingQueue(ctx, 200),
      allPlaces(ctx, cities), // 1000 per city, for the count
      pendingChanges(ctx, 200),
      stalePlaces(ctx, now, 1000),
      awarenessQueue(ctx),
      ctx.db.query('users').take(2000),
      ctx.db.query('organizers').take(500),
      ctx.db
        .query('deals')
        .withIndex('by_status', (q) => q.eq('status', 'active'))
        .take(1000),
      ctx.db
        .query('plans')
        .withIndex('by_creation_time', (q) => q.gte('_creationTime', now - 7 * DAY))
        .take(1000),
      ctx.db
        .query('redemptions')
        .withIndex('by_creation_time', (q) => q.gte('_creationTime', now - 7 * DAY))
        .take(1000),
    ]);

    const get = cached(ctx);
    const [coverage, published] = await Promise.all([
      Promise.all(cities.map((city) => coverageOf(ctx, city, now))),
      Promise.all(
        cities.map((city) =>
          ctx.db
            .query('events')
            .withIndex('by_city_status_start', (q) => q.eq('cityId', city._id).eq('status', 'published'))
            .take(2000),
        ),
      ),
    ]);
    const publishedEvents = published.reduce((n, list) => n + list.length, 0);

    return {
      open: {
        requests: requests.length,
        events: events.length,
        deals: deals.length,
        series: activeSeries.filter((s) => s.review === 'pending').length,
        placeChanges: placeChanges.length,
        awareness: awareness.length,
        stalePlaces: stale.length,
        gapPlaces: (await Promise.all(places.map((p) => p.status === 'published' && venueGaps(get, p)))).filter(Boolean).length,
        finds: await openFinds(ctx),
      },
      coverage,
      numbers: {
        users: users.length,
        organizers: organizers.length,
        places: places.filter((p) => !p.binnedAt).length,
        publishedEvents, // all published events, past ones included
        activeDeals: allDeals.length,
        plans7d: plans.length,
        redemptions7d: redemptions.filter(counted).length,
      },
    };
  },
});

// --- Lists across all venues ("Inhalte") ---
// shortcut (all four): bounded reads, then name search and filters in memory, 200 rows out. Fine for one city;
// add search indexes and pagination when a table passes its read limit.

const isStale = (p: Doc<'places'>, now: number | undefined) => now !== undefined && p.status === 'published' && p.verifiedAt < now - STALE_AFTER;

/**
 * A place as a row of the admin lists: what the row shows and filters by, nothing else (200 rows of opening hours,
 * tags and entrances were sent for a name and a picture). `cityId`: the place picker narrows by it.
 */
async function placeListRow(ctx: QueryCtx, p: Doc<'places'>, stale: boolean, get: ReturnType<typeof cached>) {
  const organizer = await get(p.organizerId);
  return {
    _id: p._id,
    cityId: p.cityId,
    name: p.name,
    address: p.address,
    categories: p.categories,
    status: p.status,
    stale,
    pendingChange: !!p.pendingChange,
    gaps: placeGaps(p),
    image: (await imageFor(ctx, p)).image,
    organizerId: p.organizerId ?? null,
    organizerName: organizer?.name ?? null,
    isHouse: organizer?.isHouse ?? false,
  };
}

/** A place in full, for its own page (`place`). */
async function placeRow(ctx: QueryCtx, p: Doc<'places'>, stale: boolean, get: ReturnType<typeof cached>) {
  const organizer = await get(p.organizerId);
  return {
    _id: p._id,
    cityId: p.cityId,
    name: p.name,
    address: p.address,
    lat: p.lat,
    lng: p.lng,
    radiusM: p.radiusM ?? null,
    entrances: p.entrances ?? [],
    categories: p.categories,
    setting: p.setting,
    priceLevel: p.priceLevel,
    tags: p.tags,
    hours: p.hours ?? null,
    status: p.status,
    tier: p.tier ?? 'normal',
    hype: p.hype ?? null,
    hypeOverride: p.hypeOverride ?? null,
    verifiedAt: p.verifiedAt,
    stale,
    pendingChange: p.pendingChange ?? null,
    reviewNote: p.reviewNote ?? null,
    gaps: placeGaps(p),
    ...(await imageFor(ctx, p)),
    imageUrl: p.imageUrl ?? null,
    organizerId: p.organizerId ?? null,
    organizerName: organizer?.name ?? null,
    isHouse: organizer?.isHouse ?? false,
  };
}

export const places = query({
  args: {
    ...listArgs(v.union(v.literal('published'), v.literal('hidden')), {
      noImage: v.optional(v.boolean()), // true = places without a picture of their own
      stale: v.optional(v.boolean()), // true = published and not checked for 30 days (needs `now`)
      review: v.optional(v.boolean()), // true = a name/address change waits
    }),
    now: v.optional(v.number()),
    // true = a venue's own place whose profile lacks something (`venueGaps`). Beside `filter`, not in it: the API check
    // reads a changed object validator as breaking, a new optional arg not.
    gaps: v.optional(v.boolean()),
  },
  handler: async (ctx, { search, filter = {}, now, gaps }) => {
    await requireAdmin(ctx);
    const organizerId = filter.organizerId;
    const all = organizerId
      ? await ctx.db
          .query('places')
          .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
          .take(1000)
      : filter.review
        ? await pendingChanges(ctx, 1000)
        : filter.stale && now !== undefined
          ? await stalePlaces(ctx, now, 1000)
          : await allPlaces(ctx);
    const get = cached(ctx);
    const withGaps = gaps ? await Promise.all(all.map((p) => venueGaps(get, p))) : null;
    return Promise.all(
      all
        .filter((_, i) => !withGaps || withGaps[i])
        .filter(
          (p) =>
            !p.binnedAt && // in the bin (convex/bin.ts): its own list there
            matches(search, p.name, p.address) &&
            (!filter.status || p.status === filter.status) &&
            (!filter.noImage || !hasOwnImage(p)) &&
            (!filter.stale || isStale(p, now)) &&
            (!filter.review || !!p.pendingChange),
        )
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, ROWS)
        .map((p) => placeListRow(ctx, p, isStale(p, now), get)),
    );
  },
});

/** One place as a row of `places`, or null; the place editor reads this instead of the list. */
export const place = query({
  args: { placeId: v.string(), now: v.optional(v.number()) },
  handler: async (ctx, { placeId, now }) => {
    await requireAdmin(ctx);
    const id = ctx.db.normalizeId('places', placeId);
    const p = id && (await ctx.db.get(id));
    // The editor's picture group needs the upload itself, which the list rows leave out.
    return p ? { ...(await placeRow(ctx, p, isStale(p, now), cached(ctx))), imageId: p.imageId ?? null, imageHidden: p.imageHidden ?? false, imageCrop: p.imageCrop ?? null, imagePreview: p.imageId ? await ctx.storage.getUrl(p.imageId) : null, description: p.description ?? null } : null;
  },
});

export const events = query({
  args: {
    ...listArgs(v.union(v.literal('draft'), v.literal('published'), v.literal('cancelled'), v.literal('hidden')), {
      noImage: v.optional(v.boolean()), // true = no picture of its own (it may still inherit its place's)
      review: v.optional(reviewState),
    }),
    scope: v.optional(v.union(v.literal('upcoming'), v.literal('past'), v.literal('all'))), // default 'upcoming'
    now: v.number(),
  },
  handler: async (ctx, { search, filter = {}, scope = 'upcoming', now }) => {
    await requireAdmin(ctx);
    const organizerId = filter.organizerId;
    const upcoming = scope === 'upcoming';
    let all: Doc<'events'>[];
    if (organizerId) {
      const rows = ctx.db.query('events').withIndex('by_organizer_start', (q) => {
        const own = q.eq('organizerId', organizerId);
        return upcoming ? own.gte('startsAt', now) : scope === 'past' ? own.lt('startsAt', now) : own;
      });
      all = await rows.order(upcoming ? 'asc' : 'desc').take(1000);
    } else {
      // 500 per city and status: the soonest (upcoming) or the latest (past, all).
      const cities = await ctx.db.query('cities').collect();
      const lists = await Promise.all(
        cities.flatMap((city) =>
          (filter.status ? [filter.status] : EVENT_STATUSES).map((status) =>
            ctx.db
              .query('events')
              .withIndex('by_city_status_start', (q) => {
                const own = q.eq('cityId', city._id).eq('status', status);
                return upcoming ? own.gte('startsAt', now) : scope === 'past' ? own.lt('startsAt', now) : own;
              })
              .order(upcoming ? 'asc' : 'desc')
              .take(500),
          ),
        ),
      );
      all = lists.flat();
    }
    const get = cached(ctx);
    const joined = await Promise.all(all.map(async (e) => ({ e, place: await get(e.placeId) })));
    return Promise.all(
      joined
        .filter(
          ({ e, place }) =>
            !e.binnedAt &&
            matches(search, e.title, place?.name) &&
            (!filter.status || e.status === filter.status) &&
            (!filter.noImage || !hasOwnImage(e)) &&
            (!filter.review || e.review === filter.review),
        )
        .sort((a, b) => (upcoming ? a.e.startsAt - b.e.startsAt : b.e.startsAt - a.e.startsAt))
        .slice(0, ROWS)
        // What a hit's row shows: the full row (description, prices, ages) is the event's own page's.
        .map(async ({ e }) => {
          const { _id, title, startsAt, categories, image, status, publishAt, review, placeId, placeName, organizerId, organizerName } = await eventOut(ctx, get, e);
          return { _id, title, startsAt, categories, image, status, publishAt, review, placeId, placeName, organizerId, organizerName };
        }),
    );
  },
});

export const deals = query({
  args: listArgs(v.union(v.literal('draft'), v.literal('active'), v.literal('paused')), { review: v.optional(reviewState) }),
  handler: async (ctx, { search, filter = {} }) => {
    await requireAdmin(ctx);
    const { organizerId, status } = filter;
    // A venue's deals hang on its places: all of them, not the venue's share of the newest 1000.
    const all = organizerId
      ? (
          await Promise.all(
            (
              await ctx.db
                .query('places')
                .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
                .take(100)
            ).map((p) =>
              ctx.db
                .query('deals')
                .withIndex('by_place_status', (q) => (status ? q.eq('placeId', p._id).eq('status', status) : q.eq('placeId', p._id)))
                .take(50),
            ),
          )
        ).flat()
      : await (status ? ctx.db.query('deals').withIndex('by_status', (q) => q.eq('status', status)) : ctx.db.query('deals'))
          .order('desc')
          .take(1000); // newest 1000
    const get = cached(ctx);
    const joined = await Promise.all(all.map(async (d) => ({ d, place: await get(d.placeId) })));
    return Promise.all(
      joined
        .filter(({ d, place }) => !d.binnedAt && matches(search, d.title, place?.name) && (!status || d.status === status) && (!filter.review || d.review === filter.review))
        .slice(0, ROWS)
        .map(async ({ d }) => {
          const { _id, title, status, publishAt, review, placeId, placeName, organizerId, organizerName, tiers, validWeekdays } = await dealOut(get, d);
          return { _id, title, status, publishAt, review, placeId, placeName, organizerId, organizerName, perk: tiers[0]?.perk ?? null, validWeekdays };
        }),
    );
  },
});

export const series = query({
  args: listArgs(v.union(v.literal('active'), v.literal('ended')), { review: v.optional(reviewState) }),
  handler: async (ctx, { search, filter = {} }) => {
    await requireAdmin(ctx);
    const organizerId = filter.organizerId;
    const all = await (organizerId
      ? ctx.db.query('eventSeries').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
      : ctx.db.query('eventSeries')
    )
      .order('desc')
      .take(500); // newest 500
    const get = cached(ctx);
    const joined = await Promise.all(all.map(async (s) => ({ s, place: await get(s.placeId) })));
    return Promise.all(
      joined
        .filter(
          ({ s, place }) =>
            !s.binnedAt && matches(search, s.title, place?.name) && (!filter.status || s.status === filter.status) && (!filter.review || s.review === filter.review),
        )
        .slice(0, ROWS)
        .map(async ({ s }) => {
          const { _id, title, freq, weekday, startTime, status, review, placeId, placeName, organizerId, organizerName } = await seriesOut(get, s);
          return { _id, title, freq, weekday, startTime, status, review, placeId, placeName, organizerId, organizerName };
        }),
    );
  },
});

/** A published place for any organizer, the house one included. Its city is the organizer's. */
export const createPlace = mutation({
  args: {
    organizerId: v.id('organizers'),
    name: v.string(),
    address: v.string(),
    lat: v.number(),
    lng: v.number(),
    radiusM: v.optional(v.number()),
    entrances: v.optional(v.array(entrance)),
    categories: v.array(v.string()),
    setting: v.optional(setting), // default: by kind (`ruleFor`)
    priceLevel: v.optional(v.number()), // default: by kind
    tags: v.optional(v.array(v.string())),
    imageUrl: v.optional(v.string()), // uploads: the venue form (manage.updatePlace) afterwards
    status: v.optional(v.union(v.literal('published'), v.literal('hidden'))), // default 'published'
    description: v.optional(v.string()),
    // What "Automatisch ausfüllen" read beyond the form (maps.prefill): hours, website, phone, photo, into the gaps.
    spot: v.optional(spotV),
  },
  handler: async (ctx, args) => {
    const user = await requireAdmin(ctx);
    const organizer = await ctx.db.get(args.organizerId);
    if (!organizer) throw new ConvexError('no organizer');
    checkCoords(args.lat, args.lng);
    const imageUrl = imageLink(args.imageUrl);
    const { name, address } = placeText(args) as { name: string; address: string }; // both required args
    const description = checkDescription(args.description);
    const placeId = await ctx.db.insert('places', {
      cityId: organizer.cityId,
      organizerId: organizer._id,
      name,
      address,
      townId: await townIdFor(ctx, organizer.cityId, address),
      lat: args.lat,
      lng: args.lng,
      ...checkSite(args, args.radiusM, args.entrances),
      categories: labels(args.categories, 10, 'bad categories'),
      setting: args.setting ?? ruleFor(args.categories[0]).setting,
      priceLevel: checkPriceLevel(args.priceLevel ?? ruleFor(args.categories[0]).priceLevel),
      tags: labels(args.tags ?? [], 20, 'bad tags'),
      imageUrl,
      description,
      verifiedAt: Date.now(),
      status: args.status ?? 'published',
    });
    if (description) await translateLater(ctx, 'places', placeId);
    await noteWritten(ctx, user._id, 'draft', name, description, { placeId });
    // Before the stock photo is looked for: a photo from Maps is the place's own. fillPlace mirrors what it filled.
    const filled = args.spot && !imageUrl && !!args.spot.image;
    if (args.spot) await fillPlace(ctx, { now: true }, (await ctx.db.get(placeId))!, { ...args.spot, lat: args.lat, lng: args.lng }, 'maps');
    await findStockPhoto(ctx, [{ table: 'places', id: placeId }]);
    if (!filled) await mirrorImages(ctx, [{ table: 'places', id: placeId }]);
    await flagDuplicate(ctx, 'places', placeId);
    await audit(ctx, { user }, 'admin.place.create', { organizerId: organizer._id, target: placeId });
    return placeId;
  },
});

// --- Venues v3 (docs/tech/ADMIN.md "Venues"): journey stage, stuck longest ---

/**
 * A venue's journey stage, from the same facts the venue home (manage.home + manage.checklist) gives `stageOf`: its places
 * with gaps, content = an event in "Heute"'s 8 nights or any upcoming one, or any deal; waiting = those events and its
 * deals in review plus its places' pending name/address changes.
 */
export async function venueStage(ctx: QueryCtx, o: Doc<'organizers'>, now: number) {
  const tz = (await ctx.db.get(o.cityId))?.timezone ?? CITY_TZ;
  const [y, m, d] = nightOf(now, tz).split('-').map(Number);
  const [from, to] = [fromWallClock(y, m, d, 0, tz), fromWallClock(y, m, d + 8, 0, tz)];
  const [places, week, next] = await Promise.all([
    // What is in the bin (convex/bin.ts) counts nowhere.
    ctx.db
      .query('places')
      .withIndex('by_organizer', (q) => q.eq('organizerId', o._id))
      .filter((q) => q.eq(q.field('binnedAt'), undefined))
      .take(50),
    ctx.db
      .query('events')
      .withIndex('by_organizer_start', (q) => q.eq('organizerId', o._id).gte('startsAt', from).lt('startsAt', to))
      .filter((q) => q.eq(q.field('binnedAt'), undefined))
      .take(200),
    ctx.db
      .query('events')
      .withIndex('by_organizer_start', (q) => q.eq('organizerId', o._id).gte('startsAt', now))
      .filter((q) => q.eq(q.field('binnedAt'), undefined))
      .first(),
  ]);
  const deals = (await Promise.all(places.map((p) => ctx.db.query('deals').withIndex('by_place_status', (q) => q.eq('placeId', p._id)).filter((q) => q.eq(q.field('binnedAt'), undefined)).take(50)))).flat();
  const rows = places.map((p) => ({ status: p.status, gaps: placeGaps(p) }));
  const waiting = week.filter((e) => e.review === 'pending').length + deals.filter((x) => x.review === 'pending').length + places.filter((p) => p.pendingChange).length;
  const stage = stageOf({ trusted: trustOf(o) !== 'new', places: rows, hasContent: !!next || week.length > 0 || deals.length > 0, waiting });
  return { stage, places, deals, waiting };
}

/** Since when the venue is at its stage: the digest job's mark, else since it joined (old venues read as stuck since then). */
const stageAtOf = (o: Doc<'organizers'>) => o.stageAt ?? o._creationTime;

/** An entry that waits in review and can be approved as it is (`admin.reviewItem`). */
type Reviewable = { kind: 'event' | 'deal' | 'series'; id: string; title: string };

/** A venue's place as its tile and page need it: where it is, whether guests see it, what its profile lacks. */
const placeBrief = (p: Doc<'places'>) => ({ _id: p._id, name: p.name, address: p.address, status: p.status, pendingChange: p.pendingChange ?? null, gaps: placeGaps(p) });

/** The journey's six steps in the venue's order (src/screens/manage/home.tsx Journey); `event` / `deal`: it ever had one. */
const journeyOf = (o: Doc<'organizers'>, places: Doc<'places'>[], event: boolean, deal: boolean) => ({
  accepted: true,
  profile: places.length > 0 && places.every((p) => placeGaps(p).length === 0),
  visible: places.some((p) => p.status === 'published'),
  event,
  deal,
  trusted: trustOf(o) !== 'new',
});

/**
 * Per venue: how many of its items wait for a decision (review, name/address change, awareness claim), which of them
 * can be approved as they are (`review`), and its unread messages.
 */
async function waitingByVenue(ctx: QueryCtx) {
  // shortcut: the queues' first 200 rows each (500 active series); a venue behind that window counts too few. Count per
  // venue on the rows when the queues pass that.
  const [[, events, deals, series], changes, awareness, threads] = await Promise.all([
    pendingQueue(ctx, 200),
    pendingChanges(ctx, 200),
    awarenessQueue(ctx),
    ctx.db
      .query('threads')
      .withIndex('by_admin_unread', (q) => q.gt('adminUnread', 0))
      .take(200),
  ]);
  const get = cached(ctx);
  const waiting = new Map<string, number>();
  const review = new Map<string, Reviewable[]>();
  const add = (id: Id<'organizers'> | null | undefined, item?: Reviewable) => {
    if (!id) return;
    waiting.set(id, (waiting.get(id) ?? 0) + 1);
    if (item) review.set(id, [...(review.get(id) ?? []), item]);
  };
  events.forEach((e) => add(e.organizerId, { kind: 'event', id: e._id, title: e.title }));
  series.filter((s) => s.review === 'pending').forEach((s) => add(s.organizerId, { kind: 'series', id: s._id, title: s.title }));
  changes.forEach((p) => add(p.organizerId));
  awareness.forEach((a) => add(a.organizerId as Id<'organizers'> | null));
  for (const d of deals) add((await get(d.placeId))?.organizerId, { kind: 'deal', id: d._id, title: d.title });
  const unread = new Map(threads.filter((t) => t.organizerId).map((t) => [t.organizerId as string, t.adminUnread]));
  return { waiting, review, unread };
}

/**
 * "Venues": every venue but the house ones, stuck longest first, then the rest by name, each with what its tile shows
 * and what its next step is computed from (src/screens/manage/admin/venues/status.ts `nextStep`).
 */
export const venues = query({
  args: { citySlug: v.optional(v.string()), text: v.optional(v.string()), now: v.number() },
  handler: async (ctx, { citySlug, text, now }) => {
    await requireAdmin(ctx);
    const city = citySlug ? await cityBySlug(ctx, citySlug) : null;
    if (citySlug && !city) throw new ConvexError('no city');
    // shortcut: up to 1000 venues, filtered in memory (no index on isHouse or the name). Page it past that.
    const all = await (city ? ctx.db.query('organizers').withIndex('by_city', (q) => q.eq('cityId', city._id)) : ctx.db.query('organizers')).take(1000);
    const list = all.filter((o) => !o.isHouse && (!text || matchesAll(text, [o.name, o.contactName, o.contact])));
    const { waiting, review, unread } = await waitingByVenue(ctx);
    const rows = await Promise.all(
      list.map(async (o) => {
        // shortcut: a few indexed reads per venue (its places, one event, one deal per place, the picture). Fine for a
        // few hundred venues; store the journey on the venue with its stage when the list gets slow.
        // The stage is the digest job's (at most an hour old); only a venue it has not seen yet is computed here.
        const places = await ctx.db.query('places').withIndex('by_organizer', (q) => q.eq('organizerId', o._id)).filter((q) => q.eq(q.field('binnedAt'), undefined)).take(50);
        const stage = (o.stage as Stage | undefined) ?? (await venueStage(ctx, o, now)).stage;
        const [event, deals, picture] = await Promise.all([
          ctx.db.query('events').withIndex('by_organizer_start', (q) => q.eq('organizerId', o._id)).filter((q) => q.eq(q.field('binnedAt'), undefined)).first(),
          Promise.all(places.map((p) => ctx.db.query('deals').withIndex('by_place_status', (q) => q.eq('placeId', p._id)).filter((q) => q.eq(q.field('binnedAt'), undefined)).first())),
          places[0] ? imageFor(ctx, places[0]) : null,
        ]);
        const w = waiting.get(o._id) ?? 0;
        const u = unread.get(o._id) ?? 0;
        const at = stageAtOf(o);
        return {
          _id: o._id,
          name: o.name,
          status: o.status,
          trust: trustOf(o),
          approvedCount: o.approvedCount,
          trustAfter: TRUST_AFTER,
          stage,
          stageAt: at,
          stuckDays: daysSince(now, at),
          waitingOn: waitingOn(stage, w, u),
          image: picture?.image ?? null,
          journey: journeyOf(o, places, !!event, deals.some((d) => !!d)),
          places: places.map(placeBrief),
          waiting: w,
          review: review.get(o._id) ?? [],
          unread: u,
          at,
        };
      }),
    );
    return stuckFirst(rows).map(({ at: _, ...row }) => row);
  },
});

/** A venue's page: who it is, its journey with dates, its places and team, and everything of it that waits. Null for an unknown id. */
export const venue = query({
  args: { organizerId: v.string(), now: v.number() }, // from the URL: an unknown or malformed id gives null
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const id = ctx.db.normalizeId('organizers', args.organizerId);
    const o = id ? await ctx.db.get(id) : null;
    if (!o) return null;
    const { now } = args;
    // shortcut: 200 members, the newest 1000 events, 50 deals per place, 200 series; older rows beyond that are not seen
    // (the "event" date in the timeline then shows the oldest of those 1000).
    const [{ stage, places, deals, waiting }, members, events, series, thread, soon] = await Promise.all([
      venueStage(ctx, o, now),
      ctx.db
        .query('memberships')
        .withIndex('by_organizer', (q) => q.eq('organizerId', o._id))
        .take(200),
      ctx.db
        .query('events')
        .withIndex('by_organizer_start', (q) => q.eq('organizerId', o._id))
        .order('desc')
        .filter((q) => q.eq(q.field('binnedAt'), undefined))
        .take(1000),
      ctx.db
        .query('eventSeries')
        .withIndex('by_organizer', (q) => q.eq('organizerId', o._id))
        .filter((q) => q.eq(q.field('binnedAt'), undefined))
        .take(200),
      ctx.db
        .query('threads')
        .withIndex('by_organizer', (q) => q.eq('organizerId', o._id))
        .first(),
      // The programme's own read: what is still to come, however many events lie behind it. A day back for what runs now.
      ctx.db
        .query('events')
        .withIndex('by_organizer_start', (q) => q.eq('organizerId', o._id).gte('startsAt', now - DAY))
        .filter((q) => q.eq(q.field('binnedAt'), undefined))
        .take(100),
    ]);
    const last = thread
      ? await ctx.db
          .query('messages')
          .withIndex('by_thread', (q) => q.eq('threadId', thread._id))
          .order('desc')
          .first()
      : null;
    const pending = <T extends { review?: string }>(rows: T[]) => rows.filter((r) => r.review === 'pending');
    const review: Reviewable[] = [
      ...pending(events).map((e) => ({ kind: 'event' as const, id: e._id, title: e.title })),
      ...pending(deals).map((d) => ({ kind: 'deal' as const, id: d._id, title: d.title })),
      ...pending(series).map((s) => ({ kind: 'series' as const, id: s._id, title: s.title })),
    ];
    const first = (rows: { _creationTime: number }[]) => (rows.length > 0 ? Math.min(...rows.map((r) => r._creationTime)) : undefined);
    const published = places.filter((p) => p.status === 'published');
    const trust = trustOf(o);
    const unread = thread?.adminUnread ?? 0;
    const ids = <T extends { _id: string }>(rows: T[], keep: (r: T) => boolean) => rows.filter(keep).map((r) => r._id as T['_id']);
    const at = stageAtOf(o);
    return {
      _id: o._id,
      cityId: o.cityId,
      name: o.name,
      contactName: o.contactName,
      contact: o.contact,
      note: o.note ?? null,
      status: o.status,
      trust,
      trustSet: o.trust !== undefined || o.trusted !== undefined, // false = by the approvals rule (TRUST_AFTER)
      approvedCount: o.approvedCount,
      trustAfter: TRUST_AFTER,
      since: o._creationTime,
      stage,
      stageAt: at,
      stuckDays: daysSince(now, at),
      waitingOn: waitingOn(stage, waiting, unread),
      image: places[0] ? (await imageFor(ctx, places[0])).image : null,
      journey: journeyOf(o, places, events.length > 0, deals.length > 0),
      // What can be approved as it is, and everything that waits for a decision (name changes and awareness claims too).
      review,
      waiting: review.length + places.filter((p) => p.pendingChange).length + places.filter((p) => p.awarenessPending).length + events.filter((e) => e.awarenessPending).length,
      // "Programm": what is still to come, and every deal.
      program: {
        events: soon
          .filter((e) => endOf(e) >= now && e.status !== 'cancelled')
          .slice(0, 50)
          .map((e) => ({ _id: e._id, title: e.title, startsAt: e.startsAt, status: e.status, publishAt: e.publishAt ?? null, review: e.review ?? null, unseen: !!e.unseen })),
        deals: deals.map((d) => ({ _id: d._id, title: d.title, status: d.status, publishAt: d.publishAt ?? null, review: d.review ?? null, placeName: places.find((p) => p._id === d.placeId)?.name ?? null })),
      },
      // The end of the conversation, for the overview ("Antworten" is one tap away).
      lastMessage: last && last.from !== 'system' ? { body: last.body, from: last.from, at: last._creationTime } : null,
      // The journey as the venue sees it (src/screens/manage/home.tsx Journey), with a date where one can be told.
      timeline: [
        { key: 'accepted', done: true, at: o._creationTime },
        { key: 'profile', done: places.length > 0 && places.every((p) => placeGaps(p).length === 0) },
        { key: 'visible', done: published.length > 0, at: first(published) },
        { key: 'event', done: events.length > 0, at: first(events) },
        { key: 'deal', done: deals.length > 0, at: first(deals) },
        { key: 'trusted', done: trust !== 'new' },
      ] as { key: 'accepted' | 'profile' | 'visible' | 'event' | 'deal' | 'trusted'; done: boolean; at?: number }[],
      places: places.map(placeBrief),
      members: await Promise.all(
        members.map(async (m) => ({
          membershipId: m._id,
          userId: m.userId,
          name: (await ctx.db.get(m.userId))?.name ?? null,
          role: m.role,
          // Only magic-link accounts have an address we can mail; Apple and Google ones get push only.
          hasEmail: !!(await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, { userId: m.userId })),
          ways: await waysOf(ctx, m.userId),
        })),
      ),
      invites: await Promise.all(
        (await openInvites(ctx, o._id, now)).map(async (i) => {
          const seat = members.find((m) => m._id === i.replaces);
          return { id: i._id, role: i.role, expiresAt: i.expiresAt, token: i.token, replaces: i.replaces ? ((seat && (await ctx.db.get(seat.userId))?.name) ?? '') : null };
        }),
      ),
      liveEvents: events.filter((e) => e.status === 'published' && !e.review && endOf(e) >= now).length,
      activeDeals: deals.filter((d) => d.status === 'active' && !d.review).length,
      threadId: thread?._id ?? null,
      unread,
      // What waits, as ids: the UI shows them with the inbox's cards.
      waitingItems: {
        events: ids(events, (e) => e.review === 'pending'),
        deals: ids(deals, (d) => d.review === 'pending'),
        series: ids(series, (s) => s.review === 'pending'),
        placeChanges: ids(places, (p) => !!p.pendingChange),
        awareness: [...ids(places, (p) => !!p.awarenessPending), ...ids(events, (e) => !!e.awarenessPending)] as string[],
        unseen: { events: ids(events, (e) => !!e.unseen), deals: ids(deals, (d) => !!d.unseen), series: ids(series, (s) => !!s.unseen) },
      },
    };
  },
});

/**
 * Gives a listed Place to an account, or back to the editorial (`organizerId: null`), with its events, series and deals
 * (lib/handPlace.ts). Also from one account to another: a change of owner, or a slip put right. Nobody is told.
 */
export const assignPlace = mutation({
  args: { placeId: v.id('places'), organizerId: v.union(v.id('organizers'), v.null()) },
  handler: async (ctx, { placeId, organizerId }) => {
    const user = await requireAdmin(ctx);
    const place = await ctx.db.get(placeId);
    if (!place) throw new ConvexError('no place');
    const to = organizerId ?? (await ensureHouseOf(ctx, place.cityId));
    await assign(ctx, user, place, to);
  },
});

async function assign(ctx: MutationCtx, user: Doc<'users'>, place: Doc<'places'>, organizerId: Id<'organizers'>) {
  const to = await ctx.db.get(organizerId);
  if (!to) throw new ConvexError('no organizer');
  if (to.cityId !== place.cityId) throw new ConvexError('bad place');
  if (to.status !== 'active') throw new ConvexError('bad status');
  if (place.organizerId === to._id) return;
  const from = place.organizerId ? await ctx.db.get(place.organizerId) : null;
  await handPlace(ctx, place, to._id);
  const row = { target: place._id, detail: `${from?.name ?? '–'} > ${to.name}` };
  await audit(ctx, { user }, 'admin.place.assign', { organizerId: to._id, ...row });
  // In the history of the account that lost it too.
  if (from) await audit(ctx, { user }, 'admin.place.assign', { organizerId: from._id, ...row });
}

/** A venue without a join request. The returned token is a single-use owner invite (7 days) for /invite/<token>. `placeId`: a listed Place that becomes its own. */
export const createOrganizer = mutation({
  args: { name: v.string(), contactName: v.string(), contact: v.string(), placeId: v.optional(v.id('places')), ...cityArgs },
  handler: async (ctx, args) => {
    const user = await requireAdmin(ctx);
    const place = args.placeId ? await ctx.db.get(args.placeId) : null;
    if (args.placeId && !place) throw new ConvexError('no place');
    const city = await cityOf(ctx, place ?? args);
    const organizerId = await ctx.db.insert('organizers', {
      cityId: city._id,
      ...(organizerText(args) as { name: string; contactName: string; contact: string }), // all three required args
      approvedCount: 0,
      status: 'active',
    });
    // Same row as team.createInvite writes. team.acceptInvite takes it while its creator is an owner or an admin.
    const inviteToken = newShareToken();
    await ctx.db.insert('invites', { token: inviteToken, organizerId, role: 'owner', createdBy: user._id, expiresAt: Date.now() + INVITE_TTL });
    await audit(ctx, { user }, 'admin.organizer.create', { organizerId, target: organizerId });
    if (place) await assign(ctx, user, place, organizerId);
    return { organizerId, inviteToken };
  },
});

export const updateOrganizer = mutation({
  args: {
    organizerId: v.id('organizers'),
    name: v.optional(v.string()),
    contactName: v.optional(v.string()),
    contact: v.optional(v.string()),
    note: v.optional(v.string()), // '' removes it
  },
  handler: async (ctx, { organizerId, ...args }) => {
    const user = await requireAdmin(ctx);
    if (!(await ctx.db.get(organizerId))) throw new ConvexError('no organizer');
    const note = args.note?.trim();
    if (note && note.length > 1000) throw new ConvexError('bad note');
    // patch() deletes fields passed as undefined, so only include what was sent
    const patch = {
      ...organizerText(args),
      ...(note !== undefined && { note: note || undefined }),
    };
    await ctx.db.patch(organizerId, patch);
    await audit(ctx, { user }, 'admin.organizer.update', {
      organizerId,
      target: organizerId,
      detail: Object.keys(patch).join(','),
    });
  },
});

// --- Users ("Nutzer") ---

/** An account as the list and its own panel show it. */
async function userOut(ctx: QueryCtx, u: Doc<'users'>) {
  const memberships = await ctx.db
    .query('memberships')
    .withIndex('by_user', (q) => q.eq('userId', u._id))
    .take(50);
  return {
    _id: u._id,
    _creationTime: u._creationTime,
    name: u.name ?? null,
    isAdmin: u.isAdmin ?? false,
    bannedAt: u.bannedAt ?? null,
    banFull: u.banFull ?? false,
    // Verified email of the magic-link sign-in; null for accounts that only ever used Apple or Google.
    email: await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, { userId: u._id }),
    memberships: await Promise.all(
      memberships.map(async (m) => ({
        organizerId: m.organizerId,
        organizerName: (await ctx.db.get(m.organizerId))?.name ?? null,
        role: m.role,
      })),
    ),
  };
}

/** One account, wherever it was opened from. Null for an unknown id. */
export const user = query({
  args: { userId: v.string() },
  handler: async (ctx, { userId }) => {
    await requireAdmin(ctx);
    const id = ctx.db.normalizeId('users', userId);
    const u = id && (await ctx.db.get(id));
    return u ? { ...(await userOut(ctx, u)), ways: await waysOf(ctx, u._id) } : null;
  },
});

/** One deal with everything a guest sees of it. Null for an unknown id. */
export const deal = query({
  args: { dealId: v.string() },
  handler: async (ctx, { dealId }) => {
    await requireAdmin(ctx);
    const id = ctx.db.normalizeId('deals', dealId);
    const d = id && (await ctx.db.get(id));
    return d ? dealOut(cached(ctx), d) : null;
  },
});

/** One series with everything a guest sees of it. Null for an unknown id. */
export const oneSeries = query({
  args: { seriesId: v.string() },
  handler: async (ctx, { seriesId }) => {
    await requireAdmin(ctx);
    const id = ctx.db.normalizeId('eventSeries', seriesId);
    const s = id && (await ctx.db.get(id));
    return s ? seriesOut(cached(ctx), s) : null;
  },
});

export const users = query({
  args: { search: v.optional(v.string()) },
  handler: async (ctx, { search }) => {
    await requireAdmin(ctx);
    // A whole address finds its account (as it signed in with it); a part of one does not.
    if (search?.includes('@')) {
      const rows = await ctx.db.query('signIns').withIndex('by_email', (q) => q.eq('emailKey', emailKey(search))).take(5);
      const found = await Promise.all([...new Set(rows.map((r) => r.userId))].map((id) => ctx.db.get(id)));
      return Promise.all(found.filter((u) => u !== null).map((u) => userOut(ctx, u)));
    }
    // shortcut: name search over the newest 1000 users, 50 rows out.
    const all = await ctx.db.query('users').order('desc').take(1000);
    return Promise.all(
      all
        .filter((u) => matches(search, u.name))
        .slice(0, 50)
        .map((u) => userOut(ctx, u)),
    );
  },
});

/**
 * Admin flag from the dashboard (the first admin still comes from `npx convex run users:setAdmin`).
 * Nobody removes their own flag, so the caller always stays: the last admin can't be removed.
 */
export const setAdmin = mutation({
  args: { userId: v.id('users'), isAdmin: v.boolean() },
  handler: async (ctx, { userId, isAdmin }) => {
    const user = await requireAdmin(ctx);
    if (userId === user._id && !isAdmin) throw new ConvexError('own admin flag');
    if (!(await ctx.db.get(userId))) throw new ConvexError('no user');
    await ctx.db.patch(userId, { isAdmin });
    await audit(ctx, { user }, 'admin.user.admin', { target: userId, detail: String(isAdmin) });
  },
});

/**
 * Bans an account (docs/tech/SECURITY.md): it, its devices and its emails. `full`: the app is blocked on its devices and
 * it is signed out; otherwise only its account functions are off. Its Apple/Google accounts follow at its next sign-in
 * (users.onSignIn). Admins are not banned: take the flag away first. Banning a banned account again can make it full.
 */
export const banUser = mutation({
  args: { userId: v.id('users'), reason: v.string(), full: v.boolean() },
  handler: async (ctx, { userId, reason, full }) => {
    const user = await requireAdmin(ctx);
    const target = await ctx.db.get(userId);
    if (!target) throw new ConvexError('no user');
    if (target.isAdmin) throw new ConvexError('is admin');
    const why = text(reason, 2, 300, 'bad reason');
    await ban(ctx, userId, why, user._id, true, full);
    await audit(ctx, { user }, 'admin.user.ban', { target: userId, detail: `${full ? 'full' : 'account'}: ${why}` });
  },
});

/** Lifts a ban, and every device, email and sign-in ban it spread to. */
export const unbanUser = mutation({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    const user = await requireAdmin(ctx);
    if (!(await ctx.db.get(userId))) throw new ConvexError('no user');
    await unban(ctx, userId);
    await audit(ctx, { user }, 'admin.user.unban', { target: userId });
  },
});

/** "Ich komm nicht rein": mails the account how it signs in (there is no password), to the address it proved itself. */
export const mailSignInHelp = mutation({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    const user = await requireAdmin(ctx);
    const target = await ctx.db.get(userId);
    if (!target) throw new ConvexError('no user');
    const email = await mailOf(ctx, userId);
    if (!email) throw new ConvexError('no email');
    const { subject, mail } = signInHelpMail(await waysOf(ctx, userId), `${env.SITE_URL}/welcome`, langOf(target.lang));
    await mailTo(ctx, 'help', email, subject, mail);
    await audit(ctx, { user }, 'admin.user.help', { target: userId });
  },
});

/** Signs an account out on every device: a lost phone, a shared tablet. It can sign in again at once. */
export const signOutUser = mutation({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    const user = await requireAdmin(ctx);
    if (!(await ctx.db.get(userId))) throw new ConvexError('no user');
    await revokeAllSessions(ctx, userId);
    await audit(ctx, { user }, 'admin.user.signOut', { target: userId });
  },
});

/** Deletes another user's account (same steps as users.deleteAccount). Throws 'last owner' while a venue depends on them. */
export const deleteUser = mutation({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) => {
    const user = await requireAdmin(ctx);
    const target = await ctx.db.get(userId);
    if (!target) throw new ConvexError('no user');
    if (userId === user._id) throw new ConvexError('own account'); // that is users.deleteAccount
    if (target.isAdmin) throw new ConvexError('is admin'); // take the flag away first
    await removeUser(ctx, userId);
    await audit(ctx, { user }, 'admin.user.delete', { target: userId });
  },
});
