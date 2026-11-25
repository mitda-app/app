// Admin side of the venue dashboard (docs/tech/MANAGE.md): review queue, requests, organizers, stale content.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import { audit, countApproval, isTrusted, requireAdmin } from './lib/access';

const STALE_AFTER = 30 * 86_400_000;
const EVENT_STATUSES = ['draft', 'published', 'cancelled', 'hidden'] as const;

async function nameOf(ctx: QueryCtx, id: Id<'organizers'> | Id<'places'> | Id<'users'> | undefined) {
  return id ? ((await ctx.db.get(id))?.name ?? null) : null;
}

// shortcut: reads up to 1000 places per city (no index on pendingChange / verifiedAt); add indexes past ~1000 places per city
async function allPlaces(ctx: QueryCtx) {
  const cities = await ctx.db.query('cities').take(20);
  const perCity = await Promise.all(
    cities.map((city) =>
      ctx.db
        .query('places')
        .withIndex('by_city', (q) => q.eq('cityId', city._id))
        .take(1000),
    ),
  );
  return perCity.flat();
}

function checkCoords(lat: number | undefined, lng: number | undefined) {
  if ((lat !== undefined && !(Math.abs(lat) <= 90)) || (lng !== undefined && !(Math.abs(lng) <= 180))) {
    throw new ConvexError('bad coordinates');
  }
}

/** Everything that waits for an admin, in one payload. */
export const queue = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const [requests, events, deals, activeSeries, places] = await Promise.all([
      ctx.db
        .query('requests')
        .withIndex('by_status', (q) => q.eq('status', 'pending'))
        .take(100),
      ctx.db
        .query('events')
        .withIndex('by_review', (q) => q.eq('review', 'pending'))
        .take(100),
      ctx.db
        .query('deals')
        .withIndex('by_review', (q) => q.eq('review', 'pending'))
        .take(100),
      // shortcut: scans up to 500 active series (no by_review index); add one when series pass a few hundred
      ctx.db
        .query('eventSeries')
        .withIndex('by_status', (q) => q.eq('status', 'active'))
        .take(500),
      allPlaces(ctx),
    ]);

    return {
      requests: await Promise.all(
        requests.map(async (r) => ({
          _id: r._id,
          _creationTime: r._creationTime,
          kind: r.kind,
          userId: r.userId,
          userName: await nameOf(ctx, r.userId),
          placeId: r.placeId ?? null,
          placeName: await nameOf(ctx, r.placeId),
          venueName: r.venueName,
          address: r.address,
          contactName: r.contactName,
          contact: r.contact,
          message: r.message ?? null,
        })),
      ),
      events: await Promise.all(
        events.map(async (e) => ({
          _id: e._id,
          title: e.title,
          startsAt: e.startsAt,
          endsAt: e.endsAt ?? null,
          categories: e.categories,
          isFree: e.isFree,
          priceMin: e.priceMin ?? null,
          priceMax: e.priceMax ?? null,
          ageMin: e.ageMin ?? null,
          ticketUrl: e.ticketUrl ?? null,
          seriesId: e.seriesId ?? null,
          placeName: await nameOf(ctx, e.placeId),
          organizerId: e.organizerId ?? null,
          organizerName: await nameOf(ctx, e.organizerId),
        })),
      ),
      deals: await Promise.all(
        deals.map(async (d) => {
          const place = await ctx.db.get(d.placeId);
          return {
            _id: d._id,
            title: d.title,
            description: d.description ?? null,
            validWeekdays: d.validWeekdays,
            validFromTime: d.validFromTime ?? null,
            validToTime: d.validToTime ?? null,
            validFromDate: d.validFromDate ?? null,
            validToDate: d.validToDate ?? null,
            requiresAge18: d.requiresAge18,
            tiers: d.tiers,
            placeName: place?.name ?? null,
            organizerId: place?.organizerId ?? null,
            organizerName: await nameOf(ctx, place?.organizerId),
          };
        }),
      ),
      series: await Promise.all(
        activeSeries
          .filter((s) => s.review === 'pending')
          .map(async (s) => ({
            _id: s._id,
            title: s.title,
            categories: s.categories,
            isFree: s.isFree,
            priceMin: s.priceMin ?? null,
            priceMax: s.priceMax ?? null,
            startTime: s.startTime,
            durationMin: s.durationMin ?? null,
            freq: s.freq,
            weekday: s.weekday,
            nth: s.nth ?? null,
            startsOn: s.startsOn,
            endsOn: s.endsOn ?? null,
            placeName: await nameOf(ctx, s.placeId),
            organizerId: s.organizerId,
            organizerName: await nameOf(ctx, s.organizerId),
          })),
      ),
      placeChanges: await Promise.all(
        places
          .filter((p) => p.pendingChange)
          .map(async (p) => ({
            _id: p._id,
            name: p.name,
            address: p.address,
            pendingChange: p.pendingChange!,
            organizerId: p.organizerId ?? null,
            organizerName: await nameOf(ctx, p.organizerId),
          })),
      ),
    };
  },
});

