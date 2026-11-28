// Admin content tools (docs/tech/MANAGE.md "Rework v2"): overview, lists across all venues, organizers, users, house organizer.
// The review queue and the single-item actions live in convex/admin.ts.
import { ConvexError, v } from 'convex/values';

import { components } from './_generated/api';
import type { Doc, Id, TableNames } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import { allPlaces, EVENT_STATUSES, STALE_AFTER } from './admin';
import { townIdFor } from './cities';
import { awarenessQueue } from './awareness';
import { audit, ensureHouse as ensureHouseOf, houseOf, isTrusted, requireAdmin } from './lib/access';
import { banUser as ban, unbanUser as unban } from './lib/bans';
import { dealAgeMin } from './lib/age';
import { cleanImageUrl, imageFor } from './lib/images';
import { activated, dealCap } from './lib/redeem';
import { checkCoords, checkPriceLevel, checkSite, labels, text } from './lib/manage';
import { newShareToken } from './lib/plan';
import { fromWallClock, wallClock } from './lib/time';
import { mirrorImages } from './mirror';
import { entrance } from './schema';
import { findStockPhoto } from './stock';
import { removeUser } from './users';

const DAY = 86_400_000;
const ROWS = 200; // rows one list returns
const INVITE_TTL = 7 * DAY; // same as convex/team.ts
const setting = v.union(v.literal('indoor'), v.literal('outdoor'), v.literal('mixed'));
const reviewState = v.union(v.literal('pending'), v.literal('rejected'));
const cityArgs = { cityId: v.optional(v.id('cities')), citySlug: v.optional(v.string()) };

/** The city by id or slug; neither is an error (no silent default region). */
async function cityOf(ctx: QueryCtx, { cityId, citySlug }: { cityId?: Id<'cities'>; citySlug?: string }) {
  const city = cityId
    ? await ctx.db.get(cityId)
    : citySlug
      ? await ctx.db
          .query('cities')
          .withIndex('by_slug', (q) => q.eq('slug', citySlug))
          .unique()
      : null;
  if (!city) throw new ConvexError('no city');
  return city;
}

/** `get` that reads each document once per function run (rows of one list share places and organizers). */
function cached(ctx: QueryCtx) {
  const cache = new Map<string, Promise<unknown>>();
  return <T extends TableNames>(id: Id<T> | undefined | null) => {
    if (!id) return Promise.resolve(null);
    if (!cache.has(id)) cache.set(id, ctx.db.get(id));
    return cache.get(id) as Promise<Doc<T> | null>;
  };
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
        .withIndex('by_city', (q) => q.eq('cityId', city._id))
        .take(SCAN)
    ).filter((p) => !p.organizerId);
    // shortcut: looks at the first 1000 places and the 1000 oldest events per status (no index on a missing organizerId);
    // rows behind that window are never seen. Page with a cursor when a city passes 1000 events in one status.
    const events: Doc<'events'>[] = [];
    for (const status of EVENT_STATUSES) {
      const rows = await ctx.db
        .query('events')
        .withIndex('by_city_status_start', (q) => q.eq('cityId', city._id).eq('status', status))
        .take(SCAN);
      events.push(...rows.filter((e) => !e.organizerId));
    }
    await Promise.all([...places.slice(0, BATCH), ...events.slice(0, BATCH)].map((doc) => ctx.db.patch(doc._id, { organizerId })));
    const counts = { places: Math.min(places.length, BATCH), events: Math.min(events.length, BATCH) };
    await audit(ctx, { user }, 'admin.house.adopt', { organizerId, detail: `${counts.places} places, ${counts.events} events` });
    return { ...counts, more: places.length > BATCH || events.length > BATCH };
  },
});

// --- Overview ---

