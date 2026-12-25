// Admin side of the venue dashboard (docs/tech/MANAGE.md): review queue, requests, organizers, stale content.
import { ConvexError, v, type ObjectType } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { announce } from './follows';
import { eventChanged } from './changes';
import { audit, claimable, countApproval, demote, isTrusted, requireAdmin, tellLevel } from './lib/access';
import { dealAgeMin } from './lib/age';
import { cached } from './lib/cache';
import { countFind } from './lib/findStats';
import { cleanCrop, cleanImageUrl, imageFor } from './lib/images';
import { claim } from './lib/awareness';
import { noteOrigins } from './lib/facts';
import { checkCoords, checkPhone, checkPriceLevel, checkReason, checkSite, checkUrl, labels, placeAges, placeChange, text } from './lib/manage';
import { checkDescription } from './lib/description';
import { translateLater } from './descriptions';
import { validHours } from './lib/hours';
import { notifyOrganizer, notifyUser } from './lib/notify';
import { factText, fixOf } from './lib/memory';
import { creatorOf, note } from './lib/note';
import { placeGaps } from './lib/placeGaps';
import { entrance, hours as hoursValidator, hypeOverride, setting, tier } from './schema';
import { imageArgs, imageDoc, publishThen } from './manage';
import { mirrorImages } from './mirror';
import { flagged, lookAt, settle } from './moderation';
import { findStockPhoto } from './stock';
import { townIdFor } from './cities';
import { dealCap } from './lib/redeem';
import { env } from './lib/env';
import { newShareToken } from './lib/plan';
import { FORGET_AFTER } from './requests';
import { requestApprovedMail, requestRejectedMail } from './lib/mail';
import { mailTo } from './lib/send';
import { sameName } from './lib/requests';
import { isEmail } from './lib/loginCode';
import { emailKey } from './lib/signIns';
import { DAY } from './lib/time';
import { claimKey, clearClaim } from './lib/inbox';
import { post, threadFor, moveTo } from './lib/thread';
import { trustOf } from './lib/trust';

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
    description: e.description ?? null, // venue text: admins review it like the title
    source: e.source,
    sourceUrl: e.sourceUrl ?? null, // where the finder read it (docs/tech/FINDS.md)
    status: e.status,
    publishAt: e.publishAt ?? null,
    tickets: e.tickets ?? null,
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
    publishAt: d.publishAt ?? null,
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
    description: s.description ?? null,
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
  ...(a.address !== undefined && {
    address: text(a.address, 5, 200, 'bad address'),
  }),
});

/** An organizer's name and contact, checked; only what was sent. */
export const organizerText = (a: { name?: string; contactName?: string; contact?: string }) => ({
  ...(a.name !== undefined && { name: text(a.name, 2, 80, 'bad venue name') }),
  ...(a.contactName !== undefined && {
    contactName: text(a.contactName, 2, 80, 'bad contact name'),
  }),
  ...(a.contact !== undefined && {
    contact: text(a.contact, 3, 120, 'bad contact'),
  }),
});

/** A waiting join or claim request as the inbox shows it. `placesOf`: the city's places, read once per list. */
export async function requestOut(ctx: QueryCtx, get: Get, r: Doc<'requests'>, placesOf: (cityId: Id<'cities'>) => Promise<Doc<'places'>[]>) {
  const claimed = await get(r.placeId);
  // The map pin starts at the claimed place, else where the picked address suggestion is, else the city centre.
  const at = claimed ?? (r.noPlace ? null : r.lat !== undefined && r.lng !== undefined ? r : await get(r.cityId));
  return {
    _id: r._id,
    _creationTime: r._creationTime,
    kind: r.kind,
    noPlace: r.noPlace ?? false, // an organizer without a Place: no pin, no address, nothing to publish
    userId: r.userId ?? null,
    userName: await nameOf(get, r.userId),
    email: r.email ?? null, // the public form's sender (no account yet)
    unproven: r.userId ? await unprovenIn(ctx, r) : null, // the address an account typed and never proved: the invite goes there
    placeId: r.placeId ?? null,
    placeName: await nameOf(get, r.placeId),
    lat: at?.lat ?? null,
    lng: at?.lng ?? null,
    located: !claimed && r.lat !== undefined, // the pin comes from the request: "gleich veröffentlichen" starts on
    venueName: r.venueName,
    address: r.address,
    contactName: r.contactName,
    contact: r.contact,
    message: r.message ?? null,
    category: r.category ?? null, // the kind of place a join states
    nudgedAt: r.nudgedAt ?? null, // the sender asked for an answer
    gaps: claimed ? placeGaps(claimed) : [], // what the claimed listing's profile lacks
    // A join for a place that is already listed (the form doesn't make venues search): offered as "take this one over".
    match: r.kind === 'join' ? (sameName(await placesOf(r.cityId), r.cityId, r.venueName) ?? null) : null,
  };
}

