// Venue side of the dashboard (docs/tech/MANAGE.md): my organizers, home, place / event / deal editing.
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { audit, authUserId, isTrusted, needsReview, requireRole, TRUST_AFTER } from './lib/access';
import { claim, formState } from './lib/awareness';
import { publicDeal } from './lib/deals';
import { dealCap } from './lib/redeem';
import { cleanImageUrl, IMAGE_TYPES, imageFor, MAX_IMAGE_BYTES } from './lib/images';
import { mirrorImages } from './mirror';
import { findStockPhoto } from './stock';
import { announce } from './follows';
import { eventChanged } from './changes';
import { deleteLinksOf } from './links';
import { townIdFor } from './cities';
import { checkDeal, checkEvent, checkPriceLevel, checkReason, labels, publishState, text } from './lib/manage';
import { validHours } from './lib/hours';
import { hit } from './lib/rateLimit';
import { fromWallClock, wallClock } from './lib/time';
import { hours as hoursValidator, slot } from './schema';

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
    ageMax: e.ageMax ?? null,
    tier: e.tier ?? null, // null = like its place; set by admins (admin.rankEvent)
    fitAgeMin: e.fitAgeMin ?? null,
    fitAgeMax: e.fitAgeMax ?? null,
    hype: e.hype ?? null, // computed hourly (convex/hype.ts); admins may override it
    hypeOverride: e.hypeOverride ?? null,
    ticketUrl: e.ticketUrl ?? null,
    solo: e.solo ?? false,
    program: e.program ?? [],
    status: e.status,
    review: e.review ?? null,
    reviewNote: e.reviewNote ?? null,
    ...formState(e),
    seriesId: e.seriesId ?? null,
    detached: e.detached ?? false,
  };
}

function dealOut(d: Doc<'deals'>, placeName: string) {
  return {
    ...publicDeal(d),
    // The form edits both texts of a tier, so the variant's perk sits next to the regular one here.
    tiers: [...d.tiers]
      .sort((a, b) => a.minGroupSize - b.minGroupSize)
      .map((t) => ({
        minGroupSize: t.minGroupSize,
        perk: t.perk,
        perkAlcoholFree: t.perkAlcoholFree ?? null,
        condition: t.condition ?? null,
        price: t.price ?? null,
        regularPrice: t.regularPrice ?? null,
      })),
    titleAlcoholFree: d.titleAlcoholFree ?? null,
    _id: d._id,
    placeId: d.placeId,
    placeName,
    validFromDate: d.validFromDate ?? null,
    validToDate: d.validToDate ?? null,
    cap: dealCap(d) ?? null,
    status: d.status,
    review: d.review ?? null,
    reviewNote: d.reviewNote ?? null,
  };
}

// --- Images (docs/tech/DATA_MODEL.md#images) ---

const imageArgs = { imageUrl: v.optional(v.string()), imageId: v.optional(v.id('_storage')), imageHidden: v.optional(v.boolean()) };
type Imaged = Pick<Doc<'places'>, 'imageUrl' | 'imageId' | 'imageHidden'>;

const UPLOAD_FRESH_MS = 24 * 60 * 60 * 1000;

/** Checked image fields; like every other field the form sends all three, so an unset one is cleared. Deletes the upload it replaces. */
async function imageDoc(ctx: MutationCtx, args: Imaged, old?: Imaged & Pick<Doc<'places'>, 'imageCopyId'>) {
  const imageUrl = cleanImageUrl(args.imageUrl);
  if (args.imageUrl?.trim() && !imageUrl) throw new ConvexError('bad image');
  if (args.imageId !== old?.imageId) {
    // The upload URL accepts anything: check what actually arrived.
    const file = args.imageId && (await ctx.db.system.get(args.imageId));
    if (args.imageId && !(file && IMAGE_TYPES.includes(file.contentType ?? '') && file.size <= MAX_IMAGE_BYTES)) throw new ConvexError('bad image');
    // A new picture is a fresh upload: an older file may be another entry's (a former member knows its id), and
    // replacing or deleting this entry would delete it there.
    // shortcut: freshness, not ownership; record the organizer per upload (an `uploads` table) to close the last day too.
    if (file && file._creationTime < Date.now() - UPLOAD_FRESH_MS) throw new ConvexError('bad image');
    if (old?.imageId) await ctx.storage.delete(old.imageId);
  }
  // Our copy of the link (convex/mirror.ts) stays only while the link does; a new link is copied after the save.
  const keep = imageUrl === old?.imageUrl;
  if (!keep && old?.imageCopyId) await ctx.storage.delete(old.imageCopyId);
  return { imageUrl, imageCopyId: keep ? old?.imageCopyId : undefined, imageId: args.imageId, imageHidden: args.imageHidden || undefined };
}

