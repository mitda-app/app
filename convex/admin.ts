// Admin side of the venue dashboard (docs/tech/MANAGE.md): review queue, requests, organizers, stale content.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { announce } from './follows';
import { awarenessQueue } from './awareness';
import { eventChanged } from './changes';
import { audit, claimable, countApproval, isTrusted, requireAdmin } from './lib/access';
import { dealAgeMin } from './lib/age';
import { cached } from './lib/cache';
import { cleanImageUrl, imageFor } from './lib/images';
import { checkCoords, checkPriceLevel, checkReason, checkSite, labels, text } from './lib/manage';
import { notifyOrganizer, notifyUser } from './lib/notify';
import { entrance, hypeOverride, setting, tier } from './schema';
import { mirrorImages } from './mirror';
import { findStockPhoto } from './stock';
import { townIdFor } from './cities';
import { dealCap } from './lib/redeem';
import { env } from './lib/env';
import { newShareToken } from './lib/plan';
import { FORGET_AFTER } from './requests';
import { mailTo } from './lib/send';
import { sameName } from './lib/requests';
import { DAY } from './lib/time';

// The owner invite of a public join request: longer than a team invite (7 days), a venue may read its mail late.
const OWNER_INVITE_TTL = 14 * DAY;

// Exported helpers are shared with convex/adminContent.ts.
export const STALE_AFTER = 30 * DAY;
export const EVENT_STATUSES = ['draft', 'published', 'cancelled', 'hidden'] as const;
type Get = ReturnType<typeof cached>;

// shortcut: reads up to 1000 places per city; only for lists that need every place (by name), the queues use indexes
export async function allPlaces(ctx: QueryCtx, cities?: Pick<Doc<'cities'>, '_id'>[]) {
  const perCity = await Promise.all(
    (cities ?? (await ctx.db.query('cities').collect())).map((city) =>
      ctx.db
        .query('places')
        .withIndex('by_city_status', (q) => q.eq('cityId', city._id))
        .take(1000),
    ),
  );
  return perCity.flat();
}

/** The city's events of every status, `n` per status (no index spans statuses). */
export async function cityEvents(ctx: QueryCtx, cityId: Id<'cities'>, n: number, order: 'asc' | 'desc' = 'asc') {
  const lists = await Promise.all(
    EVENT_STATUSES.map((status) =>
      ctx.db
        .query('events')
        .withIndex('by_city_status_start', (q) => q.eq('cityId', cityId).eq('status', status))
        .order(order)
        .take(n),
    ),
  );
  return lists.flat();
}

/** Places whose name/address change waits for an admin. */
export const pendingChanges = (ctx: QueryCtx, n: number) =>
  ctx.db
    .query('places')
    .withIndex('by_pending_change', (q) => q.gt('pendingChange', undefined))
    .take(n);

/** Published places nobody checked for STALE_AFTER, oldest first. */
export const stalePlaces = (ctx: QueryCtx, now: number, n: number) =>
  ctx.db
    .query('places')
    .withIndex('by_status_verified', (q) => q.eq('status', 'published').lt('verifiedAt', now - STALE_AFTER))
    .take(n);

/** What waits for review: join requests, events, deals and the active series (filter `review` yourself: no index). */
export const pendingQueue = (ctx: QueryCtx, n: number) =>
  Promise.all([
    ctx.db
      .query('requests')
      .withIndex('by_status', (q) => q.eq('status', 'pending'))
      .take(n),
    ctx.db
      .query('events')
      .withIndex('by_review', (q) => q.eq('review', 'pending'))
      .take(n),
    ctx.db
      .query('deals')
      .withIndex('by_review', (q) => q.eq('review', 'pending'))
      .take(n),
    // shortcut: scans up to 500 active series (no by_review index); add one when series pass a few hundred
    ctx.db
      .query('eventSeries')
      .withIndex('by_status', (q) => q.eq('status', 'active'))
      .take(500),
  ]);

const nameOf = async (get: Get, id: Id<'organizers'> | Id<'places'> | Id<'users'> | undefined) => (await get(id))?.name ?? null;