/** "Übersicht": open work, feed coverage of the next 7 days, raw numbers. `now` comes from the client (cacheable). */
export const overview = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    // shortcut: every number is a bounded read (limits below) and stops growing at its limit; fine for one city and a few
    // thousand rows. Keep counters in a table when a number gets near its limit.
    const [requests, events, deals, activeSeries, places, cities, users, organizers, allDeals, plans, redemptions] = await Promise.all([
      ctx.db
        .query('requests')
        .withIndex('by_status', (q) => q.eq('status', 'pending'))
        .take(200),
      ctx.db
        .query('events')
        .withIndex('by_review', (q) => q.eq('review', 'pending'))
        .take(200),
      ctx.db
        .query('deals')
        .withIndex('by_review', (q) => q.eq('review', 'pending'))
        .take(200),
      ctx.db
        .query('eventSeries')
        .withIndex('by_status', (q) => q.eq('status', 'active'))
        .take(500),
      allPlaces(ctx), // 1000 per city
      ctx.db.query('cities').collect(),
      ctx.db.query('users').take(2000),
      ctx.db.query('organizers').take(500),
      ctx.db.query('deals').take(1000),
      ctx.db
        .query('plans')
        .withIndex('by_creation_time', (q) => q.gte('_creationTime', now - 7 * DAY))
        .take(1000),
      ctx.db
        .query('redemptions')
        .withIndex('by_creation_time', (q) => q.gte('_creationTime', now - 7 * DAY))
        .take(1000),
    ]);

    let publishedEvents = 0;
    const coverage = await Promise.all(
      cities.map(async (city) => {
        const w = wallClock(now, city.timezone);
        // City-local calendar days: today 00:00 up to 7 days later.
        const starts = Array.from({ length: 8 }, (_, i) => fromWallClock(w.y, w.m, w.d + i, 0, city.timezone));
        const published = await ctx.db
          .query('events')
          .withIndex('by_city_status_start', (q) => q.eq('cityId', city._id).eq('status', 'published'))
          .take(2000);
        publishedEvents += published.length;
        return {
          cityId: city._id,
          cityName: city.name,
          citySlug: city.slug,
          days: starts.slice(0, 7).map((from, i) => {
            const day = wallClock(from, city.timezone);
            return {
              date: `${day.y}-${String(day.m).padStart(2, '0')}-${String(day.d).padStart(2, '0')}`,
              from,
              count: published.filter((e) => e.startsAt >= from && e.startsAt < starts[i + 1]).length,
            };
          }),
        };
      }),
    );

    return {
      open: {
        requests: requests.length,
        events: events.length,
        deals: deals.length,
        series: activeSeries.filter((s) => s.review === 'pending').length,
        placeChanges: places.filter((p) => p.pendingChange).length,
        awareness: (await awarenessQueue(ctx, places)).length,
        stalePlaces: places.filter((p) => p.status === 'published' && p.verifiedAt < now - STALE_AFTER).length,
      },
      coverage,
      numbers: {
        users: users.length,
        organizers: organizers.length,
        places: places.length,
        publishedEvents, // all published events, past ones included
        activeDeals: allDeals.filter((d) => d.status === 'active').length,
        plans7d: plans.length,
        redemptions7d: redemptions.filter(activated).length,
      },
    };
  },
});

// --- Lists across all venues ("Inhalte") ---
// shortcut (all four): bounded reads, then name search and filters in memory, 200 rows out. Fine for one city;
// add search indexes and pagination when a table passes its read limit.

export const places = query({
  args: {
    search: v.optional(v.string()),
    filter: v.optional(
      v.object({
        status: v.optional(v.union(v.literal('published'), v.literal('hidden'))),
        organizerId: v.optional(v.id('organizers')),
        noImage: v.optional(v.boolean()), // true = places without a picture of their own
        stale: v.optional(v.boolean()), // true = published and not checked for 30 days (needs `now`)
        review: v.optional(v.boolean()), // true = a name/address change waits
      }),
    ),
    now: v.optional(v.number()),
  },
  handler: async (ctx, { search, filter = {}, now }) => {
    await requireAdmin(ctx);
    const organizerId = filter.organizerId;
    const all = organizerId
      ? await ctx.db
          .query('places')
          .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
          .take(1000)
      : await allPlaces(ctx);
    const isStale = (p: Doc<'places'>) => now !== undefined && p.status === 'published' && p.verifiedAt < now - STALE_AFTER;
    const get = cached(ctx);
    return Promise.all(
      all
        .filter(
          (p) =>
            matches(search, p.name, p.address) &&
            (!filter.status || p.status === filter.status) &&
            (!filter.noImage || !hasOwnImage(p)) &&
            (!filter.stale || isStale(p)) &&
            (!filter.review || !!p.pendingChange),
        )
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, ROWS)
        .map(async (p) => {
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
            status: p.status,
            tier: p.tier ?? 'normal',
            hype: p.hype ?? null,
            hypeOverride: p.hypeOverride ?? null,
            verifiedAt: p.verifiedAt,
            stale: isStale(p),
            pendingChange: p.pendingChange ?? null,
            reviewNote: p.reviewNote ?? null,
            ...(await imageFor(ctx, p)),
            imageUrl: p.imageUrl ?? null,
            organizerId: p.organizerId ?? null,
            organizerName: organizer?.name ?? null,
            isHouse: organizer?.isHouse ?? false,
          };
        }),
    );
  },
});

