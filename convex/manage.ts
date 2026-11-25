// Venue side of the dashboard (docs/tech/MANAGE.md): my organizers, home, place / event / deal editing.
import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { audit, isTrusted, needsReview, requireRole, TRUST_AFTER } from './lib/access';
import { publicDeal } from './lib/deals';
import { checkDeal, checkEvent, labels, publishState, text } from './lib/manage';
import { hit } from './lib/rateLimit';
import { fromWallClock, wallClock } from './lib/time';

const setting = v.union(v.literal('indoor'), v.literal('outdoor'), v.literal('mixed'));
const MAX_PLACES = 50;

type Access = Awaited<ReturnType<typeof requireRole>>;

// Ids arrive from URLs as plain strings; a malformed organizer id is the same as a foreign one.
async function gate(ctx: QueryCtx, organizerId: string) {
  const id = ctx.db.normalizeId('organizers', organizerId);
  if (!id) throw new ConvexError('forbidden');
  return requireRole(ctx, id, 'manager');
}

function need<T>(doc: T | null, code = 'not found') {
  if (!doc) throw new ConvexError(code);
  return doc;
}

const who = (access: Access) => ({ asAdmin: access.asAdmin, needsReview: needsReview(access) });
// One venue account must not be able to flood the admin queue.
const limitCreates = (ctx: MutationCtx, access: Access) =>
  access.asAdmin ? undefined : hit(ctx, 'create:' + access.organizer._id, 30, 3600_000);

function placesOf(ctx: QueryCtx, organizerId: Id<'organizers'>) {
  return ctx.db
    .query('places')
    .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
    .take(MAX_PLACES);
}

// The find* helpers return null for unknown ids and for documents of another organizer.
async function findPlace(ctx: QueryCtx, access: Access, id: string) {
  const placeId = ctx.db.normalizeId('places', id);
  const place = placeId ? await ctx.db.get(placeId) : null;
  return place?.organizerId === access.organizer._id ? place : null;
}

async function findEvent(ctx: QueryCtx, access: Access, id: string) {
  const eventId = ctx.db.normalizeId('events', id);
  const event = eventId ? await ctx.db.get(eventId) : null;
  return event?.organizerId === access.organizer._id ? event : null;
}

async function findDeal(ctx: QueryCtx, access: Access, id: string) {
  const dealId = ctx.db.normalizeId('deals', id);
  const deal = dealId ? await ctx.db.get(dealId) : null;
  return deal && (await findPlace(ctx, access, deal.placeId)) ? deal : null;
}

// Every editable field, so the create form can be prefilled from any of these ("Duplizieren", templates).
function eventOut(e: Doc<'events'>, placeNames: Map<Id<'places'>, string>) {
  return {
    _id: e._id,
    title: e.title,
    placeId: e.placeId ?? null,
    placeName: (e.placeId && placeNames.get(e.placeId)) ?? null,
    startsAt: e.startsAt,
    endsAt: e.endsAt ?? null,
    categories: e.categories,
    setting: e.setting,
    isFree: e.isFree,
    priceMin: e.priceMin ?? null,
    priceMax: e.priceMax ?? null,
    ageMin: e.ageMin ?? null,
    ticketUrl: e.ticketUrl ?? null,
    status: e.status,
    review: e.review ?? null,
    seriesId: e.seriesId ?? null,
    detached: e.detached ?? false,
  };
}

function dealOut(d: Doc<'deals'>, placeName: string) {
  return {
    ...publicDeal(d),
    _id: d._id,
    placeId: d.placeId,
    placeName,
    validFromDate: d.validFromDate ?? null,
    validToDate: d.validToDate ?? null,
    maxRedemptionsPerDay: d.maxRedemptionsPerDay ?? null,
    status: d.status,
    review: d.review ?? null,
  };
}

const placeNamesOf = async (ctx: QueryCtx, access: Access) =>
  new Map((await placesOf(ctx, access.organizer._id)).map((p) => [p._id, p.name]));

/** The signed-in user's venues. Never throws: the account sheet uses it to decide whether to show "Mein Laden". */
export const myOrganizers = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    const user = userId ? await ctx.db.get(userId) : null;
    if (!user) return { isAdmin: false, organizers: [] };
    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .take(50);
    const organizers = await Promise.all(
      memberships.map(async (m) => {
        const o = await ctx.db.get(m.organizerId);
        return o && { _id: o._id, name: o.name, role: m.role, trusted: isTrusted(o), status: o.status };
      }),
    );
    return { isAdmin: user.isAdmin ?? false, organizers: organizers.filter((o) => o !== null) };
  },
});