// Row shapes shared by the queue and the admin lists (convex/adminContent.ts).
export async function eventOut(ctx: QueryCtx, get: Get, e: Doc<'events'>) {
  const place = await get(e.placeId);
  return {
    _id: e._id,
    cityId: e.cityId,
    title: e.title,
    startsAt: e.startsAt,
    endsAt: e.endsAt ?? null,
    categories: e.categories,
    setting: e.setting,
    ...(await imageFor(ctx, e, place)), // image / noImage as in the feed
    isFree: e.isFree,
    priceMin: e.priceMin ?? null,
    priceMax: e.priceMax ?? null,
    ageMin: e.ageMin ?? null,
    ageMax: e.ageMax ?? null,
    ticketUrl: e.ticketUrl ?? null,
    source: e.source,
    sourceUrl: e.sourceUrl ?? null, // where the finder read it (docs/tech/FINDS.md)
    status: e.status,
    review: e.review ?? null,
    reviewNote: e.reviewNote ?? null,
    seriesId: e.seriesId ?? null,
    placeId: e.placeId ?? null,
    placeName: place?.name ?? null,
    organizerId: e.organizerId ?? null,
    organizerName: await nameOf(get, e.organizerId),
  };
}

export async function dealOut(get: Get, d: Doc<'deals'>) {
  const place = await get(d.placeId);
  return {
    _id: d._id,
    title: d.title,
    description: d.description ?? null,
    validWeekdays: d.validWeekdays,
    validFromTime: d.validFromTime ?? null,
    validToTime: d.validToTime ?? null,
    validFromDate: d.validFromDate ?? null,
    validToDate: d.validToDate ?? null,
    ageMin: dealAgeMin(d) ?? null,
    titleAlcoholFree: d.titleAlcoholFree ?? null,
    cap: dealCap(d) ?? null,
    perGuest: d.perGuest ?? null,
    rules: d.rules ?? [],
    finePrint: d.finePrint ?? null, // venue text: admins review it like the perks
    tiers: d.tiers,
    status: d.status,
    review: d.review ?? null,
    reviewNote: d.reviewNote ?? null,
    placeId: d.placeId,
    placeName: place?.name ?? null,
    organizerId: place?.organizerId ?? null,
    organizerName: await nameOf(get, place?.organizerId),
  };
}

export async function seriesOut(get: Get, s: Doc<'eventSeries'>) {
  return {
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
    placeName: await nameOf(get, s.placeId),
    organizerId: s.organizerId,
    organizerName: await nameOf(get, s.organizerId),
  };
}

/** A pasted picture link, cleaned; throws 'bad image' for one we can't use. */
export function imageLink(raw: string | undefined) {
  const imageUrl = cleanImageUrl(raw);
  if (raw?.trim() && !imageUrl) throw new ConvexError('bad image');
  return imageUrl;
}

/** A place's name and address, checked; only what was sent. */
export const placeText = (a: { name?: string; address?: string }) => ({
  ...(a.name !== undefined && { name: text(a.name, 2, 80, 'bad name') }),
  ...(a.address !== undefined && { address: text(a.address, 5, 200, 'bad address') }),
});

/** An organizer's name and contact, checked; only what was sent. */
export const organizerText = (a: { name?: string; contactName?: string; contact?: string }) => ({
  ...(a.name !== undefined && { name: text(a.name, 2, 80, 'bad venue name') }),
  ...(a.contactName !== undefined && { contactName: text(a.contactName, 2, 80, 'bad contact name') }),
  ...(a.contact !== undefined && { contact: text(a.contact, 3, 120, 'bad contact') }),
});