export const events = query({
  args: {
    search: v.optional(v.string()),
    filter: v.optional(
      v.object({
        status: v.optional(v.union(v.literal('draft'), v.literal('published'), v.literal('cancelled'), v.literal('hidden'))),
        organizerId: v.optional(v.id('organizers')),
        noImage: v.optional(v.boolean()), // true = no picture of its own (it may still inherit its place's)
        review: v.optional(reviewState),
      }),
    ),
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
            matches(search, e.title, place?.name) &&
            (!filter.status || e.status === filter.status) &&
            (!filter.noImage || !hasOwnImage(e)) &&
            (!filter.review || e.review === filter.review),
        )
        .sort((a, b) => (upcoming ? a.e.startsAt - b.e.startsAt : b.e.startsAt - a.e.startsAt))
        .slice(0, ROWS)
        .map(async ({ e, place }) => ({
          _id: e._id,
          cityId: e.cityId,
          title: e.title,
          startsAt: e.startsAt,
          endsAt: e.endsAt ?? null,
          categories: e.categories,
          setting: e.setting,
          isFree: e.isFree,
          priceMin: e.priceMin ?? null,
          priceMax: e.priceMax ?? null,
          ageMin: e.ageMin ?? null,
          ageMax: e.ageMax ?? null,
          ticketUrl: e.ticketUrl ?? null,
          source: e.source,
          status: e.status,
          review: e.review ?? null,
          reviewNote: e.reviewNote ?? null,
          seriesId: e.seriesId ?? null,
          ...(await imageFor(ctx, e, place)),
          placeId: e.placeId ?? null,
          placeName: place?.name ?? null,
          organizerId: e.organizerId ?? null,
          organizerName: (await get(e.organizerId))?.name ?? null,
        })),
    );
  },
});

export const deals = query({
  args: {
    search: v.optional(v.string()),
    filter: v.optional(
      v.object({
        status: v.optional(v.union(v.literal('draft'), v.literal('active'), v.literal('paused'))),
        organizerId: v.optional(v.id('organizers')),
        review: v.optional(reviewState),
      }),
    ),
  },
  handler: async (ctx, { search, filter = {} }) => {
    await requireAdmin(ctx);
    const all = await ctx.db.query('deals').order('desc').take(1000); // newest 1000
    const get = cached(ctx);
    const joined = await Promise.all(all.map(async (d) => ({ d, place: await get(d.placeId) })));
    return Promise.all(
      joined
        .filter(
          ({ d, place }) =>
            matches(search, d.title, place?.name) &&
            (!filter.status || d.status === filter.status) &&
            (!filter.organizerId || place?.organizerId === filter.organizerId) &&
            (!filter.review || d.review === filter.review),
        )
        .slice(0, ROWS)
        .map(async ({ d, place }) => ({
          _id: d._id,
          title: d.title,
          description: d.description ?? null,
          validWeekdays: d.validWeekdays,
          validFromTime: d.validFromTime ?? null,
          validToTime: d.validToTime ?? null,
          validFromDate: d.validFromDate ?? null,
          validToDate: d.validToDate ?? null,
          cap: dealCap(d) ?? null,
          ageMin: dealAgeMin(d) ?? null,
          titleAlcoholFree: d.titleAlcoholFree ?? null,
          tiers: d.tiers,
          status: d.status,
          review: d.review ?? null,
          reviewNote: d.reviewNote ?? null,
          placeId: d.placeId,
          placeName: place?.name ?? null,
          organizerId: place?.organizerId ?? null,
          organizerName: (await get(place?.organizerId))?.name ?? null,
        })),
    );
  },
});