/** "Heute": the organizer, its places, the events of today + 7 days, and all deals. */
export const home = query({
  args: { organizerId: v.string(), now: v.number() },
  handler: async (ctx, { organizerId, now }) => {
    const access = await gate(ctx, organizerId);
    const { organizer } = access;
    const city = await ctx.db.get(organizer.cityId);
    const tz = city?.timezone ?? 'Europe/Berlin';
    const w = wallClock(now, tz);
    // Before 06:00 last night's events still count as "today" (same night rule as the feed).
    const day = w.h < 6 ? w.d - 1 : w.d;
    const from = fromWallClock(w.y, w.m, day, 0, tz);
    const to = fromWallClock(w.y, w.m, day + 8, 0, tz);

    const places = await placesOf(ctx, organizer._id);
    const placeNames = new Map(places.map((p) => [p._id, p.name]));
    const events = await ctx.db
      .query('events')
      .withIndex('by_organizer_start', (q) => q.eq('organizerId', organizer._id).gte('startsAt', from).lt('startsAt', to))
      .take(200);
    const deals = await Promise.all(
      places.map(async (p) => {
        const list = await ctx.db
          .query('deals')
          .withIndex('by_place_status', (q) => q.eq('placeId', p._id))
          .take(50);
        return list.map((d) => dealOut(d, p.name));
      }),
    );

    return {
      organizer: {
        _id: organizer._id,
        name: organizer.name,
        trusted: isTrusted(organizer),
        approvedCount: organizer.approvedCount,
        trustAfter: TRUST_AFTER,
        role: access.role,
        asAdmin: access.asAdmin,
      },
      places: places.map((p) => ({ _id: p._id, name: p.name, status: p.status, pendingChange: p.pendingChange ?? null })),
      events: events.map((e) => eventOut(e, placeNames)),
      deals: deals.flat(),
    };
  },
});

// --- Place ---

export const place = query({
  args: { organizerId: v.string(), placeId: v.string() },
  handler: async (ctx, { organizerId, placeId }) => {
    const p = await findPlace(ctx, await gate(ctx, organizerId), placeId);
    if (!p) return null;
    return {
      _id: p._id,
      name: p.name,
      address: p.address,
      categories: p.categories,
      setting: p.setting,
      priceLevel: p.priceLevel,
      tags: p.tags,
      status: p.status,
      verifiedAt: p.verifiedAt,
      pendingChange: p.pendingChange ?? null,
    };
  },
});

export const updatePlace = mutation({
  args: {
    organizerId: v.string(),
    placeId: v.string(),
    name: v.string(),
    address: v.string(),
    categories: v.array(v.string()),
    setting,
    priceLevel: v.number(),
    tags: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const access = await gate(ctx, args.organizerId);
    const p = need(await findPlace(ctx, access, args.placeId));
    if (![1, 2, 3].includes(args.priceLevel)) throw new ConvexError('bad price level');
    const name = text(args.name, 2, 80, 'bad name');
    const address = text(args.address, 5, 200, 'bad address');
    const changed = name !== p.name || address !== p.address;
    // Name/address of a venue always wait for an admin (impersonation guard); unchanged values leave a waiting change alone.
    const identity = !changed ? {} : access.asAdmin ? { name, address, pendingChange: undefined } : { pendingChange: { name, address } };
    await ctx.db.patch(p._id, {
      categories: labels(args.categories, 10, 'bad categories'),
      setting: args.setting,
      priceLevel: args.priceLevel,
      tags: labels(args.tags, 20, 'bad tags'),
      verifiedAt: Date.now(),
      ...identity,
    });
    await audit(ctx, access, 'place.update', { organizerId: access.organizer._id, target: p._id });
    return { pendingChange: changed && !access.asAdmin };
  },
});

// --- Events ---

const eventFields = {
  title: v.string(),
  placeId: v.optional(v.string()),
  startsAt: v.number(),
  endsAt: v.optional(v.number()),
  categories: v.array(v.string()),
  setting,
  isFree: v.boolean(),
  priceMin: v.optional(v.number()),
  priceMax: v.optional(v.number()),
  ageMin: v.optional(v.number()),
  ticketUrl: v.optional(v.string()),
  draft: v.optional(v.boolean()), // save privately, no review yet
};

async function eventDoc(ctx: QueryCtx, access: Access, args: Parameters<typeof checkEvent>[0] & { placeId?: string; setting: Doc<'events'>['setting'] }) {
  return {
    ...checkEvent(args),
    setting: args.setting,
    placeId: args.placeId === undefined ? undefined : need(await findPlace(ctx, access, args.placeId), 'bad place')._id,
  };
}