/** Everything that waits for an admin, in one payload. */
export const queue = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const get = cached(ctx);
    const [[requests, events, deals, activeSeries], placeChanges] = await Promise.all([pendingQueue(ctx, 100), pendingChanges(ctx, 100)]);
    // A join for a place that is already listed (the form doesn't make venues search): offered as "take this one over".
    const cityPlaces = new Map<string, Promise<Doc<'places'>[]>>();
    const placesOf = (cityId: Id<'cities'>) => {
      if (!cityPlaces.has(cityId)) cityPlaces.set(cityId, allPlaces(ctx, [{ _id: cityId }]));
      return cityPlaces.get(cityId)!;
    };

    return {
      requests: await Promise.all(
        requests.map(async (r) => {
          const at = (await get(r.placeId)) ?? (await get(r.cityId)); // the map pin starts at the claimed place, else the city centre
          return {
            _id: r._id,
            _creationTime: r._creationTime,
            kind: r.kind,
            userId: r.userId,
            userName: await nameOf(get, r.userId),
            placeId: r.placeId ?? null,
            placeName: await nameOf(get, r.placeId),
            lat: at?.lat ?? null,
            lng: at?.lng ?? null,
            venueName: r.venueName,
            address: r.address,
            contactName: r.contactName,
            contact: r.contact,
            message: r.message ?? null,
            match: r.kind === 'join' ? (sameName(await placesOf(r.cityId), r.cityId, r.venueName) ?? null) : null,
          };
        }),
      ),
      events: await Promise.all(events.map((e) => eventOut(ctx, get, e))),
      deals: await Promise.all(deals.map((d) => dealOut(get, d))),
      series: await Promise.all(activeSeries.filter((s) => s.review === 'pending').map((s) => seriesOut(get, s))),
      placeChanges: await Promise.all(
        placeChanges.map(async (p) => ({
          _id: p._id,
          name: p.name,
          address: p.address,
          pendingChange: p.pendingChange!,
          ...(await imageFor(ctx, p)),
          organizerId: p.organizerId ?? null,
          organizerName: await nameOf(get, p.organizerId),
        })),
      ),
      awareness: await awarenessQueue(ctx),
    };
  },
});