export const series = query({
  args: {
    search: v.optional(v.string()),
    filter: v.optional(
      v.object({
        status: v.optional(v.union(v.literal('active'), v.literal('ended'))),
        organizerId: v.optional(v.id('organizers')),
        review: v.optional(reviewState),
      }),
    ),
  },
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
            matches(search, s.title, place?.name) && (!filter.status || s.status === filter.status) && (!filter.review || s.review === filter.review),
        )
        .slice(0, ROWS)
        .map(async ({ s, place }) => ({
          _id: s._id,
          cityId: s.cityId,
          title: s.title,
          categories: s.categories,
          setting: s.setting,
          isFree: s.isFree,
          priceMin: s.priceMin ?? null,
          priceMax: s.priceMax ?? null,
          ageMin: s.ageMin ?? null,
          ageMax: s.ageMax ?? null,
          startTime: s.startTime,
          durationMin: s.durationMin ?? null,
          freq: s.freq,
          weekday: s.weekday,
          nth: s.nth ?? null,
          startsOn: s.startsOn,
          endsOn: s.endsOn ?? null,
          status: s.status,
          review: s.review ?? null,
          reviewNote: s.reviewNote ?? null,
          placeId: s.placeId ?? null,
          placeName: place?.name ?? null,
          organizerId: s.organizerId,
          organizerName: (await get(s.organizerId))?.name ?? null,
        })),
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
    setting: v.optional(setting), // default 'indoor'
    priceLevel: v.optional(v.number()), // default 2
    tags: v.optional(v.array(v.string())),
    imageUrl: v.optional(v.string()), // uploads: the venue form (manage.updatePlace) afterwards
    status: v.optional(v.union(v.literal('published'), v.literal('hidden'))), // default 'published'
  },
  handler: async (ctx, args) => {
    const user = await requireAdmin(ctx);
    const organizer = await ctx.db.get(args.organizerId);
    if (!organizer) throw new ConvexError('no organizer');
    checkCoords(args.lat, args.lng);
    const imageUrl = cleanImageUrl(args.imageUrl);
    if (args.imageUrl?.trim() && !imageUrl) throw new ConvexError('bad image');
    const address = text(args.address, 5, 200, 'bad address');
    const placeId = await ctx.db.insert('places', {
      cityId: organizer.cityId,
      organizerId: organizer._id,
      name: text(args.name, 2, 80, 'bad name'),
      address,
      townId: await townIdFor(ctx, organizer.cityId, address),
      lat: args.lat,
      lng: args.lng,
      ...checkSite(args, args.radiusM, args.entrances),
      categories: labels(args.categories, 10, 'bad categories'),
      setting: args.setting ?? 'indoor',
      priceLevel: checkPriceLevel(args.priceLevel ?? 2),
      tags: labels(args.tags ?? [], 20, 'bad tags'),
      imageUrl,
      verifiedAt: Date.now(),
      status: args.status ?? 'published',
    });
    await findStockPhoto(ctx, [{ table: 'places', id: placeId }]);
    await mirrorImages(ctx, [{ table: 'places', id: placeId }]);
    await audit(ctx, { user }, 'admin.place.create', { organizerId: organizer._id, target: placeId });
    return placeId;
  },
});

// --- Organizers ("Venues") ---