export const approveRequest = mutation({
  args: { requestId: v.id('requests'), lat: v.optional(v.number()), lng: v.optional(v.number()) },
  handler: async (ctx, { requestId, lat, lng }) => {
    const user = await requireAdmin(ctx);
    checkCoords(lat, lng);
    const request = await ctx.db.get(requestId);
    if (!request || request.status !== 'pending') throw new ConvexError('not pending');
    if (!(await ctx.db.get(request.userId))) throw new ConvexError('user gone');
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
    const makeOwner = (organizerId: Id<'organizers'>) =>
      ctx.db.insert('memberships', { userId: request.userId, organizerId, role: 'owner' });

    let organizerId: Id<'organizers'>;
    if (request.kind === 'join') {
      const city = await ctx.db.get(request.cityId);
      if (!city) throw new ConvexError('no city');
      organizerId = await newOrganizer();
      await ctx.db.insert('places', {
        cityId: city._id,
        name: request.venueName,
        // shortcut: defaults to the city centre; the admin fixes coordinates in updatePlace before publishing. Geocode when join requests pass a few per week.
        lat: lat ?? city.lat,
        lng: lng ?? city.lng,
        address: request.address,
        categories: [],
        setting: 'indoor',
        priceLevel: 2,
        tags: [],
        verifiedAt: now,
        status: 'hidden',
        organizerId,
      });
      await makeOwner(organizerId);
    } else {
      const place = request.placeId ? await ctx.db.get(request.placeId) : null;
      if (!place) throw new ConvexError('no place');
      if (place.organizerId) throw new ConvexError('already claimed');
      const memberships = await ctx.db
        .query('memberships')
        .withIndex('by_user', (q) => q.eq('userId', request.userId))
        .take(50);
      // Reuse the requester's own venue only when it is active and in the same city; otherwise the place gets a new one.
      const ownedOrgs = await Promise.all(memberships.filter((m) => m.role === 'owner').map((m) => ctx.db.get(m.organizerId)));
      const owned = ownedOrgs.find((o) => o?.status === 'active' && o.cityId === place.cityId);
      if (owned) {
        organizerId = owned._id;
      } else {
        organizerId = await newOrganizer();
        await makeOwner(organizerId);
      }
      await ctx.db.patch(place._id, { organizerId });
      // shortcut: reads up to 1000 events per status in the city and filters by place; add a by_place index when cities get big
      for (const status of EVENT_STATUSES) {
        const events = await ctx.db
          .query('events')
          .withIndex('by_city_status_start', (q) => q.eq('cityId', place.cityId).eq('status', status))
          .take(1000);
        await Promise.all(
          events
            .filter((e) => e.placeId === place._id && !e.organizerId)
            .map((e) => ctx.db.patch(e._id, { organizerId })),
        );
      }
    }
    await ctx.db.patch(requestId, { status: 'approved', reviewedBy: user._id, reviewedAt: now });
    await audit(ctx, { user }, `admin.request.approve.${request.kind}`, { organizerId, target: requestId });
    return organizerId;
  },
});