export const approveRequest = mutation({
  // `placeId`: a join request for a place that is already listed (the queue's `match`) takes that place over, as a claim would.
  args: { requestId: v.id('requests'), lat: v.optional(v.number()), lng: v.optional(v.number()), placeId: v.optional(v.id('places')) },
  handler: async (ctx, { requestId, lat, lng, placeId: listed }) => {
    const user = await requireAdmin(ctx);
    checkCoords(lat, lng);
    const request = await ctx.db.get(requestId);
    if (!request || request.status !== 'pending') throw new ConvexError('not pending');
    // No account: the public form's request; its owner comes through a mailed invite (below).
    const requester = request.userId ? await ctx.db.get(request.userId) : null;
    if (request.userId && !requester) throw new ConvexError('user gone');
    if (!requester && !request.email) throw new ConvexError('no requester');
    const kind = listed ? 'claim' : request.kind;
    const claimedId = listed ?? request.placeId;
    const now = Date.now();
    const newOrganizer = () =>
      ctx.db.insert('organizers', {
        cityId: request.cityId,
        name: request.venueName,
        contactName: request.contactName,
        contact: request.contact,
        approvedCount: 0,
        status: 'active',
      });
    let token: string | null = null;
    const makeOwner = async (organizerId: Id<'organizers'>) => {
      if (requester) return void (await ctx.db.insert('memberships', { userId: requester._id, organizerId, role: 'owner' }));
      token = newShareToken();
      await ctx.db.insert('invites', { token, organizerId, role: 'owner', createdBy: user._id, expiresAt: now + OWNER_INVITE_TTL });
    };

    let organizerId: Id<'organizers'>;
    if (kind === 'join') {
      const city = await ctx.db.get(request.cityId);
      if (!city) throw new ConvexError('no city');
      organizerId = await newOrganizer();
      const placeId = await ctx.db.insert('places', {
        cityId: city._id,
        name: request.venueName,
        // shortcut: defaults to the city centre; the admin fixes coordinates in updatePlace before publishing. Geocode when join requests pass a few per week.
        lat: lat ?? city.lat,
        lng: lng ?? city.lng,
        address: request.address,
        townId: await townIdFor(ctx, city._id, request.address),
        categories: [],
        setting: 'indoor',
        priceLevel: 2,
        tags: [],
        verifiedAt: now,
        status: 'hidden',
        organizerId,
      });
      await findStockPhoto(ctx, [{ table: 'places', id: placeId }]);
      await makeOwner(organizerId);
    } else {
      const place = claimedId ? await ctx.db.get(claimedId) : null;
      if (!place) throw new ConvexError('no place');
      if (!(await claimable(ctx, place))) throw new ConvexError('already claimed');
      const house = place.organizerId; // set = the place belongs to the house organizer and moves to the claimant
      const memberships = requester
        ? await ctx.db
            .query('memberships')
            .withIndex('by_user', (q) => q.eq('userId', requester._id))
            .take(50)
        : [];
      // Reuse the requester's own venue only when it is active and in the same city; otherwise the place gets a new one.
      const ownedOrgs = await Promise.all(memberships.filter((m) => m.role === 'owner').map((m) => ctx.db.get(m.organizerId)));
      const owned = ownedOrgs.find((o) => o?.status === 'active' && o.cityId === place.cityId);
      if (owned) {
        organizerId = owned._id;
      } else {
        organizerId = await newOrganizer();
        await makeOwner(organizerId);
      }
      // lat/lng are optional here too: the admin may correct the pin while checking the claim.
      await ctx.db.patch(place._id, { organizerId, ...(lat !== undefined && { lat }), ...(lng !== undefined && { lng }) });
      // Deals hang on the place (no organizerId of their own), so they move with it.
      // shortcut: reads up to 1000 events per status in the city (newest first, so upcoming ones are never cut off) and
      // filters by place; add a by_place index when cities get big
      const events = await cityEvents(ctx, place.cityId, 1000, 'desc');
      await Promise.all(
        events
          .filter((e) => e.placeId === place._id && (!e.organizerId || e.organizerId === house))
          .map((e) => ctx.db.patch(e._id, { organizerId })),
      );
      if (house) {
        // shortcut: reads up to 500 series of the house organizer; add a by_place index past that
        const series = await ctx.db
          .query('eventSeries')
          .withIndex('by_organizer', (q) => q.eq('organizerId', house))
          .take(500);
        await Promise.all(series.filter((s) => s.placeId === place._id).map((s) => ctx.db.patch(s._id, { organizerId })));
      }
    }
    await ctx.db.patch(requestId, { status: 'approved', reviewedBy: user._id, reviewedAt: now, ...(listed && { placeId: listed }) });
    await audit(ctx, { user }, `admin.request.approve.${kind}`, { organizerId, target: requestId });
    if (requester) {
      await notifyUser(ctx, requester._id, { kind: 'request.approved', target: requestId, targetKind: 'request', title: request.venueName }, organizerId);
    } else if (token && request.email) {
      const url = `${env.SITE_URL}/invite/${token}`;
      await mailTo(ctx, request.email, `${request.venueName} ist bei mitda`, {
        preheader: 'Legen Sie Ihr Konto an, dann gehört der Place Ihnen.',
        title: 'Willkommen bei mitda.',
        lines: [
          `Wir haben ${request.venueName} angelegt. Mit dem Link legen Sie Ihr Konto an (eine E-Mail-Adresse reicht) und verwalten den Place ab dann selbst: Deals, Events, Öffnungszeiten.`,
        ],
        cta: { label: 'Konto anlegen ›', url },
        after: ['Der Link gilt 14 Tage und nur einmal. Abgelaufen? Antworten Sie auf diese Mail, wir schicken einen neuen.'],
        footer: `Sie bekommen diese Mail, weil Sie ${request.venueName} auf mitda.de angemeldet haben.`,
      });
    }
    return organizerId;
  },
});

export const rejectRequest = mutation({
  args: { requestId: v.id('requests'), reason: v.optional(v.string()) },
  handler: async (ctx, { requestId, reason }) => {
    const user = await requireAdmin(ctx);
    const rejectReason = checkReason(reason);
    const request = await ctx.db.get(requestId);
    if (!request || request.status !== 'pending') throw new ConvexError('not pending');
    await ctx.db.patch(requestId, { status: 'rejected', rejectReason, reviewedBy: user._id, reviewedAt: Date.now() });
    await audit(ctx, { user }, 'admin.request.reject', { target: requestId, detail: rejectReason });
    // The requester may have deleted their account since.
    if (request.userId && (await ctx.db.get(request.userId))) {
      await notifyUser(ctx, request.userId, { kind: 'request.rejected', target: requestId, targetKind: 'request', title: request.venueName, detail: rejectReason });
    } else if (!request.userId && request.email) {
      await ctx.scheduler.runAfter(FORGET_AFTER, internal.requests.forget, { id: requestId });
      await mailTo(ctx, request.email, `Ihre Anfrage für ${request.venueName}`, {
        preheader: 'Diesmal hat es leider nicht gepasst.',
        title: 'Diesmal leider nicht.',
        lines: [
          `Wir können ${request.venueName} gerade nicht aufnehmen.${rejectReason ? ` Grund: ${rejectReason}` : ''}`,
          'Wenn sich etwas ändert oder wir etwas falsch verstanden haben: Antworten Sie einfach auf diese Mail.',
        ],
        footer: `Sie bekommen diese Mail, weil Sie ${request.venueName} auf mitda.de angemeldet haben.`,
      });
    }
  },
});