/** Upcoming: soonest first. Past: latest first; the "Aus früherem Event" template picker. */
export const events = query({
  args: { organizerId: v.string(), scope: v.union(v.literal('upcoming'), v.literal('past')), now: v.number() },
  handler: async (ctx, { organizerId, scope, now }) => {
    const access = await gate(ctx, organizerId);
    const byStart = ctx.db.query('events').withIndex('by_organizer_start', (q) => {
      const own = q.eq('organizerId', access.organizer._id);
      return scope === 'upcoming' ? own.gte('startsAt', now) : own.lt('startsAt', now);
    });
    const list = await (scope === 'upcoming' ? byStart.take(100) : byStart.order('desc').take(50));
    const placeNames = await placeNamesOf(ctx, access);
    return list.map((e) => eventOut(e, placeNames));
  },
});

export const event = query({
  args: { organizerId: v.string(), eventId: v.string() },
  handler: async (ctx, { organizerId, eventId }) => {
    const access = await gate(ctx, organizerId);
    const e = await findEvent(ctx, access, eventId);
    return e && eventOut(e, await placeNamesOf(ctx, access));
  },
});

export const createEvent = mutation({
  args: { organizerId: v.string(), ...eventFields },
  handler: async (ctx, args) => {
    const access = await gate(ctx, args.organizerId);
    await limitCreates(ctx, access);
    const state = args.draft ? { status: 'draft' as const, review: undefined } : publishState(who(access), undefined, 'published');
    const eventId = await ctx.db.insert('events', {
      ...(await eventDoc(ctx, access, args)),
      ...state,
      cityId: access.organizer.cityId,
      organizerId: access.organizer._id,
      source: 'organizer',
      verifiedAt: Date.now(),
    });
    await audit(ctx, access, 'event.create', { organizerId: access.organizer._id, target: eventId });
    return { eventId, status: state.status, review: state.review ?? null };
  },
});

export const updateEvent = mutation({
  args: { organizerId: v.string(), eventId: v.string(), ...eventFields },
  handler: async (ctx, args) => {
    const access = await gate(ctx, args.organizerId);
    const e = need(await findEvent(ctx, access, args.eventId));
    // A draft is published (or sent / resubmitted to review) by saving it, unless it is a private draft saved as draft again.
    // A live event of a venue that is not trusted yet goes back to review when edited (else approval of one harmless
    // item, or a claim, would let it rewrite live content unseen).
    const publish = e.status === 'draft' ? !(args.draft && !e.review) : e.status === 'published' && needsReview(access);
    const state = publish ? publishState(who(access), e.review, 'published') : { status: e.status, review: e.review };
    await ctx.db.patch(e._id, {
      ...(await eventDoc(ctx, access, args)),
      ...state,
      ...(e.seriesId && { detached: true }), // "only this date": series edits no longer touch it
      verifiedAt: Date.now(),
    });
    await audit(ctx, access, 'event.update', { organizerId: access.organizer._id, target: e._id });
    return { status: state.status, review: state.review ?? null };
  },
});

/** Cancel a published event, un-cancel it, or publish a draft (untrusted venues: send it to review). */
export const setEventStatus = mutation({
  args: { organizerId: v.string(), eventId: v.string(), status: v.union(v.literal('cancelled'), v.literal('published')) },
  handler: async (ctx, { organizerId, eventId, status }) => {
    const access = await gate(ctx, organizerId);
    const e = need(await findEvent(ctx, access, eventId));
    let state: { status: Doc<'events'>['status']; review: Doc<'events'>['review'] };
    if (e.status === status) state = { status: e.status, review: e.review };
    else if (status === 'cancelled' && e.status === 'published') state = { status, review: undefined };
    else if (status === 'published' && e.status === 'cancelled') state = { status, review: undefined };
    else if (status === 'published' && e.status === 'draft') state = publishState(who(access), e.review, 'published');
    else throw new ConvexError('bad status'); // hidden by an admin, or cancelling a draft
    await ctx.db.patch(e._id, state);
    await audit(ctx, access, 'event.status', { organizerId: access.organizer._id, target: e._id, detail: state.status });
    return { status: state.status, review: state.review ?? null };
  },
});

export const deleteEvent = mutation({
  args: { organizerId: v.string(), eventId: v.string() },
  handler: async (ctx, { organizerId, eventId }) => {
    const access = await gate(ctx, organizerId);
    const e = need(await findEvent(ctx, access, eventId));
    // shortcut: drafts only (never public, so in no plan); plans have no by-event index. Add one to allow deleting unused published events.
    // Series drafts are excluded: the daily job would create them again. Skip the date instead.
    if (e.status !== 'draft' || e.seriesId) throw new ConvexError('bad status');
    await ctx.db.delete(e._id);
    await audit(ctx, access, 'event.delete', { organizerId: access.organizer._id, target: e._id, detail: e.title });
  },
});