/** A place whose name/address or description change waits, as the inbox shows it: the live values and `pendingChange` (description: only when a new text waits). */
export async function placeChangeOut(ctx: QueryCtx, get: Get, p: Doc<'places'>) {
  return {
    _id: p._id,
    name: p.name,
    address: p.address,
    description: p.description ?? null,
    pendingChange: p.pendingChange!,
    gaps: placeGaps(p),
    ...(await imageFor(ctx, p)),
    organizerId: p.organizerId ?? null,
    organizerName: await nameOf(get, p.organizerId),
  };
}

/** A place whose new description a trusted venue put live, as the inbox's `look` lane shows it. */
export async function placeLookOut(ctx: QueryCtx, get: Get, p: Doc<'places'>) {
  return {
    _id: p._id,
    name: p.name,
    address: p.address,
    description: p.description ?? null,
    ...(await imageFor(ctx, p)),
    organizerId: p.organizerId ?? null,
    organizerName: await nameOf(get, p.organizerId),
  };
}

/** The city's places by city, read once per run (`requestOut`'s `match`). */
export function placesByCity(ctx: QueryCtx) {
  const cityPlaces = new Map<string, Promise<Doc<'places'>[]>>();
  return (cityId: Id<'cities'>) => {
    if (!cityPlaces.has(cityId)) cityPlaces.set(cityId, allPlaces(ctx, [{ _id: cityId }]));
    return cityPlaces.get(cityId)!;
  };
}

/** A conversation that belonged to a request moves to the venue it became; one the venue already has takes its messages. */
async function moveThread(ctx: MutationCtx, requestId: Id<'requests'>, organizerId: Id<'organizers'>) {
  const from = await ctx.db
    .query('threads')
    .withIndex('by_request', (q) => q.eq('requestId', requestId))
    .first();
  if (!from) return;
  await moveTo(ctx, from, organizerId);
}

/**
 * The first address a request names (its form's field, then its contact line) that its account has not proven by a
 * sign-in, or null. Typed addresses are anyone's: the owner invite goes there instead of the role to the account.
 */
async function unprovenIn(ctx: QueryCtx, r: Doc<'requests'>) {
  for (const email of [r.email ?? '', ...(r.contact.match(/[^\s@,;:<>()·]+@[^\s@,;:<>()·]+/g) ?? [])].filter(isEmail)) {
    const rows = await ctx.db.query('signIns').withIndex('by_email', (q) => q.eq('emailKey', emailKey(email))).take(5);
    if (!r.userId || !rows.some((s) => s.userId === r.userId)) return email;
  }
  return null;
}