/** The entry's own image fields for its form, plus a URL to show the upload. */
const imageOut = async (ctx: QueryCtx, doc: Imaged) => ({
  imageUrl: doc.imageUrl ?? null,
  imageId: doc.imageId ?? null,
  imageHidden: doc.imageHidden ?? false,
  imagePreview: doc.imageId ? await ctx.storage.getUrl(doc.imageId) : null,
});

/** Where the form POSTs a picked file; the returned storage id is then saved as `imageId` with the entry. */
export const generateImageUploadUrl = mutation({
  args: { organizerId: v.string() },
  handler: async (ctx, { organizerId }) => {
    const access = await gate(ctx, organizerId);
    if (!access.asAdmin) await hit(ctx, 'upload:' + access.organizer._id, 30, 3600_000);
    // shortcut: a file that is uploaded but never saved with an entry stays in storage; add a cleanup job when storage size matters.
    return ctx.storage.generateUploadUrl();
  },
});

const placeNamesOf = async (ctx: QueryCtx, access: Access) =>
  new Map((await placesOf(ctx, access.organizer._id)).map((p) => [p._id, p.name]));

/** The signed-in user's venues. Never throws: the account sheet uses it to decide whether to show "Mein Place". */
export const myOrganizers = query({
  args: {},
  handler: async (ctx) => {
    const userId = await authUserId(ctx);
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
      places: places.map((p) => ({ _id: p._id, name: p.name, status: p.status, pendingChange: p.pendingChange ?? null, reviewNote: p.reviewNote ?? null })),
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
      reviewNote: p.reviewNote ?? null,
      hours: p.hours ?? null,
      ...formState(p),
      ...(await imageOut(ctx, p)),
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
    awareness: v.optional(v.array(v.string())), // every ticked signal; unset = leave them alone
    hours: v.optional(v.union(hoursValidator, v.null())), // unset = leave them alone, null = unknown
    ...imageArgs,
  },
  handler: async (ctx, args) => {
    const access = await gate(ctx, args.organizerId);
    const p = need(await findPlace(ctx, access, args.placeId));
    checkPriceLevel(args.priceLevel);
    if (args.hours && !validHours(args.hours)) throw new ConvexError('bad hours');
    const name = text(args.name, 2, 80, 'bad name');
    const address = text(args.address, 5, 200, 'bad address');
    const changed = name !== p.name || address !== p.address;
    // Name/address of a venue always wait for an admin (impersonation guard); unchanged values leave a waiting change alone.
    // A new change also drops the reason of the last rejected one.
    const identity = !changed
      ? {}
      : { reviewNote: undefined, ...(access.asAdmin ? { name, address, townId: await townIdFor(ctx, p.cityId, address), pendingChange: undefined } : { pendingChange: { name, address } }) };
    await ctx.db.patch(p._id, {
      categories: labels(args.categories, 10, 'bad categories'),
      setting: args.setting,
      priceLevel: args.priceLevel,
      tags: labels(args.tags, 20, 'bad tags'),
      // A venue's new awareness signals wait for an admin; only what is live on this place needs no check (lib/awareness.ts).
      ...(args.awareness && claim(args.awareness, [p.awareness], access.asAdmin)),
      ...(await imageDoc(ctx, args, p)),
      // Opening hours go live at once, no review. Edited hours are the venue's own: the OSM source mark goes.
      ...(args.hours !== undefined && { hours: args.hours ? { week: args.hours.week, ...(args.hours.exceptions?.length && { exceptions: args.hours.exceptions }) } : undefined }),
      verifiedAt: Date.now(),
      ...identity,
    });
    await mirrorImages(ctx, [{ table: 'places', id: p._id }]);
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
  ageMax: v.optional(v.number()),
  ticketUrl: v.optional(v.string()),
  solo: v.optional(v.boolean()),
  program: v.optional(v.array(slot)), // the whole line-up; unset or empty = none
  awareness: v.optional(v.array(v.string())), // every ticked signal; unset = leave them alone
  ...imageArgs,
  draft: v.optional(v.boolean()), // save privately, no review yet
};

/** An event's awareness signals: what its place shows, or an admin approved for this venue before, needs no new check. */
async function eventAwareness(ctx: QueryCtx, access: Access, args: { awareness?: string[]; placeId?: string }, old?: Doc<'events'>) {
  if (!args.awareness) return {};
  const place = args.placeId === undefined ? null : await findPlace(ctx, access, args.placeId);
  return claim(args.awareness, [old?.awareness, place?.awareness, access.organizer.awarenessApproved], access.asAdmin);
}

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
    // The week view shows a thumbnail and skips a series date by its `occurrence`.
    return Promise.all(
      list.map(async (e) => ({ ...eventOut(e, placeNames), image: (await imageFor(ctx, e)).image, occurrence: e.occurrence ?? null })),
    );
  },
});