export const rejectRequest = mutation({
  args: { requestId: v.id('requests'), reason: v.optional(v.string()) },
  handler: async (ctx, { requestId, reason }) => {
    const user = await requireAdmin(ctx);
    const rejectReason = reason?.trim() || undefined;
    if (rejectReason && rejectReason.length > 300) throw new ConvexError('bad reason');
    const request = await ctx.db.get(requestId);
    if (!request || request.status !== 'pending') throw new ConvexError('not pending');
    await ctx.db.patch(requestId, { status: 'rejected', rejectReason, reviewedBy: user._id, reviewedAt: Date.now() });
    await audit(ctx, { user }, 'admin.request.reject', { target: requestId, detail: rejectReason });
  },
});

/** Approve or reject one queued item. */
export const reviewItem = mutation({
  args: {
    kind: v.union(v.literal('event'), v.literal('deal'), v.literal('series'), v.literal('placeChange')),
    id: v.string(),
    approve: v.boolean(),
  },
  handler: async (ctx, { kind, id, approve }) => {
    const user = await requireAdmin(ctx);
    let organizerId: Id<'organizers'> | undefined;

    if (kind === 'placeChange') {
      const placeId = ctx.db.normalizeId('places', id);
      const place = placeId ? await ctx.db.get(placeId) : null;
      if (!place?.pendingChange) throw new ConvexError('not pending');
      organizerId = place.organizerId;
      await ctx.db.patch(place._id, { ...(approve ? place.pendingChange : {}), pendingChange: undefined });
    } else if (kind === 'event') {
      const eventId = ctx.db.normalizeId('events', id);
      const event = eventId ? await ctx.db.get(eventId) : null;
      if (event?.review !== 'pending') throw new ConvexError('not pending');
      organizerId = event.organizerId;
      await ctx.db.patch(
        event._id,
        approve ? { status: 'published', review: undefined, verifiedAt: Date.now() } : { review: 'rejected' },
      );
    } else if (kind === 'deal') {
      const dealId = ctx.db.normalizeId('deals', id);
      const deal = dealId ? await ctx.db.get(dealId) : null;
      if (deal?.review !== 'pending') throw new ConvexError('not pending');
      organizerId = (await ctx.db.get(deal.placeId))?.organizerId;
      await ctx.db.patch(deal._id, approve ? { status: 'active', review: undefined } : { review: 'rejected' });
    } else {
      const seriesId = ctx.db.normalizeId('eventSeries', id);
      const series = seriesId ? await ctx.db.get(seriesId) : null;
      if (series?.review !== 'pending') throw new ConvexError('not pending');
      organizerId = series.organizerId;
      await ctx.db.patch(series._id, { review: approve ? undefined : 'rejected' });
      if (approve) await ctx.scheduler.runAfter(0, internal.series.materializeOne, { seriesId: series._id, sync: true });
    }

    if (approve && kind !== 'placeChange' && organizerId) await countApproval(ctx, organizerId);
    await audit(ctx, { user }, `admin.${kind}.${approve ? 'approve' : 'reject'}`, { organizerId, target: id });
  },
});

export const organizers = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    // shortcut: first 200 organizers, counts capped at 100; paginate when there are more venues than that
    const rows = await ctx.db.query('organizers').order('desc').take(200);
    return Promise.all(
      rows.map(async (o) => {
        const [members, places] = await Promise.all([
          ctx.db
            .query('memberships')
            .withIndex('by_organizer', (q) => q.eq('organizerId', o._id))
            .take(100),
          ctx.db
            .query('places')
            .withIndex('by_organizer', (q) => q.eq('organizerId', o._id))
            .take(100),
        ]);
        return {
          _id: o._id,
          name: o.name,
          contactName: o.contactName,
          contact: o.contact,
          status: o.status,
          approvedCount: o.approvedCount,
          trusted: isTrusted(o),
          memberCount: members.length,
          placeCount: places.length,
        };
      }),
    );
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