export const approveRequest = mutation({
  // `placeId`: a join request for a place that is already listed (the inbox's `match`) takes that place over, as a claim would.
  // A join's pin: `lat`/`lng`, else the request's picked address, else the city centre. `publish`: the new place goes on the map now.
  // A join without a Place (`request.noPlace`) gets an account only: no `placeId` in the answer, nothing published.
  args: {
    requestId: v.id('requests'),
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),
    placeId: v.optional(v.id('places')),
    publish: v.optional(v.boolean()),
  },
  handler: async (ctx, { requestId, lat, lng, placeId: listed, publish }) => {
    const user = await requireAdmin(ctx);
    checkCoords(lat, lng);
    const request = await ctx.db.get(requestId);
    if (!request || request.status !== 'pending') throw new ConvexError('not pending');
    // No account: the public form's request; its owner comes through a mailed invite (below).
    const sender = request.userId ? await ctx.db.get(request.userId) : null;
    if (request.userId && !sender) throw new ConvexError('user gone');
    const inviteTo = await unprovenIn(ctx, request);
    const requester = inviteTo ? null : sender;
    if (!requester && !inviteTo) throw new ConvexError('no requester');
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
      if (requester)
        return void (await ctx.db.insert('memberships', {
          userId: requester._id,
          organizerId,
          role: 'owner',
        }));
      token = newShareToken();
      await ctx.db.insert('invites', {
        token,
        organizerId,
        role: 'owner',
        createdBy: user._id,
        expiresAt: now + OWNER_INVITE_TTL,
      });
    };

    let organizerId: Id<'organizers'>;
    let placeId: Id<'places'> | undefined;
    let published = false;
    if (kind === 'join' && request.noPlace) {
      organizerId = await newOrganizer();
      await makeOwner(organizerId);
    } else if (kind === 'join') {
      const city = await ctx.db.get(request.cityId);
      if (!city) throw new ConvexError('no city');
      organizerId = await newOrganizer();
      const pin = lat !== undefined && lng !== undefined ? { lat, lng } : request.lat !== undefined && request.lng !== undefined ? { lat: request.lat, lng: request.lng } : city;
      published = publish === true;
      placeId = await ctx.db.insert('places', {
        cityId: city._id,
        name: request.venueName,
        lat: pin.lat,
        lng: pin.lng,
        address: request.address,
        townId: await townIdFor(ctx, city._id, request.address),
        categories: request.category ? [request.category] : [],
        setting: 'indoor',
        priceLevel: 2,
        tags: [],
        verifiedAt: now,
        status: published ? 'published' : 'hidden',
        organizerId,
      });
      await findStockPhoto(ctx, [{ table: 'places', id: placeId }]);
      await makeOwner(organizerId);
    } else {
      const place = claimedId ? await ctx.db.get(claimedId) : null;
      if (!place) throw new ConvexError('no place');
      placeId = place._id;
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
      await ctx.db.patch(place._id, {
        organizerId,
        picturesOff: undefined, // a no to the picture release was about what we chose; from here its own people choose
        ...(lat !== undefined && { lat }),
        ...(lng !== undefined && { lng }),
      });
      // Deals hang on the place (no organizerId of their own), so they move with it.
      // shortcut: the newest 2000 events of the place (upcoming ones are never cut off); page past that
      const events = await ctx.db
        .query('events')
        .withIndex('by_place_start', (q) => q.eq('placeId', place._id))
        .order('desc')
        .take(2000);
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
    await ctx.db.patch(requestId, {
      status: 'approved',
      ...(sender && inviteTo && { invited: true as const }),
      reviewedBy: user._id,
      reviewedAt: now,
      ...(listed && { placeId: listed }),
    });
    await moveThread(ctx, requestId, organizerId);
    await clearClaim(ctx, claimKey('request', requestId));
    await audit(ctx, { user }, `admin.request.approve.${kind}`, {
      organizerId,
      target: requestId,
      ...(published && { detail: 'published' }),
    });
    // The venue's "you are live" moment, as admin.updatePlace sends it when a hidden place goes public.
    if (published) await notifyOrganizer(ctx, organizerId, { kind: 'place.published', target: placeId, targetKind: 'place', title: request.venueName });
    if (requester) {
      await notifyUser(
        ctx,
        requester._id,
        {
          kind: 'request.approved',
          target: requestId,
          targetKind: 'request',
          title: request.venueName,
        },
        organizerId,
      );
    } else if (token && inviteTo) {
      const url = `${env.SITE_URL}/invite/${token}`;
      // No account yet: German (lib/mail.ts).
      const welcome = requestApprovedMail(request.venueName, url, 'de', !placeId);
      await mailTo(ctx, inviteTo, welcome.subject, welcome.mail);
    }
    return { organizerId, placeId, published };
  },
});

export const rejectRequest = mutation({
  args: { requestId: v.id('requests'), reason: v.optional(v.string()) },
  handler: async (ctx, { requestId, reason }) => {
    const user = await requireAdmin(ctx);
    const rejectReason = checkReason(reason);
    const request = await ctx.db.get(requestId);
    if (!request || request.status !== 'pending') throw new ConvexError('not pending');
    await ctx.db.patch(requestId, {
      status: 'rejected',
      rejectReason,
      reviewedBy: user._id,
      reviewedAt: Date.now(),
    });
    await audit(ctx, { user }, 'admin.request.reject', {
      target: requestId,
      detail: rejectReason,
    });
    await clearClaim(ctx, claimKey('request', requestId));
    // The reason is the first message of the exchange: the requester can answer it.
    if (rejectReason) {
      await post(ctx, await threadFor(ctx, { requestId }), { from: 'admin', userId: user._id, body: rejectReason, about: { kind: 'request', id: requestId, title: request.venueName } });
    }
    // The requester may have deleted their account since.
    if (request.userId && (await ctx.db.get(request.userId))) {
      await notifyUser(ctx, request.userId, {
        kind: 'request.rejected',
        target: requestId,
        targetKind: 'request',
        title: request.venueName,
        detail: rejectReason,
      });
    } else if (!request.userId && request.email) {
      await ctx.scheduler.runAfter(FORGET_AFTER, internal.requests.forget, {
        id: requestId,
      });
      const sorry = requestRejectedMail(request.venueName, rejectReason, 'de');
      await mailTo(ctx, request.email, sorry.subject, sorry.mail);
    }
  },
});