type ReviewKind = 'event' | 'deal' | 'series' | 'placeChange';

/** One review decision: the item, the venue's trust count, the audit row and the venue's activity row. */
async function decide(ctx: MutationCtx, user: Doc<'users'>, kind: ReviewKind, id: string, approve: boolean, reason?: string) {
  const reviewNote = approve ? undefined : reason; // approval clears the last reason
  let organizerId: Id<'organizers'> | undefined;
  let title: string;

  if (kind === 'placeChange') {
    const placeId = ctx.db.normalizeId('places', id);
    const place = placeId ? await ctx.db.get(placeId) : null;
    if (!place?.pendingChange) throw new ConvexError('not pending');
    organizerId = place.organizerId;
    title = place.name;
    await ctx.db.patch(place._id, {
      ...(approve && { ...place.pendingChange, townId: await townIdFor(ctx, place.cityId, place.pendingChange.address) }),
      pendingChange: undefined,
      reviewNote,
    });
  } else if (kind === 'event') {
    const eventId = ctx.db.normalizeId('events', id);
    const event = eventId ? await ctx.db.get(eventId) : null;
    if (event?.review !== 'pending') throw new ConvexError('not pending');
    // An event the finder brought in (docs/tech/FINDS.md) is not the venue's submission: no trust point, no "approved" notice.
    organizerId = event.source === 'organizer' ? event.organizerId : undefined;
    title = event.title;
    await ctx.db.patch(
      event._id,
      approve ? { status: 'published', review: undefined, reviewNote, verifiedAt: Date.now() } : { review: 'rejected', reviewNote },
    );
    await announce(ctx, 'events', event._id);
    await eventChanged(ctx, event); // a live event that was edited and reviewed is back: people hear what changed
  } else if (kind === 'deal') {
    const dealId = ctx.db.normalizeId('deals', id);
    const deal = dealId ? await ctx.db.get(dealId) : null;
    if (deal?.review !== 'pending') throw new ConvexError('not pending');
    organizerId = (await ctx.db.get(deal.placeId))?.organizerId;
    title = deal.title;
    await ctx.db.patch(deal._id, approve ? { status: 'active', review: undefined, reviewNote } : { review: 'rejected', reviewNote });
    await announce(ctx, 'deals', deal._id);
  } else {
    const seriesId = ctx.db.normalizeId('eventSeries', id);
    const series = seriesId ? await ctx.db.get(seriesId) : null;
    if (series?.review !== 'pending') throw new ConvexError('not pending');
    organizerId = series.organizerId;
    title = series.title;
    await ctx.db.patch(series._id, { review: approve ? undefined : 'rejected', reviewNote });
    if (approve) await ctx.scheduler.runAfter(0, internal.series.materializeOne, { seriesId: series._id, sync: true });
  }

  if (approve && kind !== 'placeChange' && organizerId) await countApproval(ctx, organizerId);
  await audit(ctx, { user }, `admin.${kind}.${approve ? 'approve' : 'reject'}`, { organizerId, target: id, detail: reviewNote });
  if (organizerId) {
    const item = approve ? ('item.approved' as const) : ('item.rejected' as const);
    const change = approve ? ('place.changeApproved' as const) : ('place.changeRejected' as const);
    await notifyOrganizer(ctx, organizerId, { kind: kind === 'placeChange' ? change : item, target: id, targetKind: kind === 'placeChange' ? 'place' : kind, title, detail: reviewNote });
  }
}