export const organizer = query({
  args: { organizerId: v.string() }, // from the URL: an unknown or malformed id gives null
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const organizerId = ctx.db.normalizeId('organizers', args.organizerId);
    const o = organizerId ? await ctx.db.get(organizerId) : null;
    if (!o) return null;
    // shortcut: 200 members, 100 places, counts stop at 1000 events / 50 deals per place / 200 series
    const [members, ownPlaces, ownEvents, ownSeries] = await Promise.all([
      ctx.db
        .query('memberships')
        .withIndex('by_organizer', (q) => q.eq('organizerId', o._id))
        .take(200),
      ctx.db
        .query('places')
        .withIndex('by_organizer', (q) => q.eq('organizerId', o._id))
        .take(100),
      ctx.db
        .query('events')
        .withIndex('by_organizer_start', (q) => q.eq('organizerId', o._id))
        .take(1000),
      ctx.db
        .query('eventSeries')
        .withIndex('by_organizer', (q) => q.eq('organizerId', o._id))
        .take(200),
    ]);
    const dealCounts = await Promise.all(
      ownPlaces.map(
        async (p) =>
          (
            await ctx.db
              .query('deals')
              .withIndex('by_place_status', (q) => q.eq('placeId', p._id))
              .take(50)
          ).length,
      ),
    );
    return {
      _id: o._id,
      cityId: o.cityId,
      name: o.name,
      contactName: o.contactName,
      contact: o.contact,
      status: o.status,
      isHouse: o.isHouse ?? false,
      note: o.note ?? null,
      approvedCount: o.approvedCount,
      trusted: isTrusted(o), // what applies
      trustedOverride: o.trusted ?? null, // what the admin set; null = the 3-approvals rule
      members: await Promise.all(
        members.map(async (m) => ({
          membershipId: m._id,
          userId: m.userId,
          name: (await ctx.db.get(m.userId))?.name ?? null,
          role: m.role,
        })),
      ),
      places: ownPlaces.map((p) => ({ _id: p._id, name: p.name, address: p.address, status: p.status })),
      eventCount: ownEvents.length,
      dealCount: dealCounts.reduce((a, b) => a + b, 0),
      seriesCount: ownSeries.length,
    };
  },
});

/** A venue without a join request. The returned token is a single-use owner invite (7 days) for /invite/<token>. */
export const createOrganizer = mutation({
  args: { name: v.string(), contactName: v.string(), contact: v.string(), ...cityArgs },
  handler: async (ctx, args) => {
    const user = await requireAdmin(ctx);
    const city = await cityOf(ctx, args);
    const organizerId = await ctx.db.insert('organizers', {
      cityId: city._id,
      name: text(args.name, 2, 80, 'bad venue name'),
      contactName: text(args.contactName, 2, 80, 'bad contact name'),
      contact: text(args.contact, 3, 120, 'bad contact'),
      approvedCount: 0,
      status: 'active',
    });
    // Same row as team.createInvite writes. team.acceptInvite takes it while its creator is an owner or an admin.
    const inviteToken = newShareToken();
    await ctx.db.insert('invites', { token: inviteToken, organizerId, role: 'owner', createdBy: user._id, expiresAt: Date.now() + INVITE_TTL });
    await audit(ctx, { user }, 'admin.organizer.create', { organizerId, target: organizerId });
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
    trusted: v.optional(v.union(v.boolean(), v.null())), // null = back to the 3-approvals rule
  },
  handler: async (ctx, { organizerId, ...args }) => {
    const user = await requireAdmin(ctx);
    if (!(await ctx.db.get(organizerId))) throw new ConvexError('no organizer');
    const note = args.note?.trim();
    if (note && note.length > 1000) throw new ConvexError('bad note');
    // patch() deletes fields passed as undefined, so only include what was sent
    const patch = {
      ...(args.name !== undefined && { name: text(args.name, 2, 80, 'bad venue name') }),
      ...(args.contactName !== undefined && { contactName: text(args.contactName, 2, 80, 'bad contact name') }),
      ...(args.contact !== undefined && { contact: text(args.contact, 3, 120, 'bad contact') }),
      ...(note !== undefined && { note: note || undefined }),
      ...(args.trusted !== undefined && { trusted: args.trusted ?? undefined }),
    };
    await ctx.db.patch(organizerId, patch);
    await audit(ctx, { user }, 'admin.organizer.update', {
      organizerId,
      target: organizerId,
      detail: Object.keys(patch).join(',') + (args.trusted !== undefined ? `; trusted=${args.trusted}` : ''),
    });
  },
});

// --- Users ("Nutzer") ---

export const users = query({
  args: { search: v.optional(v.string()) },
  handler: async (ctx, { search }) => {
    await requireAdmin(ctx);
    // shortcut: name search over the newest 1000 users, 50 rows out. Emails live in the auth component and are read
    // only for those 50 rows, so searching by email is not possible here; add a lookup when admins need it.
    const all = await ctx.db.query('users').order('desc').take(1000);
    return Promise.all(
      all
        .filter((u) => matches(search, u.name))
        .slice(0, 50)
        .map(async (u) => {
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
        }),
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