type ReviewKind = 'event' | 'deal' | 'series' | 'placeChange';

const dueLater = (at: number | undefined) => (at !== undefined && at > Date.now() ? at : undefined);

/** One review decision: the item, the venue's trust count, the audit row and the venue's activity row. */
export async function decide(ctx: MutationCtx, user: Doc<'users'>, kind: ReviewKind, id: string, approve: boolean, reason?: string) {
  const reviewNote = approve ? undefined : reason; // approval clears the last reason
  let organizerId: Id<'organizers'> | undefined;
  let title: string;
  let later: number | undefined; // approved, and it goes live then ("Später veröffentlichen")

  if (kind === 'placeChange') {
    const placeId = ctx.db.normalizeId('places', id);
    const place = placeId ? await ctx.db.get(placeId) : null;
    if (!place?.pendingChange) throw new ConvexError('not pending');
    organizerId = place.organizerId;
    title = place.name;
    const described = approve && place.pendingChange.description !== undefined && place.pendingChange.description !== place.description;
    await ctx.db.patch(place._id, {
      ...(approve && {
        ...place.pendingChange, // a waiting description comes with it
        townId: await townIdFor(ctx, place.cityId, place.pendingChange.address),
      }),
      ...(described && { descriptionAlt: undefined }),
      pendingChange: undefined,
      reviewNote,
    });
    if (described) await translateLater(ctx, 'places', place._id);
    await noteOrigins(ctx, place, 'venue', user._id); // what goes live now is what the venue wrote
  } else if (kind === 'event') {
    const eventId = ctx.db.normalizeId('events', id);
    const event = eventId ? await ctx.db.get(eventId) : null;
    if (event?.review !== 'pending') throw new ConvexError('not pending');
    later = approve ? dueLater(event.publishAt) : undefined;
    // An event the finder brought in (docs/tech/FINDS.md) is not the venue's submission: no trust point, no "approved" notice.
    organizerId = event.source === 'organizer' ? event.organizerId : undefined;
    title = event.title;
    await ctx.db.patch(
      event._id,
      approve
        ? {
            status: later ? 'draft' : 'published',
            publishAt: later,
            publishOk: later ? true : undefined,
            review: undefined,
            reviewNote,
            unseen: undefined,
            verifiedAt: Date.now(),
          }
        : { review: 'rejected', reviewNote },
    );
    await publishThen(ctx, 'events', event._id, later);
    await countFind(ctx, event._id, approve ? 'review' : 'discarded', user._id, reviewNote);
    await announce(ctx, 'events', event._id);
    await eventChanged(ctx, event); // a live event that was edited and reviewed is back: people hear what changed
  } else if (kind === 'deal') {
    const dealId = ctx.db.normalizeId('deals', id);
    const deal = dealId ? await ctx.db.get(dealId) : null;
    if (deal?.review !== 'pending') throw new ConvexError('not pending');
    later = approve ? dueLater(deal.publishAt) : undefined;
    organizerId = (await ctx.db.get(deal.placeId))?.organizerId;
    title = deal.title;
    await ctx.db.patch(deal._id, approve ? { status: later ? 'draft' : 'active', publishAt: later, publishOk: later ? true : undefined, review: undefined, reviewNote, unseen: undefined } : { review: 'rejected', reviewNote });
    await publishThen(ctx, 'deals', deal._id, later);
    await announce(ctx, 'deals', deal._id);
  } else {
    const seriesId = ctx.db.normalizeId('eventSeries', id);
    const series = seriesId ? await ctx.db.get(seriesId) : null;
    if (series?.review !== 'pending') throw new ConvexError('not pending');
    organizerId = series.organizerId;
    title = series.title;
    await ctx.db.patch(series._id, {
      review: approve ? undefined : 'rejected',
      reviewNote,
      ...(approve && { unseen: undefined }),
    });
    if (approve)
      await ctx.scheduler.runAfter(0, internal.series.materializeOne, {
        seriesId: series._id,
        sync: true,
      });
  }

  if (approve && kind !== 'placeChange' && organizerId) await countApproval(ctx, organizerId);
  await settle(ctx, id, approve, user._id);
  await clearClaim(ctx, claimKey('review', id));
  await audit(ctx, { user }, `admin.${kind}.${approve ? 'approve' : 'reject'}`, { organizerId, target: id, detail: reviewNote });
  if (organizerId) {
    const item = later ? ('item.scheduled' as const) : approve ? ('item.approved' as const) : ('item.rejected' as const);
    const change = approve ? ('place.changeApproved' as const) : ('place.changeRejected' as const);
    const targetKind = kind === 'placeChange' ? 'place' : kind;
    await notifyOrganizer(ctx, organizerId, { kind: kind === 'placeChange' ? change : item, target: id, targetKind, title, detail: reviewNote });
    // "Zurückgeben": the reason (kept as reviewNote) is also a message about the item, so the venue can answer it.
    if (reviewNote) await post(ctx, await threadFor(ctx, { organizerId }), { from: 'admin', userId: user._id, body: reviewNote, about: { kind: targetKind, id, title } });
  }
}