/** Approve or reject one queued item. `reason` (rejections only) is shown to the venue as `reviewNote`. */
export const reviewItem = mutation({
  args: {
    kind: v.union(v.literal('event'), v.literal('deal'), v.literal('series'), v.literal('placeChange')),
    id: v.string(),
    approve: v.boolean(),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, { kind, id, approve, reason }) => {
    const user = await requireAdmin(ctx);
    await decide(ctx, user, kind, id, approve, checkReason(reason));
  },
});

/** "Approve all from this venue": every pending event, deal and series (not place changes: those are identity checks). */
export const approveAllFrom = mutation({
  args: { organizerId: v.id('organizers') },
  handler: async (ctx, { organizerId }) => {
    const user = await requireAdmin(ctx);
    // shortcut: looks at the venue's newest 1000 events, 100 places (50 deals each) and 200 series; the call can simply
    // be repeated when a venue ever has more waiting.
    const [events, series, places] = await Promise.all([
      ctx.db
        .query('events')
        .withIndex('by_organizer_start', (q) => q.eq('organizerId', organizerId))
        .order('desc')
        .take(1000),
      ctx.db
        .query('eventSeries')
        .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
        .take(200),
      ctx.db
        .query('places')
        .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
        .take(100),
    ]);
    const deals = await Promise.all(
      places.map((p) =>
        ctx.db
          .query('deals')
          .withIndex('by_place_status', (q) => q.eq('placeId', p._id))
          .take(50),
      ),
    );
    const mine = {
      event: events.filter((e) => e.review === 'pending'),
      deal: deals.flat().filter((d) => d.review === 'pending'),
      series: series.filter((s) => s.review === 'pending'),
    };
    for (const kind of ['event', 'deal', 'series'] as const) {
      for (const item of mine[kind]) await decide(ctx, user, kind, item._id, true);
    }
    return { events: mine.event.length, deals: mine.deal.length, series: mine.series.length };
  },
});

export const organizers = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    // shortcut: the first 200 organizers; counts from one read of up to 5000 memberships and 5000 venue places instead of
    // two queries per venue. Keep counters on the organizer past that.
    const [rows, memberships, places] = await Promise.all([
      ctx.db.query('organizers').order('desc').take(200),
      ctx.db.query('memberships').take(5000),
      ctx.db
        .query('places')
        .withIndex('by_organizer', (q) => q.gt('organizerId', undefined))
        .take(5000),
    ]);
    const countBy = (list: { organizerId?: Id<'organizers'> }[]) => {
      const n = new Map<string, number>();
      for (const x of list) if (x.organizerId) n.set(x.organizerId, (n.get(x.organizerId) ?? 0) + 1);
      return n;
    };
    const [members, owned] = [countBy(memberships), countBy(places)];
    return rows.map((o) => ({
      _id: o._id,
      name: o.name,
      contactName: o.contactName,
      contact: o.contact,
      status: o.status,
      approvedCount: o.approvedCount,
      trusted: isTrusted(o),
      isHouse: o.isHouse ?? false,
      memberCount: members.get(o._id) ?? 0,
      placeCount: owned.get(o._id) ?? 0,
    }));
  },
});

export const setOrganizerStatus = mutation({
  args: { organizerId: v.id('organizers'), status: v.union(v.literal('active'), v.literal('suspended')) },
  handler: async (ctx, { organizerId, status }) => {
    const user = await requireAdmin(ctx);
    if (!(await ctx.db.get(organizerId))) throw new ConvexError('no organizer');
    await ctx.db.patch(organizerId, { status });
    await audit(ctx, { user }, 'admin.organizer.status', { organizerId, target: organizerId, detail: status });
  },
});

/**
 * Every place field, for admins; only what is sent changes. Name and address apply at once (and drop a waiting change).
 * Uploaded pictures go through the venue form (manage.updatePlace as admin); here only the link and the "no picture" switch.
 */