// --- Deals ---

const dealFields = {
  placeId: v.string(),
  title: v.string(),
  description: v.optional(v.string()),
  validWeekdays: v.array(v.number()),
  validFromTime: v.optional(v.string()),
  validToTime: v.optional(v.string()),
  validFromDate: v.optional(v.number()),
  validToDate: v.optional(v.number()),
  maxRedemptionsPerDay: v.optional(v.number()),
  requiresAge18: v.boolean(),
  tiers: v.array(
    v.object({
      minGroupSize: v.number(),
      perk: v.string(),
      price: v.optional(v.number()),
      regularPrice: v.optional(v.number()),
    }),
  ),
  draft: v.optional(v.boolean()), // save privately, no review yet
};

async function dealDoc(ctx: QueryCtx, access: Access, args: Parameters<typeof checkDeal>[0] & { placeId: string }) {
  return { ...checkDeal(args), placeId: need(await findPlace(ctx, access, args.placeId), 'bad place')._id };
}

export const deal = query({
  args: { organizerId: v.string(), dealId: v.string() },
  handler: async (ctx, { organizerId, dealId }) => {
    const access = await gate(ctx, organizerId);
    const d = await findDeal(ctx, access, dealId);
    return d && dealOut(d, (await ctx.db.get(d.placeId))?.name ?? '');
  },
});

export const createDeal = mutation({
  args: { organizerId: v.string(), ...dealFields },
  handler: async (ctx, args) => {
    const access = await gate(ctx, args.organizerId);
    await limitCreates(ctx, access);
    const state = args.draft ? { status: 'draft' as const, review: undefined } : publishState(who(access), undefined, 'active');
    const dealId = await ctx.db.insert('deals', { ...(await dealDoc(ctx, access, args)), ...state });
    await audit(ctx, access, 'deal.create', { organizerId: access.organizer._id, target: dealId });
    return { dealId, status: state.status, review: state.review ?? null };
  },
});

export const updateDeal = mutation({
  args: { organizerId: v.string(), dealId: v.string(), ...dealFields },
  handler: async (ctx, args) => {
    const access = await gate(ctx, args.organizerId);
    const d = need(await findDeal(ctx, access, args.dealId));
    const publish = d.status === 'draft' ? !(args.draft && !d.review) : needsReview(access); // same rule as updateEvent
    const state = publish ? publishState(who(access), d.review, 'active') : { status: d.status, review: d.review };
    await ctx.db.patch(d._id, { ...(await dealDoc(ctx, access, args)), ...state });
    await audit(ctx, access, 'deal.update', { organizerId: access.organizer._id, target: d._id });
    return { status: state.status, review: state.review ?? null };
  },
});

/** The pause switch. Activating a draft publishes it (untrusted venues: sends it to review). */
export const setDealStatus = mutation({
  args: { organizerId: v.string(), dealId: v.string(), status: v.union(v.literal('active'), v.literal('paused')) },
  handler: async (ctx, { organizerId, dealId, status }) => {
    const access = await gate(ctx, organizerId);
    const d = need(await findDeal(ctx, access, dealId));
    let state: { status: Doc<'deals'>['status']; review: Doc<'deals'>['review'] };
    if (d.status === status) state = { status: d.status, review: d.review };
    else if (d.status === 'draft') {
      if (status === 'paused') throw new ConvexError('bad status');
      state = publishState(who(access), d.review, 'active');
    } else if (status === 'active' && d.review) state = publishState(who(access), d.review, 'active'); // hidden by an admin: back to review
    else state = { status, review: d.review }; // the pause switch
    await ctx.db.patch(d._id, state);
    await audit(ctx, access, 'deal.status', { organizerId: access.organizer._id, target: d._id, detail: state.status });
    return { status: state.status, review: state.review ?? null };
  },
});

export const deleteDeal = mutation({
  args: { organizerId: v.string(), dealId: v.string() },
  handler: async (ctx, { organizerId, dealId }) => {
    const access = await gate(ctx, organizerId);
    const d = need(await findDeal(ctx, access, dealId));
    if (d.status === 'active') throw new ConvexError('bad status'); // pause it first
    await ctx.db.delete(d._id);
    await audit(ctx, access, 'deal.delete', { organizerId: access.organizer._id, target: d._id, detail: d.title });
  },
});