/**
 * An admin saved a waiting item through the venue form ("Anpassen & freigeben", convex/manage.ts and series.ts): that save
 * published it and is its approval. `changed`: the field names the venue reads in `item.approvedEdited`.
 */
export async function approvedEdit(
  ctx: MutationCtx,
  user: Doc<'users'>,
  kind: 'event' | 'deal' | 'series',
  id: string,
  organizerId: Id<'organizers'> | undefined,
  title: string,
  changed: string[],
  later?: number, // it goes live then, not now
) {
  const detail = changed.join(', ') || undefined;
  const eventId = kind === 'event' ? ctx.db.normalizeId('events', id) : null;
  if (eventId) await countFind(ctx, eventId, 'review', user._id);
  if (organizerId) await countApproval(ctx, organizerId);
  await settle(ctx, id, true, user._id); // what it flagged and the admin rewrote is settled already (`lookAt`)
  await clearClaim(ctx, claimKey('review', id));
  await audit(ctx, { user, asAdmin: true }, `admin.${kind}.approve`, { organizerId, target: id, detail });
  if (organizerId) await notifyOrganizer(ctx, organizerId, { kind: later ? 'item.scheduled' : detail ? 'item.approvedEdited' : 'item.approved', target: id, targetKind: kind, title, detail });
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
    // What the moderation flagged is not released in passing: it keeps its own card.
    const held = new Set((await flagged(ctx, Date.now())).filter((f) => f.waits).map((f) => f.row.targetId));
    const mine = {
      event: events.filter((e) => e.review === 'pending' && !held.has(e._id)),
      deal: deals.flat().filter((d) => d.review === 'pending' && !held.has(d._id)),
      series: series.filter((s) => s.review === 'pending' && !held.has(s._id)),
    };
    for (const kind of ['event', 'deal', 'series'] as const) {
      for (const item of mine[kind]) await decide(ctx, user, kind, item._id, true);
    }
    return {
      events: mine.event.length,
      deals: mine.deal.length,
      series: mine.series.length,
    };
  },
});

export const organizers = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    // shortcut: the newest 200 organizers, two indexed reads each (counts cap at 1000); keep counters on the organizer
    // past that
    const rows = await ctx.db.query('organizers').order('desc').take(200);
    const counts = await Promise.all(
      rows.map((o) =>
        Promise.all([
          ctx.db
            .query('memberships')
            .withIndex('by_organizer', (q) => q.eq('organizerId', o._id))
            .take(1000),
          ctx.db
            .query('places')
            .withIndex('by_organizer', (q) => q.eq('organizerId', o._id))
            .take(1000),
        ]),
      ),
    );
    const members = new Map(rows.map((o, i) => [o._id, counts[i][0].length]));
    const owned = new Map(rows.map((o, i) => [o._id, counts[i][1].length]));
    return rows.map((o) => ({
      _id: o._id,
      name: o.name,
      contactName: o.contactName,
      contact: o.contact,
      status: o.status,
      approvedCount: o.approvedCount,
      trusted: isTrusted(o),
      trust: trustOf(o), // 'new' | 'trusted' | 'partner'
      trustSet: o.trust ?? null, // what an admin (or a demotion) set; null = automatic
      isHouse: o.isHouse ?? false,
      memberCount: members.get(o._id) ?? 0,
      placeCount: owned.get(o._id) ?? 0,
    }));
  },
});