export const updatePlace = mutation({
  args: {
    placeId: v.id('places'),
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),
    radiusM: v.optional(v.number()), // a big site's reach; 0 = a point again
    entrances: v.optional(v.array(entrance)), // every way in; [] = none
    status: v.optional(v.union(v.literal('published'), v.literal('hidden'))),
    verified: v.optional(v.boolean()),
    name: v.optional(v.string()),
    address: v.optional(v.string()),
    categories: v.optional(v.array(v.string())),
    setting: v.optional(setting),
    priceLevel: v.optional(v.number()),
    tags: v.optional(v.array(v.string())),
    imageUrl: v.optional(v.union(v.string(), v.null())), // null removes the link
    imageHidden: v.optional(v.boolean()),
    tier,
    hypeOverride: v.optional(v.union(hypeOverride, v.null())), // null = automatic (docs/tech/HYPE.md)
  },
  handler: async (ctx, { placeId, lat, lng, radiusM, entrances, status, verified, ...args }) => {
    const user = await requireAdmin(ctx);
    checkCoords(lat, lng);
    const place = await ctx.db.get(placeId);
    if (!place) throw new ConvexError('no place');
    // Checked against the pin this save leaves; what wasn't sent stays.
    const site =
      radiusM === undefined && entrances === undefined
        ? null
        : checkSite({ lat: lat ?? place.lat, lng: lng ?? place.lng }, radiusM ?? place.radiusM, entrances ?? place.entrances);
    const imageUrl = imageLink(args.imageUrl ?? undefined);
    const identity = placeText(args);
    const town = identity.address !== undefined && { townId: await townIdFor(ctx, place.cityId, identity.address) };
    // patch() deletes fields passed as undefined, so only include what was sent
    const patch = {
      ...(lat !== undefined && { lat }),
      ...(lng !== undefined && { lng }),
      ...site, // unset fields are deleted: that is how a site becomes a point again
      ...(status && { status }),
      ...(verified && { verifiedAt: Date.now() }),
      ...identity,
      ...town,
      ...(Object.keys(identity).length > 0 && { pendingChange: undefined, reviewNote: undefined }),
      ...(args.categories && { categories: labels(args.categories, 10, 'bad categories') }),
      ...(args.setting && { setting: args.setting }),
      ...(args.priceLevel !== undefined && { priceLevel: checkPriceLevel(args.priceLevel) }),
      ...(args.tags && { tags: labels(args.tags, 20, 'bad tags') }),
      ...(args.imageUrl !== undefined && imageUrl !== place.imageUrl && { imageUrl, imageCopyId: undefined }), // a new link gets a new copy
      ...(args.imageHidden !== undefined && { imageHidden: args.imageHidden || undefined }),
      ...(args.tier && { tier: args.tier === 'normal' ? undefined : args.tier }),
      ...(args.hypeOverride !== undefined && { hypeOverride: args.hypeOverride ?? undefined }),
    };
    await ctx.db.patch(placeId, patch);
    if ('imageCopyId' in patch) {
      if (place.imageCopyId) await ctx.storage.delete(place.imageCopyId);
      await mirrorImages(ctx, [{ table: 'places', id: placeId }]);
    }
    await audit(ctx, { user }, 'admin.place.update', {
      organizerId: place.organizerId,
      target: placeId,
      detail: Object.keys(patch).join(','),
    });
  },
});

/** How an event ranks (docs/tech/RANKING.md): its own tier (null = like its place), the ages it suits best, and its social-proof override (null = automatic). */
export const rankEvent = mutation({
  args: {
    eventId: v.id('events'),
    tier: v.union(v.literal('highlight'), v.literal('normal'), v.literal('listed'), v.null()),
    fitAgeMin: v.union(v.number(), v.null()),
    fitAgeMax: v.union(v.number(), v.null()),
    hypeOverride: v.union(hypeOverride, v.null()),
  },
  handler: async (ctx, { eventId, tier, fitAgeMin, fitAgeMax, hypeOverride: forced }) => {
    const user = await requireAdmin(ctx);
    const event = await ctx.db.get(eventId);
    if (!event) throw new ConvexError('no event');
    const ok = (n: number | null) => n === null || (Number.isInteger(n) && n >= 0 && n <= 99);
    if (!ok(fitAgeMin) || !ok(fitAgeMax) || (fitAgeMin !== null && fitAgeMax !== null && fitAgeMax < fitAgeMin)) throw new ConvexError('bad age');
    await ctx.db.patch(eventId, { tier: tier ?? undefined, fitAgeMin: fitAgeMin ?? undefined, fitAgeMax: fitAgeMax ?? undefined, hypeOverride: forced ?? undefined });
    await audit(ctx, { user }, 'admin.event.rank', { organizerId: event.organizerId, target: eventId, detail: [tier ?? 'place', fitAgeMin, fitAgeMax, forced ?? 'auto'].join(',') });
  },
});