/** Fields venues can't set themselves: coordinates, visibility, "checked today". */
export const updatePlace = mutation({
  args: {
    placeId: v.id('places'),
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),
    status: v.optional(v.union(v.literal('published'), v.literal('hidden'))),
    verified: v.optional(v.boolean()),
  },
  handler: async (ctx, { placeId, lat, lng, status, verified }) => {
    const user = await requireAdmin(ctx);
    checkCoords(lat, lng);
    const place = await ctx.db.get(placeId);
    if (!place) throw new ConvexError('no place');
    // patch() deletes fields passed as undefined, so only include what was sent
    const patch = {
      ...(lat !== undefined && { lat }),
      ...(lng !== undefined && { lng }),
      ...(status && { status }),
      ...(verified && { verifiedAt: Date.now() }),
    };
    await ctx.db.patch(placeId, patch);
    await audit(ctx, { user }, 'admin.place.update', {
      organizerId: place.organizerId,
      target: placeId,
      detail: Object.keys(patch).join(','),
    });
  },
});

export const hide = mutation({
  args: { kind: v.union(v.literal('event'), v.literal('deal'), v.literal('place')), id: v.string() },
  handler: async (ctx, { kind, id }) => {
    const user = await requireAdmin(ctx);
    let organizerId: Id<'organizers'> | undefined;
    if (kind === 'event') {
      const eventId = ctx.db.normalizeId('events', id);
      const event = eventId ? await ctx.db.get(eventId) : null;
      if (!event) throw new ConvexError('not found');
      organizerId = event.organizerId;
      await ctx.db.patch(event._id, { status: 'hidden' });
    } else if (kind === 'deal') {
      const dealId = ctx.db.normalizeId('deals', id);
      const deal = dealId ? await ctx.db.get(dealId) : null;
      if (!deal) throw new ConvexError('not found');
      organizerId = (await ctx.db.get(deal.placeId))?.organizerId;
      // 'rejected' keeps the venue's pause switch from putting it straight back (manage.setDealStatus).
      await ctx.db.patch(deal._id, { status: 'paused', review: 'rejected' });
    } else {
      const placeId = ctx.db.normalizeId('places', id);
      const place = placeId ? await ctx.db.get(placeId) : null;
      if (!place) throw new ConvexError('not found');
      organizerId = place.organizerId;
      await ctx.db.patch(place._id, { status: 'hidden' });
    }
    await audit(ctx, { user }, `admin.${kind}.hide`, { organizerId, target: id });
  },
});

/** Published places nobody checked for 30 days, oldest first. `now` comes from the client so the query stays cacheable. */
export const stale = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    const places = await allPlaces(ctx);
    return Promise.all(
      places
        .filter((p) => p.status === 'published' && p.verifiedAt < now - STALE_AFTER)
        .sort((a, b) => a.verifiedAt - b.verifiedAt)
        .slice(0, 100)
        .map(async (p) => ({
          _id: p._id,
          name: p.name,
          address: p.address,
          verifiedAt: p.verifiedAt,
          organizerId: p.organizerId ?? null,
          organizerName: await nameOf(ctx, p.organizerId),
        })),
    );
  },
});

export const auditLog = query({
  args: { organizerId: v.optional(v.id('organizers')) },
  handler: async (ctx, { organizerId }) => {
    await requireAdmin(ctx);
    const rows = await (organizerId
      ? ctx.db.query('auditLog').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
      : ctx.db.query('auditLog')
    )
      .order('desc')
      .take(100);
    return Promise.all(
      rows.map(async (row) => ({
        _id: row._id,
        _creationTime: row._creationTime,
        actorId: row.actorId,
        actorName: await nameOf(ctx, row.actorId),
        asAdmin: row.asAdmin,
        organizerId: row.organizerId ?? null,
        action: row.action,
        target: row.target ?? null,
        detail: row.detail ?? null,
      })),
    );
  },
});