export const setOrganizerStatus = mutation({
  args: {
    organizerId: v.id('organizers'),
    status: v.union(v.literal('active'), v.literal('suspended')),
  },
  handler: async (ctx, { organizerId, status }) => {
    const user = await requireAdmin(ctx);
    if (!(await ctx.db.get(organizerId))) throw new ConvexError('no organizer');
    await ctx.db.patch(organizerId, { status });
    await audit(ctx, { user }, 'admin.organizer.status', {
      organizerId,
      target: organizerId,
      detail: status,
    });
  },
});

/** A venue's trust level by hand; null = automatic again (the approvals rule). The venue hears about a change. */
export const setTrust = mutation({
  args: { organizerId: v.id('organizers'), trust: v.union(v.literal('new'), v.literal('trusted'), v.literal('partner'), v.null()) },
  handler: async (ctx, { organizerId, trust }) => {
    const user = await requireAdmin(ctx);
    const organizer = await ctx.db.get(organizerId);
    if (!organizer) throw new ConvexError('no organizer');
    if (organizer.isHouse) throw new ConvexError('house'); // always partner
    // The old boolean goes too: "automatic" means the rule, not a leftover override.
    const next = { ...organizer, trust: trust ?? undefined, trusted: undefined };
    await ctx.db.patch(organizerId, { trust: next.trust, trusted: undefined });
    await audit(ctx, { user }, 'admin.trust.set', { organizerId, target: organizerId, detail: `${trustOf(organizer)}>${trust ?? 'auto'}` });
    const level = trustOf(next);
    if (level !== trustOf(organizer)) await tellLevel(ctx, organizerId, level);
    return level;
  },
});

/**
 * Every place field, for admins; only what is sent changes. Name and address apply at once (and drop a waiting change).
 * Uploaded pictures go through the venue form (manage.updatePlace as admin); here only the link and the "no picture" switch.
 */
const placeArgs = {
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
  imageCrop: imageArgs.imageCrop, // with imageUrl (no venue): null clears it, unset keeps it while the link stays
  tier,
  hypeOverride: v.optional(v.union(hypeOverride, v.null())), // null = automatic (docs/tech/HYPE.md)
  hours: v.optional(v.union(hoursValidator, v.null())), // unset = leave them alone, null = unknown (as manage.updatePlace)
  description: v.optional(v.string()), // live at once; '' clears
  image: v.optional(v.object(imageArgs)), // upload, link and switch as the venue form sends them; wins over imageUrl / imageHidden
};

export const updatePlace = mutation({
  args: placeArgs,
  handler: async (ctx, args) => patchPlace(ctx, await requireAdmin(ctx), args),
});

/**
 * An admin's change of a place, by the editor (`updatePlace`) or by one fact (`facts.patchPlace`, which also sends
 * `website`: null removes it, and `awareness`: every ticked signal, live at once).
 */