/** Take something out of the feed. `reason` goes to the venue (activity row; on events and deals also `reviewNote`). */
export const hide = mutation({
  args: { kind: v.union(v.literal('event'), v.literal('deal'), v.literal('place')), id: v.string(), reason: v.optional(v.string()) },
  handler: async (ctx, { kind, id, reason }) => {
    const user = await requireAdmin(ctx);
    const reviewNote = checkReason(reason);
    let organizerId: Id<'organizers'> | undefined;
    let title: string;
    if (kind === 'event') {
      const eventId = ctx.db.normalizeId('events', id);
      const event = eventId ? await ctx.db.get(eventId) : null;
      if (!event) throw new ConvexError('not found');
      organizerId = event.organizerId;
      title = event.title;
      await ctx.db.patch(event._id, { status: 'hidden', reviewNote });
    } else if (kind === 'deal') {
      const dealId = ctx.db.normalizeId('deals', id);
      const deal = dealId ? await ctx.db.get(dealId) : null;
      if (!deal) throw new ConvexError('not found');
      organizerId = (await ctx.db.get(deal.placeId))?.organizerId;
      title = deal.title;
      // 'rejected' keeps the venue's pause switch from putting it straight back (manage.setDealStatus).
      await ctx.db.patch(deal._id, { status: 'paused', review: 'rejected', reviewNote });
    } else {
      const placeId = ctx.db.normalizeId('places', id);
      const place = placeId ? await ctx.db.get(placeId) : null;
      if (!place) throw new ConvexError('not found');
      organizerId = place.organizerId;
      title = place.name;
      // places.reviewNote belongs to name/address changes, so the reason lives in the audit and activity rows only.
      await ctx.db.patch(place._id, { status: 'hidden' });
    }
    await audit(ctx, { user }, `admin.${kind}.hide`, { organizerId, target: id, detail: reviewNote });
    if (organizerId) await notifyOrganizer(ctx, organizerId, { kind: 'item.hidden', target: id, targetKind: kind, title, detail: reviewNote });
  },
});

/** Published places nobody checked for 30 days, oldest first. `now` comes from the client so the query stays cacheable. */
export const stale = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    const get = cached(ctx);
    return Promise.all(
      (await stalePlaces(ctx, now, 100)).map(async (p) => ({
        _id: p._id,
        name: p.name,
        address: p.address,
        verifiedAt: p.verifiedAt,
        organizerId: p.organizerId ?? null,
        organizerName: await nameOf(get, p.organizerId),
      })),
    );
  },
});

/** Newest first. `target` = one item's history; `organizerId` / `actorId` narrow it further. */
export const auditLog = query({
  // limit: at most 100 rows (the default); a venue's detail asks for a few.
  args: { organizerId: v.optional(v.id('organizers')), target: v.optional(v.string()), actorId: v.optional(v.id('users')), limit: v.optional(v.number()) },
  handler: async (ctx, { organizerId, target, actorId, limit = 100 }) => {
    await requireAdmin(ctx);
    // shortcut: one index (target, else organizer), the other filters run over its newest 1000 rows in memory;
    // add a by_actor index when the log is long enough for an admin's rows to fall out of that window
    const scanned = await (target
      ? ctx.db.query('auditLog').withIndex('by_target', (q) => q.eq('target', target))
      : organizerId
        ? ctx.db.query('auditLog').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
        : ctx.db.query('auditLog')
    )
      .order('desc')
      .take(1000);
    const rows = scanned
      .filter((row) => (!organizerId || row.organizerId === organizerId) && (!actorId || row.actorId === actorId))
      .slice(0, Math.max(1, Math.min(limit, 100)));
    const get = cached(ctx);
    return Promise.all(
      rows.map(async (row) => ({
        _id: row._id,
        _creationTime: row._creationTime,
        actorId: row.actorId,
        actorName: await nameOf(get, row.actorId),
        asAdmin: row.asAdmin,
        organizerId: row.organizerId ?? null,
        action: row.action,
        target: row.target ?? null,
        detail: row.detail ?? null,
      })),
    );
  },
});