export const event = query({
  args: { organizerId: v.string(), eventId: v.string() },
  handler: async (ctx, { organizerId, eventId }) => {
    const access = await gate(ctx, organizerId);
    const e = await findEvent(ctx, access, eventId);
    return e && { ...eventOut(e, await placeNamesOf(ctx, access)), ...(await imageOut(ctx, e)) };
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
      ...(await imageDoc(ctx, args)),
      ...(await eventAwareness(ctx, access, args)),
      ...state,
      cityId: access.organizer.cityId,
      organizerId: access.organizer._id,
      source: 'organizer',
      verifiedAt: Date.now(),
    });
    await findStockPhoto(ctx, [{ table: 'events', id: eventId }]);
    await mirrorImages(ctx, [{ table: 'events', id: eventId }]);
    await announce(ctx, 'events', eventId);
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
      ...(await imageDoc(ctx, args, e)),
      ...(await eventAwareness(ctx, access, args, e)),
      ...state,
      ...(publish && { reviewNote: undefined }), // resubmitted: the rejection reason is done
      ...(e.seriesId && { detached: true }), // "only this date": series edits no longer touch it
      verifiedAt: Date.now(),
    });
    await mirrorImages(ctx, [{ table: 'events', id: e._id }]);
    await announce(ctx, 'events', e._id);
    await eventChanged(ctx, e);
    await audit(ctx, access, 'event.update', { organizerId: access.organizer._id, target: e._id });
    return { status: state.status, review: state.review ?? null };
  },
});

/** Cancel a published event (`reason`: optional, shown to guests), un-cancel it, or publish a draft (untrusted venues: send it to review). */
export const setEventStatus = mutation({
  args: { organizerId: v.string(), eventId: v.string(), status: v.union(v.literal('cancelled'), v.literal('published')), reason: v.optional(v.string()) },
  handler: async (ctx, { organizerId, eventId, status, reason }) => {
    const access = await gate(ctx, organizerId);
    const e = need(await findEvent(ctx, access, eventId));
    let state: { status: Doc<'events'>['status']; review: Doc<'events'>['review'] };
    if (e.status === status) state = { status: e.status, review: e.review };
    else if (status === 'cancelled' && e.status === 'published') state = { status, review: undefined };
    // Un-cancelling goes through the same gate as publishing: a cancelled event can be edited without review.
    else if (status === 'published' && (e.status === 'cancelled' || e.status === 'draft')) state = publishState(who(access), e.review, 'published');
    else throw new ConvexError('bad status'); // hidden by an admin, or cancelling a draft
    await ctx.db.patch(e._id, { ...state, ...(e.status !== status && { reviewNote: undefined, cancelReason: status === 'cancelled' ? checkReason(reason) : undefined }) });
    await announce(ctx, 'events', e._id);
    await eventChanged(ctx, e);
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
    if (e.imageId) await ctx.storage.delete(e.imageId);
    if (e.imageCopyId) await ctx.storage.delete(e.imageCopyId);
    await deleteLinksOf(ctx, e._id);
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
  perGuest: v.optional(v.object({ count: v.number(), period: v.union(v.literal('day'), v.literal('week'), v.literal('month'), v.literal('ever')) })),
  cap: v.optional(v.object({ count: v.number(), period: v.union(v.literal('day'), v.literal('week'), v.literal('month')) })),
  rules: v.optional(v.array(v.union(v.literal('perTable'), v.literal('notCombinable'), v.literal('reservation'), v.literal('dineIn')))),
  finePrint: v.optional(v.string()),
  ageMin: v.optional(v.number()), // 16 or 18; unset = no alcohol
  titleAlcoholFree: v.optional(v.string()),
  tiers: v.array(
    v.object({
      minGroupSize: v.number(),
      perk: v.string(),
      perkAlcoholFree: v.optional(v.string()),
      condition: v.optional(v.string()),
      price: v.optional(v.number()),
      regularPrice: v.optional(v.number()),
    }),
  ),
  draft: v.optional(v.boolean()), // save privately, no review yet
};

// The admin's reason stays only while the deal is rejected (a hidden deal is paused + rejected); resubmitting drops it.
const clearNote = (state: { review: Doc<'deals'>['review'] }) => (state.review === 'rejected' ? {} : { reviewNote: undefined });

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
    await announce(ctx, 'deals', dealId);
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
    await ctx.db.patch(d._id, { ...(await dealDoc(ctx, access, args)), ...state, ...clearNote(state) });
    await announce(ctx, 'deals', d._id);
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
    await ctx.db.patch(d._id, { ...state, ...clearNote(state) });
    await announce(ctx, 'deals', d._id);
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