export async function patchPlace(
  ctx: MutationCtx,
  user: Doc<'users'>,
  { placeId, lat, lng, radiusM, entrances, status, verified, hours, image, description: rawDescription, website, bookingUrl, phone, awareness, ageMin, ageMax, ...args }: ObjectType<typeof placeArgs> & { website?: string | null; bookingUrl?: string | null; phone?: string | null; awareness?: string[]; ageMin?: number | null; ageMax?: number | null },
) {
  checkCoords(lat, lng);
  if (hours && !validHours(hours)) throw new ConvexError('bad hours');
  const place = await ctx.db.get(placeId);
  if (!place) throw new ConvexError('no place');
  // Checked against the pin this save leaves; what wasn't sent stays.
  const site =
    radiusM === undefined && entrances === undefined
      ? null
      : checkSite({ lat: lat ?? place.lat, lng: lng ?? place.lng }, radiusM ?? place.radiusM, entrances ?? place.entrances);
  const imageUrl = imageLink(args.imageUrl ?? undefined);
  const pictured = image && (await imageDoc(ctx, image, place));
  const identity = placeText(args);
  const town = identity.address !== undefined && {
    townId: await townIdFor(ctx, place.cityId, identity.address),
  };
  const description = rawDescription === undefined ? place.description : checkDescription(rawDescription);
  const described = description !== place.description;
  const link = website === undefined ? undefined : (checkUrl(website ?? undefined) ?? null); // null = remove it
  // patch() deletes fields passed as undefined, so only include what was sent
  const patch = {
    ...(lat !== undefined && { lat }),
    ...(lng !== undefined && { lng }),
    ...site, // unset fields are deleted: that is how a site becomes a point again
    ...(status && { status }),
    ...(verified && { verifiedAt: Date.now() }),
    ...identity,
    ...town,
    ...(Object.keys(identity).length > 0 && {
      pendingChange: undefined,
      reviewNote: undefined,
    }),
    // The admin's text is live; a venue's text that waited for review is settled by it (name/address keep waiting).
    ...(described && {
      description,
      descriptionAlt: undefined,
      ...(Object.keys(identity).length === 0 && { pendingChange: placeChange(place, place.pendingChange, { description: null }) }),
    }),
    ...(args.categories && {
      categories: labels(args.categories, 10, 'bad categories'),
    }),
    ...(args.setting && { setting: args.setting }),
    ...(args.priceLevel !== undefined && {
      priceLevel: checkPriceLevel(args.priceLevel),
    }),
    ...(args.tags && { tags: labels(args.tags, 20, 'bad tags') }),
    ...(args.imageUrl !== undefined && imageUrl !== place.imageUrl && { imageUrl, imageCopyId: undefined, imageCrop: undefined }), // a new link gets a new copy, unframed
    ...(args.imageCrop !== undefined && { imageCrop: cleanCrop(args.imageCrop) }),
    ...(args.imageHidden !== undefined && {
      imageHidden: args.imageHidden || undefined,
    }),
    ...(args.tier && {
      tier: args.tier === 'normal' ? undefined : args.tier,
    }),
    ...(args.hypeOverride !== undefined && {
      hypeOverride: args.hypeOverride ?? undefined,
    }),
    // Edited hours lose the OSM source mark, as in the venue form.
    ...pictured,
    ...(hours !== undefined && { hours: hours ? { week: hours.week, ...(hours.unset?.length && { unset: hours.unset }), ...(hours.exceptions?.length && { exceptions: hours.exceptions }) } : undefined }),
    // Another site is one nobody read yet: the finder reads it on its next round (finds.ts `fillPlace`).
    ...(link !== undefined && link !== (place.website ?? null) && { website: link ?? undefined, websiteAt: undefined, websiteKind: undefined }),
    // "Reservieren" on the place's deals (lib/deals.ts publicDeal); null removes.
    ...(bookingUrl !== undefined && { bookingUrl: checkUrl(bookingUrl ?? undefined) }),
    ...(phone !== undefined && { phone: checkPhone(phone ?? undefined) }),
    ...placeAges(place, { ageMin, ageMax }),
    ...(awareness && claim(awareness, [], true)),
  };
  await ctx.db.patch(placeId, patch);
  await noteOrigins(ctx, place, 'admin', user._id);
  await lookAt(ctx, { asAdmin: true, userId: user._id }, 'place', place, placeId);
  if (described) await translateLater(ctx, 'places', placeId);
  if (pictured) await mirrorImages(ctx, [{ table: 'places', id: placeId }]); // imageDoc already dropped a replaced copy
  else if ('imageCopyId' in patch) {
    if (place.imageCopyId) await ctx.storage.delete(place.imageCopyId);
    await mirrorImages(ctx, [{ table: 'places', id: placeId }]);
  }
  // The venue's "you are live" moment: its hidden place goes public. Not for the house organizer's (ours).
  if (status === 'published' && place.status === 'hidden' && place.organizerId && !(await ctx.db.get(place.organizerId))?.isHouse) {
    await notifyOrganizer(ctx, place.organizerId, {
      kind: 'place.published',
      target: placeId,
      targetKind: 'place',
      title: identity.name ?? place.name,
    });
  }
  await audit(ctx, { user }, 'admin.place.update', {
    organizerId: place.organizerId,
    target: placeId,
    detail: Object.keys(patch).join(','),
  });
}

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
    await ctx.db.patch(eventId, {
      tier: tier ?? undefined,
      fitAgeMin: fitAgeMin ?? undefined,
      fitAgeMax: fitAgeMax ?? undefined,
      hypeOverride: forced ?? undefined,
    });
    // The ages of a found event are the detail read's judgement until someone sets others.
    const found = event.fitAgeMin !== undefined || event.fitAgeMax !== undefined ? await creatorOf(ctx, eventId) : null;
    const fit = { fitAgeMin: fitAgeMin ?? undefined, fitAgeMax: fitAgeMax ?? undefined };
    const ages = fixOf('fitAge', factText('fitAge', event), factText('fitAge', fit));
    if (found && ages.was !== ages.now) await note(ctx, { task: 'detail', by: user._id, title: event.title, target: event.dates ?? eventId, fields: [ages], sourceId: found.source._id, placeId: event.placeId });
    await audit(ctx, { user }, 'admin.event.rank', {
      organizerId: event.organizerId,
      target: eventId,
      detail: [tier ?? 'place', fitAgeMin, fitAgeMax, forced ?? 'auto'].join(','),
    });
  },
});

export type HideKind = 'event' | 'deal' | 'series' | 'place';

/**
 * Takes an item out of the feed and out of the `look` lane: an event or place is hidden, a deal paused + rejected, a series
 * rejected with its coming dates hidden. `reason` is kept as `reviewNote` (not on places: theirs belongs to name/address
 * changes). Returns who owns it, for the notice and the demotion. Shared by `hide` and `inbox.pull`.
 */
export async function hideItem(ctx: MutationCtx, user: Doc<'users'>, kind: HideKind, id: string, reviewNote: string | undefined) {
  let organizerId: Id<'organizers'> | undefined;
  let title: string;
  if (kind === 'event') {
    const eventId = ctx.db.normalizeId('events', id);
    const event = eventId ? await ctx.db.get(eventId) : null;
    if (!event) throw new ConvexError('not found');
    organizerId = event.organizerId;
    title = event.title;
    await ctx.db.patch(event._id, { status: 'hidden', reviewNote, unseen: undefined });
  } else if (kind === 'deal') {
    const dealId = ctx.db.normalizeId('deals', id);
    const deal = dealId ? await ctx.db.get(dealId) : null;
    if (!deal) throw new ConvexError('not found');
    organizerId = (await ctx.db.get(deal.placeId))?.organizerId;
    title = deal.title;
    // 'rejected' keeps the venue's pause switch from putting it straight back (manage.setDealStatus).
    await ctx.db.patch(deal._id, {
      status: 'paused',
      review: 'rejected',
      reviewNote,
      unseen: undefined,
    });
  } else if (kind === 'series') {
    const seriesId = ctx.db.normalizeId('eventSeries', id);
    const series = seriesId ? await ctx.db.get(seriesId) : null;
    if (!series) throw new ConvexError('not found');
    organizerId = series.organizerId;
    title = series.title;
    // Rejected: no new dates (series.materialize); the venue's next save sends it back to review.
    await ctx.db.patch(series._id, { review: 'rejected', reviewNote, unseen: undefined });
    // Hidden rows stay, so the daily job never creates those dates again. shortcut: the next 200 dates (8 weeks is far less).
    const dates = await ctx.db
      .query('events')
      .withIndex('by_series_occurrence', (q) => q.eq('seriesId', series._id))
      .order('desc')
      .take(200);
    const now = Date.now();
    await Promise.all(dates.filter((e) => e.startsAt > now && !e.detached && e.status === 'published').map((e) => ctx.db.patch(e._id, { status: 'hidden' })));
  } else {
    const placeId = ctx.db.normalizeId('places', id);
    const place = placeId ? await ctx.db.get(placeId) : null;
    if (!place) throw new ConvexError('not found');
    organizerId = place.organizerId;
    title = place.name;
    // places.reviewNote belongs to name/address changes, so the reason lives in the audit and activity rows only.
    await ctx.db.patch(place._id, { status: 'hidden', unseen: undefined });
  }
  await settle(ctx, id, false, user._id);
  await clearClaim(ctx, claimKey('look', id));
  await audit(ctx, { user }, `admin.${kind}.hide`, {
    organizerId,
    target: id,
    detail: reviewNote,
  });
  return { organizerId, title };
}

/** Take something out of the feed. `reason` goes to the venue (activity row; on events, deals and series also `reviewNote`). The venue drops a trust level. */
export const hide = mutation({
  args: {
    kind: v.union(v.literal('event'), v.literal('deal'), v.literal('place'), v.literal('series')),
    id: v.string(),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, { kind, id, reason }) => {
    const user = await requireAdmin(ctx);
    const reviewNote = checkReason(reason);
    const { organizerId, title } = await hideItem(ctx, user, kind, id, reviewNote);
    if (organizerId) {
      await notifyOrganizer(ctx, organizerId, {
        kind: 'item.hidden',
        target: id,
        targetKind: kind,
        title,
        detail: reviewNote,
      });
    }
    await demote(ctx, user, organizerId, `${kind}.hide ${id}`);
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
  args: {
    organizerId: v.optional(v.id('organizers')),
    target: v.optional(v.string()),
    actorId: v.optional(v.id('users')),
    limit: v.optional(v.number()),
  },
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
