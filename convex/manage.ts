// Venue side of the dashboard (docs/tech/MANAGE.md): my organizers, home, place / event / deal editing.
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { internal } from './_generated/api';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { approvedEdit } from './admin';
import { markLongRun } from './lib/longRun';
import { binItem } from './lib/bin';
import { audit, gateManager as gate, isTrusted, limitCreates, marksUnseen, needsReview, optionalUser, requireRole, TRUST_AFTER } from './lib/access';
import { BLOCK_MAX, dealBlock } from './lib/redeem';
import { claim, formState, signals } from './lib/awareness';
import { dealPhase, publicDeal, shadowedBy } from './lib/deals';
import { noteEdit } from './lib/findStats';
import { cleanCrop, cleanImageUrl, IMAGE_TYPES, imageFor, MAX_IMAGE_BYTES } from './lib/images';
import { flagDuplicate } from './finds';
import { mirrorImages } from './mirror';
import { lookAt } from './moderation';
import { findStockPhoto } from './stock';
import { announce } from './follows';
import { eventChanged } from './changes';
import { townIdFor } from './cities';
import { placesNamed } from './requests';
import { canHost, checkDeal, checkEvent, checkPhone, checkPriceLevel, checkPublishAt, checkReason, checkUrl, holdBack, labels, newDescription, placeAges, placeChange, publishState, text } from './lib/manage';
import { checkDescription } from './lib/description';
import { translateLater } from './descriptions';
import { noteOrigins } from './lib/facts';
import { noteWritten } from './lib/note';
import { dayRanges, formatRanges, validHours, withDate } from './lib/hours';
import { changedFields } from './lib/inbox';
import { trustOf } from './lib/trust';
import { placeGaps } from './lib/placeGaps';
import { hit } from './lib/rateLimit';
import { publishedOf } from './lib/legal';
import { newsOf } from './lib/legalGist';
import { termsFrom } from './lib/terms';
import { CITY_TZ, DAY, feedWindow, fromWallClock, HOUR, nightOf, wallClock } from './lib/time';
import schema, { hours as hoursValidator, imageCrop, imageFields, setting, slot } from './schema';

const MAX_PLACES = 50;

type Access = Awaited<ReturnType<typeof requireRole>>;

function need<T>(doc: T | null, code = 'not found') {
  if (!doc) throw new ConvexError(code);
  return doc;
}

const who = (access: Access) => ({ asAdmin: access.asAdmin, needsReview: needsReview(access) });

/** Who saved, for the moderation (`lookAt`). */
export const saver = (access: Access) => ({ asAdmin: access.asAdmin, userId: access.user._id });

/** A save that leaves the item live, by a venue at level `trusted`: an admin looks at it afterwards (the `look` lane). */
const unseen = (access: Access, live: boolean) => (live && marksUnseen(access) ? { unseen: true as const } : {});

async function placesOf(ctx: QueryCtx, organizerId: Id<'organizers'>) {
  const places = await ctx.db
    .query('places')
    .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
    .take(MAX_PLACES);
  return places.filter((p) => !p.binnedAt);
}

// The find* helpers return null for unknown ids, for documents of another organizer, and for what is in the bin
// (convex/bin.ts): nothing changes there. `binned`: the reading of one thing, whose page shows it in the bin.
async function findPlace(ctx: QueryCtx, access: Access, id: string, binned = false) {
  const placeId = ctx.db.normalizeId('places', id);
  const place = placeId ? await ctx.db.get(placeId) : null;
  return place?.organizerId === access.organizer._id && (binned || !place.binnedAt) ? place : null;
}

/** The place an event may be at, own or not (lib/manage.ts `canHost`). `had`: the place it is at already. Also the series'. */
export async function hostPlace(ctx: QueryCtx, organizer: Doc<'organizers'>, id: string, had?: Id<'places'>) {
  const placeId = ctx.db.normalizeId('places', id);
  const place = placeId ? await ctx.db.get(placeId) : null;
  return need(place && !place.binnedAt && canHost(place, organizer, had) ? place : null, 'bad place');
}

async function findEvent(ctx: QueryCtx, access: Access, id: string, binned = false) {
  const eventId = ctx.db.normalizeId('events', id);
  const event = eventId ? await ctx.db.get(eventId) : null;
  return event?.organizerId === access.organizer._id && (binned || !event.binnedAt) ? event : null;
}

async function findDeal(ctx: QueryCtx, access: Access, id: string, binned = false) {
  const dealId = ctx.db.normalizeId('deals', id);
  const deal = dealId ? await ctx.db.get(dealId) : null;
  const place = deal && (binned || !deal.binnedAt) && (await findPlace(ctx, access, deal.placeId, binned));
  return place ? { ...deal!, placeName: place.name } : null;
}

// Every editable field, so the create form can be prefilled from any of these ("Duplizieren", templates).
function eventOut(e: Doc<'events'>, placeNames: Map<Id<'places'>, string>) {
  return {
    _id: e._id,
    title: e.title,
    subtitle: e.subtitle ?? null,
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
    description: e.description ?? null,
    status: e.status,
    publishAt: e.publishAt ?? null, // a draft that goes live by itself then
    tickets: e.tickets ?? null,
    review: e.review ?? null,
    reviewNote: e.reviewNote ?? null,
    ...formState(e),
    seriesId: e.seriesId ?? null,
    detached: e.detached ?? false,
  };
}

function dealOut(d: Doc<'deals'>, placeName: string) {
  const deal = publicDeal(d);
  return {
    ...deal,
    // The form edits both texts of a tier, so the variant's perk sits next to the regular one here (group sizes are unique).
    tiers: deal.tiers.map((t) => ({ ...t, perkAlcoholFree: d.tiers.find((x) => x.minGroupSize === t.minGroupSize)?.perkAlcoholFree ?? null })),
    titleAlcoholFree: d.titleAlcoholFree ?? null,
    _id: d._id,
    placeId: d.placeId,
    placeName,
    validFromDate: d.validFromDate ?? null,
    validToDate: d.validToDate ?? null,
    status: d.status,
    publishAt: d.publishAt ?? null, // a draft that goes live by itself then
    resumeAt: d.resumeAt ?? null, // "Pause bis morgen": it switches itself back on then
    review: d.review ?? null,
    reviewNote: d.reviewNote ?? null,
    campaignId: d.campaignId ?? null, // a brand's round (convex/campaigns.ts): the venue pauses or removes it, the terms are not its own
    // Its goods: 'open' not there yet, 'there', 'out' reported gone. The round only runs while they are there.
    stock: !d.campaignId ? null : d.stockOutAt ? ('out' as const) : d.stockAt ? ('there' as const) : ('open' as const),
  };
}

// --- Images (docs/tech/DATA_MODEL.md#images) ---

const { imageUrl, imageId, imageHidden } = imageFields;
// imageCrop: null clears it; unset (builds before 1.26) keeps it while the picture stays.
export const imageArgs = { imageUrl, imageId, imageHidden, imageCrop: v.optional(v.union(imageCrop, v.null())) }; // the copies (imageCopyId, stockImage) are ours, never sent
type Imaged = Pick<Doc<'places'>, 'imageUrl' | 'imageId' | 'imageHidden' | 'imageCrop'>;

const UPLOAD_FRESH_MS = DAY;

/** Checked image fields; like every other field the form sends all three, so an unset one is cleared. Deletes the upload it replaces. */
export async function imageDoc(ctx: MutationCtx, args: Omit<Imaged, 'imageCrop'> & { imageCrop?: Imaged['imageCrop'] | null }, old?: Imaged & Pick<Doc<'places'>, 'imageCopyId' | 'imageCredit'>) {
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
  // The credit of a picture the finder took (docs/tech/FINDS.md) belongs to that link only.
  // A crop frames one picture: a new upload or link starts unframed unless the form framed it.
  const imageCrop = args.imageCrop === undefined ? (keep && args.imageId === old?.imageId ? old?.imageCrop : undefined) : cleanCrop(args.imageCrop);
  return { imageUrl, imageCopyId: keep ? old?.imageCopyId : undefined, imageCredit: keep ? old?.imageCredit : undefined, imageId: args.imageId, imageHidden: args.imageHidden || undefined, imageCrop };
}

/** The entry's own image fields for its form, plus a URL to show the upload. */
export const imageOut = async (ctx: QueryCtx, doc: Imaged) => ({
  imageUrl: doc.imageUrl ?? null,
  imageId: doc.imageId ?? null,
  imageHidden: doc.imageHidden ?? false,
  imageCrop: doc.imageCrop ?? null,
  imagePreview: doc.imageId ? await ctx.storage.getUrl(doc.imageId) : null,
});

/** Where the form POSTs a picked file; the returned storage id is then saved as `imageId` with the entry. */
export const generateImageUploadUrl = mutation({
  args: { organizerId: v.string() },
  handler: async (ctx, { organizerId }) => {
    const access = await gate(ctx, organizerId);
    if (!access.asAdmin) await hit(ctx, 'upload:' + access.organizer._id, 30, HOUR);
    // shortcut: a file that is uploaded but never saved with an entry stays in storage; add a cleanup job when storage size matters.
    return ctx.storage.generateUploadUrl();
  },
});

/** The names of the places the events are at: the organizer's own, and those of others they are guests at. */
async function placeNamesOf(ctx: QueryCtx, own: Doc<'places'>[], events: Doc<'events'>[]) {
  const names = new Map(own.map((p) => [p._id, p.name]));
  const others = [...new Set(events.flatMap((e) => (e.placeId && !names.has(e.placeId) ? [e.placeId] : [])))];
  for (const p of await Promise.all(others.map((id) => ctx.db.get(id)))) if (p) names.set(p._id, p.name);
  return names;
}

/** The signed-in user's venues. Never throws: the account sheet uses it to decide whether to show "Mein Place". */
export const myOrganizers = query({
  args: {},
  handler: async (ctx) => {
    const user = await optionalUser(ctx);
    if (!user) return { isAdmin: false, organizers: [] };
    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .take(50);
    const all = await publishedOf(ctx, 'partners');
    const news = all[0];
    const organizers = await Promise.all(
      memberships.map(async (m) => {
        const o = await ctx.db.get(m.organizerId);
        // terms: the Partnerbedingungen an owner has yet to accept, null = none. What changed is told since the version they accepted. `from`: when the venue area waits for that (0 = now, null = no date yet).
        const due = o && !o.isHouse && (o.terms?.version ?? '') < news.version;
        return o && { _id: o._id, name: o.name, role: m.role, trusted: isTrusted(o), status: o.status, terms: due ? { ...newsOf(all, o.terms?.version), gistDe: news.gistDe, gistEn: news.gistEn, from: termsFrom(o) } : null };
      }),
    );
    return { isAdmin: user.isAdmin ?? false, organizers: organizers.filter((o) => o !== null) };
  },
});

/**
 * A place's hours tonight, for "Nur heute anders": `own` = said for this date alone, `usual` = its weekday's (null:
 * nobody knows, or a public holiday nobody confirmed), [] = closed. `eventsOnly`: it has no usual hours, on purpose.
 */
function todayOf(p: Doc<'places'>, now: number, tz: string) {
  const date = nightOf(now, tz);
  const [y, m, d] = date.split('-').map(Number);
  const own = p.hours?.exceptions?.find((e) => e.date === date)?.ranges ?? null;
  const week = withDate(p.hours, date, null);
  return { own, usual: week ? dayRanges(week, wallClock(fromWallClock(y, m, d, 12, tz), tz)) : null, eventsOnly: !!p.hours?.eventsOnly };
}

/** "Heute": the organizer, its places, the events of today + 7 days, and all deals. */
export const home = query({
  args: { organizerId: v.string(), now: v.number() },
  handler: async (ctx, { organizerId, now }) => {
    const access = await gate(ctx, organizerId);
    const { organizer } = access;
    const city = await ctx.db.get(organizer.cityId);
    const tz = city?.timezone ?? CITY_TZ;
    // Before 06:00 last night's events still count as "today" (same night rule as the feed).
    const [y, m, d] = nightOf(now, tz).split('-').map(Number);
    const from = fromWallClock(y, m, d, 0, tz);
    const to = fromWallClock(y, m, d + 8, 0, tz);

    const places = await placesOf(ctx, organizer._id);
    const events = await ctx.db
      .query('events')
      .withIndex('by_organizer_start', (q) => q.eq('organizerId', organizer._id).gte('startsAt', from).lt('startsAt', to))
      .filter((q) => q.eq(q.field('binnedAt'), undefined))
      .take(200);
    const placeNames = await placeNamesOf(ctx, places, events);
    const deals = await Promise.all(
      places.map(async (p) => {
        const list = await ctx.db
          .query('deals')
          .withIndex('by_place_status', (q) => q.eq('placeId', p._id))
          .filter((q) => q.eq(q.field('binnedAt'), undefined))
          .take(50);
        const running = list.filter((d) => d.status === 'active' && !d.review);
        return list.map((d) => ({
          ...dealOut(d, p.name),
          // Where it stands, so "Heute" never calls a deal running that guests don't get (lib/deals.ts): past its
          // last night, before its first, or behind another deal of the place tonight (that one's title).
          phase: dealPhase(d, now, tz),
          behind: running.includes(d) ? shadowedBy(d, running.filter((x) => x !== d), now, tz) : null,
        }));
      }),
    );

    return {
      organizer: {
        _id: organizer._id,
        name: organizer.name,
        since: organizer._creationTime, // when we accepted the venue
        trusted: isTrusted(organizer),
        trust: trustOf(organizer), // 'new' | 'trusted' | 'partner' (docs/tech/ADMIN.md)
        approvedCount: organizer.approvedCount,
        trustAfter: TRUST_AFTER,
        role: access.role,
        asAdmin: access.asAdmin,
      },
      places: places.map((p) => ({ _id: p._id, name: p.name, status: p.status, pendingChange: p.pendingChange ?? null, reviewNote: p.reviewNote ?? null, gaps: placeGaps(p), hasLink: !!p.handle, today: todayOf(p, now, tz) })),
      events: events.map((e) => eventOut(e, placeNames)),
      deals: deals.flat(),
    };
  },
});

/** The venue's places for pickers (event, deal and series forms). */
export const places = query({
  args: { organizerId: v.string() },
  handler: async (ctx, { organizerId }) =>
    (await placesOf(ctx, (await gate(ctx, organizerId)).organizer._id)).map((p) => ({ _id: p._id, name: p.name, status: p.status })),
});

/** "Anderer Place" in the event and series forms: published places of the organizer's city, its own left out. */
export const searchPlaces = query({
  args: { organizerId: v.string(), text: v.string() },
  handler: async (ctx, { organizerId, text }) => {
    const { organizer } = await gate(ctx, organizerId);
    return (await placesNamed(ctx, organizer.cityId, text)).filter((p) => p.organizerId !== organizer._id).map((p) => ({ _id: p._id, name: p.name, address: p.address }));
  },
});

/** The setup checklist on "Heute": does the first place have a picture, is any event coming up (beyond "Heute"'s 7 days too)? */
export const checklist = query({
  args: { organizerId: v.string(), now: v.number() },
  handler: async (ctx, { organizerId, now }) => {
    const { organizer } = await gate(ctx, organizerId);
    const [first, next] = await Promise.all([
      ctx.db
        .query('places')
        .withIndex('by_organizer', (q) => q.eq('organizerId', organizer._id))
        .filter((q) => q.eq(q.field('binnedAt'), undefined))
        .first(),
      ctx.db
        .query('events')
        .withIndex('by_organizer_start', (q) => q.eq('organizerId', organizer._id).gte('startsAt', now))
        .filter((q) => q.eq(q.field('binnedAt'), undefined))
        .first(),
    ]);
    return { hasPicture: !!(first?.imageId || first?.imageUrl), hasUpcoming: !!next };
  },
});

// --- Place ---

export const place = query({
  args: { organizerId: v.string(), placeId: v.string() },
  handler: async (ctx, { organizerId, placeId }) => {
    const p = await findPlace(ctx, await gate(ctx, organizerId), placeId, true);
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
      description: p.description ?? null, // the live text; one waiting for review is in pendingChange.description
      pendingChange: p.pendingChange ?? null,
      reviewNote: p.reviewNote ?? null,
      hours: p.hours ?? null,
      dealBlock: dealBlock(p),
      gaps: placeGaps(p),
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
    description: v.optional(v.string()), // unset = leave it alone (builds before descriptions), '' clears
    ...imageArgs,
  },
  handler: async (ctx, { organizerId, placeId, imageUrl, imageId, imageHidden, imageCrop, ...fields }) => {
    const access = await gate(ctx, organizerId);
    const p = need(await findPlace(ctx, access, placeId));
    // The form sends the picture group whole: an unset field of it is cleared.
    const { pendingChange } = await patchPlace(ctx, access, p, { ...fields, image: { imageUrl, imageId, imageHidden, imageCrop } });
    return { pendingChange };
  },
});

/** The deal blocker of a place (convex/lib/redeem.ts DealBlock): live at once, it only ever narrows what guests get. */
export const setDealBlock = mutation({
  args: { organizerId: v.string(), placeId: v.string(), days: v.number(), scope: v.union(v.literal('deal'), v.literal('place')) },
  handler: async (ctx, { organizerId, placeId, days, scope }) => {
    const access = await gate(ctx, organizerId);
    const p = need(await findPlace(ctx, access, placeId));
    if (!Number.isInteger(days) || days < 0 || days > BLOCK_MAX) throw new ConvexError('bad limit');
    await ctx.db.patch(p._id, { dealBlock: { days, scope } });
    await audit(ctx, access, 'place.dealBlock', { organizerId: access.organizer._id, target: p._id, detail: `${days} ${scope}` });
  },
});

type PlacePatch = Partial<Pick<Doc<'places'>, 'name' | 'address' | 'categories' | 'setting' | 'priceLevel' | 'tags' | 'description'>> & {
  bookingUrl?: string | null; // null removes; both are for "Reservieren" on a deal (lib/deals.ts publicDeal)
  phone?: string | null;
  ageMin?: number | null; // the age lock; null clears that end
  ageMax?: number | null;
  awareness?: string[];
  hours?: NonNullable<Doc<'places'>['hours']> | null;
  image?: Parameters<typeof imageDoc>[1];
};

/**
 * A venue's save of its place, by the form (every field) or by one fact (`facts.patchPlace`): what is not sent stays.
 * Name and address wait for an admin, and so do an untrusted venue's description and new awareness claims; the rest is
 * live. `detail`: for the audit row. Returns what now waits.
 */
export async function patchPlace(ctx: MutationCtx, access: Access, p: Doc<'places'>, args: PlacePatch, detail?: string) {
  if (args.priceLevel !== undefined) checkPriceLevel(args.priceLevel);
  if (args.hours && !validHours(args.hours)) throw new ConvexError('bad hours');
  // A link guests are sent to is not a new venue's to set (it could point anywhere and nothing reviews it): we set it
  // for them, like the website, until their entries go live at once. The phone number is theirs from the start.
  if (args.bookingUrl !== undefined && needsReview(access)) throw new ConvexError('forbidden');
  const name = args.name === undefined ? p.name : text(args.name, 2, 80, 'bad name');
  const address = args.address === undefined ? p.address : text(args.address, 5, 200, 'bad address');
  const changed = name !== p.name || address !== p.address;
  const description = args.description === undefined ? p.description : checkDescription(args.description);
  const described = description !== p.description;
  // A new text of a venue at level `new` waits like name/address; clearing it is harmless and goes live at once.
  const describedLater = described && description !== undefined && needsReview(access);
  // Name/address of a venue always wait for an admin (impersonation guard); unchanged values leave a waiting change alone.
  // A new change also drops the reason of the last rejected one. An admin's values are live and settle what waited for them.
  const pendingChange = placeChange(access.asAdmin && changed ? { name, address } : p, p.pendingChange, {
    ...(changed && { name, address }),
    ...(described && { description: describedLater ? description : null }),
  });
  const identity = {
    pendingChange,
    ...((changed || describedLater) && { reviewNote: undefined }),
    ...(changed && access.asAdmin && { name, address, townId: await townIdFor(ctx, p.cityId, address) }),
    // A trusted venue's text is live at once and lands in the inbox's `look` lane.
    ...(described && !describedLater && { description, descriptionAlt: undefined, ...(marksUnseen(access) && { unseen: true as const }) }),
  };
  // A venue's new awareness signals wait for an admin; only what is live on this place needs no check (lib/awareness.ts).
  const claimed = args.awareness && claim(args.awareness, [p.awareness], access.asAdmin);
  await ctx.db.patch(p._id, {
    ...(args.categories && { categories: labels(args.categories, 10, 'bad categories') }),
    ...(args.setting && { setting: args.setting }),
    ...(args.priceLevel !== undefined && { priceLevel: args.priceLevel }),
    ...(args.tags && { tags: labels(args.tags, 20, 'bad tags') }),
    // Live at once (the link only from a venue we no longer review, see above): "Reservieren" on the Place's own deals.
    ...(args.bookingUrl !== undefined && { bookingUrl: checkUrl(args.bookingUrl ?? undefined) }),
    ...(args.phone !== undefined && { phone: checkPhone(args.phone ?? undefined) }),
    ...placeAges(p, args),
    ...claimed,
    ...(args.image && (await imageDoc(ctx, args.image, p))),
    // Opening hours go live at once, no review. Edited hours are the venue's own: the OSM source mark goes.
    ...(args.hours !== undefined && { hours: args.hours ? { week: args.hours.week, ...(args.hours.unset?.length && { unset: args.hours.unset }), ...(args.hours.eventsOnly && { eventsOnly: true as const }), ...(args.hours.exceptions?.length && { exceptions: args.hours.exceptions }) } : undefined }),
    verifiedAt: Date.now(),
    ...identity,
  });
  if (args.image) await mirrorImages(ctx, [{ table: 'places', id: p._id }]);
  await lookAt(ctx, saver(access), 'place', p, p._id);
  if (described && !describedLater) await translateLater(ctx, 'places', p._id);
  if (describedLater) await noteWritten(ctx, access.user._id, 'draft', p.name, description, { placeId: p._id }); // waits, so no fact changed yet
  await noteOrigins(ctx, p, access.asAdmin ? 'admin' : 'venue', access.user._id);
  await audit(ctx, access, 'place.update', { organizerId: access.organizer._id, target: p._id, ...(detail && { detail }) });
  const waits = (changed || describedLater) && !access.asAdmin;
  return { pendingChange: waits, waiting: waits || !!claimed?.awarenessPending };
}

// --- Events ---

const eventFields = {
  title: v.string(),
  subtitle: v.optional(v.string()), // the line under the title; unset = leave it alone (older builds), '' clears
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
  description: v.optional(v.string()), // unset = leave it alone (builds before descriptions), '' clears
  awareness: v.optional(v.array(v.string())), // every ticked signal; unset = leave them alone
  ...imageArgs,
  draft: v.optional(v.boolean()), // save privately, no review yet
  publishAt: v.optional(v.number()), // "Später veröffentlichen": live by itself then; unset = now
};

/**
 * An event's awareness signals: what its own place shows, or an admin approved for this venue before, needs no new
 * check. Somebody else's place vouches for nothing, and an event that moves to one is checked anew.
 */
export async function eventAwareness(ctx: QueryCtx, access: Access, args: { awareness?: string[]; placeId?: string }, old?: Doc<'events'>) {
  const place = args.placeId === undefined ? null : await findPlace(ctx, access, args.placeId);
  const away = args.placeId !== undefined && !place && args.placeId !== old?.placeId; // moves to a place that is not its own
  const wanted = args.awareness ?? (away && old ? signals(old.awareness, old.awarenessPending) : undefined);
  if (!wanted) return {};
  return claim(wanted, [away ? undefined : old?.awareness, place?.awareness, access.organizer.awarenessApproved], access.asAdmin);
}

async function eventDoc(ctx: QueryCtx, access: Access, args: Parameters<typeof checkEvent>[0] & { placeId?: string; setting: Doc<'events'>['setting'] }, had?: Id<'places'>) {
  return {
    ...checkEvent(args),
    setting: args.setting,
    placeId: args.placeId === undefined ? undefined : (await hostPlace(ctx, access.organizer, args.placeId, had))._id,
  };
}

/** Upcoming: soonest first. Past: latest first; the "Aus früherem Event" template picker. */
export const events = query({
  args: { organizerId: v.string(), scope: v.union(v.literal('upcoming'), v.literal('past')), now: v.number() },
  handler: async (ctx, { organizerId, scope, now }) => {
    const access = await gate(ctx, organizerId);
    const byStart = ctx.db
      .query('events')
      .withIndex('by_organizer_start', (q) => {
        const own = q.eq('organizerId', access.organizer._id);
        return scope === 'upcoming' ? own.gte('startsAt', now) : own.lt('startsAt', now);
      })
      .filter((q) => q.eq(q.field('binnedAt'), undefined));
    const list = await (scope === 'upcoming' ? byStart.take(100) : byStart.order('desc').take(50));
    const placeNames = await placeNamesOf(ctx, await placesOf(ctx, access.organizer._id), list);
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
    const e = await findEvent(ctx, access, eventId, true);
    const place = e?.placeId ? await ctx.db.get(e.placeId) : null; // one name, not all 50 places
    return e && { ...eventOut(e, new Map(place ? [[place._id, place.name]] : [])), ...(await imageOut(ctx, e)) };
  },
});

export const createEvent = mutation({
  args: { organizerId: v.string(), ...eventFields },
  handler: async (ctx, args) => {
    const access = await gate(ctx, args.organizerId);
    await limitCreates(ctx, access);
    const publishAt = args.draft ? undefined : checkPublishAt(args.publishAt, Date.now(), args.startsAt);
    const state = args.draft ? { status: 'draft' as const, review: undefined } : holdBack(publishState(who(access), undefined, 'published'), publishAt);
    const eventId = await ctx.db.insert('events', {
      ...(await eventDoc(ctx, access, args)),
      ...(await imageDoc(ctx, args)),
      ...(await eventAwareness(ctx, access, args)),
      ...state,
      ...later(access, publishAt),
      ...unseen(access, state.status === 'published'),
      cityId: access.organizer.cityId,
      organizerId: access.organizer._id,
      source: 'organizer',
      verifiedAt: Date.now(),
    });
    await publishThen(ctx, 'events', eventId, publishAt);
    await markLongRun(ctx, eventId);
    if (args.description?.trim()) await translateLater(ctx, 'events', eventId);
    await noteWritten(ctx, access.user._id, 'draft', args.title, args.description, {});
    await findStockPhoto(ctx, [{ table: 'events', id: eventId }]);
    await mirrorImages(ctx, [{ table: 'events', id: eventId }]);
    await lookAt(ctx, saver(access), 'event', null, eventId);
    await announce(ctx, 'events', eventId);
    await flagDuplicate(ctx, 'events', eventId);
    await audit(ctx, access, 'event.create', { organizerId: access.organizer._id, target: eventId });
    return { eventId, status: state.status, review: state.review ?? null, publishAt: publishAt ?? null };
  },
});

export const updateEvent = mutation({
  args: { organizerId: v.string(), eventId: v.string(), ...eventFields },
  handler: async (ctx, args) => {
    const access = await gate(ctx, args.organizerId);
    const e = need(await findEvent(ctx, access, args.eventId));
    // Its page stays public and the notice about it goes out in minutes: nothing new goes on it that nobody looked at.
    if (e.status === 'cancelled' && needsReview(access)) throw new ConvexError('event cancelled');
    // A draft is published (or sent / resubmitted to review) by saving it, unless it is a private draft saved as draft again.
    // A live event of a venue that is not trusted yet goes back to review when edited (else approval of one harmless
    // item, or a claim, would let it rewrite live content unseen).
    const publish = e.status === 'draft' ? !(args.draft && !e.review) : e.status === 'published' && needsReview(access);
    // Only what is not out yet can still wait for its moment.
    const publishAt = e.status === 'draft' && publish ? checkPublishAt(args.publishAt, Date.now(), args.startsAt) : undefined;
    const state = publish ? holdBack(publishState(who(access), e.review, 'published'), publishAt) : { status: e.status, review: e.review };
    // An admin saving a waiting event ("Anpassen & freigeben") approves it.
    const approving = access.asAdmin && e.review === 'pending';
    const doc = { ...(await eventDoc(ctx, access, args, e.placeId)), ...(await imageDoc(ctx, args, e)) };
    const described = newDescription(e, doc);
    await ctx.db.patch(e._id, {
      ...doc,
      ...(described && { descriptionAlt: undefined }),
      ...(await eventAwareness(ctx, access, args, e)),
      ...state,
      ...later(access, publishAt),
      ...(publish && { reviewNote: undefined }), // resubmitted: the rejection reason is done
      ...(e.seriesId && { detached: true }), // "only this date": series edits no longer touch it
      ...unseen(access, state.status === 'published'),
      ...(approving && { unseen: undefined }),
      verifiedAt: Date.now(),
    });
    await publishThen(ctx, 'events', e._id, publishAt);
    await markLongRun(ctx, e._id);
    if (described) await translateLater(ctx, 'events', e._id);
    if (access.asAdmin) await noteEdit(ctx, e); // what an admin changed of a found event counts against its source
    await noteOrigins(ctx, e, access.asAdmin ? 'admin' : 'venue', access.user._id);
    await mirrorImages(ctx, [{ table: 'events', id: e._id }]);
    await lookAt(ctx, saver(access), 'event', e, e._id);
    await announce(ctx, 'events', e._id);
    await eventChanged(ctx, e);
    await audit(ctx, access, 'event.update', { organizerId: access.organizer._id, target: e._id });
    // The finder's events are not the venue's submission (as in admin.ts decide): no trust point, no notice.
    if (approving) await approvedEdit(ctx, access.user, 'event', e._id, e.source === 'organizer' ? e.organizerId : undefined, doc.title, changedFields(e, doc), publishAt);
    return { status: state.status, review: state.review ?? null, publishAt: publishAt ?? null };
  },
});

/** Cancel a published event (`reason`: optional, shown to guests), un-cancel it, or publish a draft (untrusted venues: send it to review). */
export const setEventStatus = mutation({
  args: { organizerId: v.string(), eventId: v.string(), status: v.union(v.literal('cancelled'), v.literal('published')), reason: v.optional(v.string()) },
  handler: async (ctx, { organizerId, eventId, status, reason }) => {
    const access = await gate(ctx, organizerId);
    return switchEvent(ctx, access, need(await findEvent(ctx, access, eventId)), status, reason);
  },
});

/** `setEventStatus` for an event that is known (`setToday` cancels with it too). */
async function switchEvent(ctx: MutationCtx, access: Access, e: Doc<'events'>, status: 'cancelled' | 'published', reason?: string) {
  // A series we hid, or still look at, must not come back date by date (as series.unskip).
  if (status === 'published' && e.seriesId && !access.asAdmin && (await ctx.db.get(e.seriesId))?.review) throw new ConvexError('series in review');
  let state: { status: Doc<'events'>['status']; review: Doc<'events'>['review'] };
  if (e.status === status) state = { status: e.status, review: e.review };
  else if (status === 'cancelled' && e.status === 'published') state = { status, review: undefined };
  // Approved and waiting for its moment: out now, nobody looks twice.
  else if (status === 'published' && e.status === 'draft' && e.publishOk && !e.review) state = { status, review: undefined };
  // Un-cancelling goes through the same gate as publishing: a cancelled event can be edited without review.
  else if (status === 'published' && (e.status === 'cancelled' || e.status === 'draft')) state = publishState(who(access), e.review, 'published');
  else throw new ConvexError('bad status'); // hidden by an admin, or cancelling a draft
  await ctx.db.patch(e._id, {
    ...state,
    publishAt: undefined,
    publishOk: undefined,
    ...(e.status !== status && { reviewNote: undefined, cancelReason: status === 'cancelled' ? checkReason(reason) : undefined }),
    ...unseen(access, e.status === 'draft' && state.status === 'published'),
  });
  await lookAt(ctx, saver(access), 'event', e, e._id);
  await announce(ctx, 'events', e._id);
  await eventChanged(ctx, e);
  await audit(ctx, access, 'event.status', { organizerId: access.organizer._id, target: e._id, detail: state.status });
  return { status: state.status, review: state.review ?? null };
}

/** "Ausverkauft" / "Nur noch Abendkasse" (null: there are tickets again). Live at once and without a review: it only ever says less. A series date stays the series'. */
export const setTickets = mutation({
  args: { organizerId: v.string(), eventId: v.string(), tickets: v.union(v.literal('soldOut'), v.literal('door'), v.null()) },
  handler: async (ctx, { organizerId, eventId, tickets }) => {
    const access = await gate(ctx, organizerId);
    const e = need(await findEvent(ctx, access, eventId));
    await ctx.db.patch(e._id, { tickets: tickets ?? undefined });
    await audit(ctx, access, 'event.tickets', { organizerId: access.organizer._id, target: e._id, detail: tickets ?? 'open' });
  },
});

// --- "Später veröffentlichen" (docs/tech/MANAGE.md "Publish later") ---

/** The two fields of a save with a later moment; both are cleared by any other save. */
const later = (access: Access, publishAt: number | undefined) => ({ publishAt, publishOk: publishAt !== undefined && access.asAdmin ? (true as const) : undefined });

/** Wakes `publishDue` at that moment. A moment that was changed since leaves its old run with nothing to do. */
export async function publishThen(ctx: MutationCtx, table: 'events' | 'deals', id: Id<'events'> | Id<'deals'>, at: number | undefined) {
  if (at !== undefined) await ctx.scheduler.runAt(at, internal.manage.publishDue, { table, id });
}

/**
 * The moment is there: the draft goes live, unless it was changed, taken back or is still in review (then the approval
 * puts it out). A venue that lost its trust since has it looked at first, unless an admin already did.
 */
export const publishDue = internalMutation({
  args: { table: v.union(v.literal('events'), v.literal('deals')), id: v.union(v.id('events'), v.id('deals')) },
  returns: v.null(),
  handler: async (ctx, { table, id }) => {
    const x = await ctx.db.get(id);
    // In the bin: its restore wakes this again (lib/binKinds/events.ts).
    if (!x || x.binnedAt || x.status !== 'draft' || x.review || x.publishAt === undefined || x.publishAt > Date.now()) return null;
    const event = table === 'events' ? (x as Doc<'events'>) : null;
    const organizerId = event ? event.organizerId : (await ctx.db.get((x as Doc<'deals'>).placeId))?.organizerId;
    const organizer = organizerId ? await ctx.db.get(organizerId) : null;
    const level = !x.publishOk && organizer ? trustOf(organizer) : 'partner';
    const waits = level === 'new' || organizer?.status === 'suspended';
    await ctx.db.patch(id, {
      ...(waits ? { review: 'pending' as const } : { status: event ? ('published' as const) : ('active' as const) }),
      publishAt: undefined,
      publishOk: undefined,
      ...(level === 'trusted' && !waits && { unseen: true as const }),
    });
    if (waits) return null;
    // What an admin approved was looked at then.
    if (!x.publishOk) await lookAt(ctx, { asAdmin: false }, event ? 'event' : 'deal', x, id);
    await announce(ctx, table, id);
    return null;
  },
});

/**
 * "Nur heute anders": tonight's hours of one place (`ranges`, [] = closed, null = as usual again), and with them what
 * can't happen then: `cancel`, tonight's events there, and `pause`, its deals, which come back by themselves in the
 * morning. All or nothing. Live at once like every change of the hours, and it leaves the rest of the week alone (its
 * source too: one evening is no answer to the week). Returns what stood for tonight before, for the undo.
 */
export const setToday = mutation({
  args: { organizerId: v.string(), placeId: v.string(), ranges: v.union(v.array(v.object({ from: v.number(), to: v.number() })), v.null()), cancel: v.optional(v.array(v.string())), pause: v.optional(v.array(v.string())), reason: v.optional(v.string()) },
  handler: async (ctx, { organizerId, placeId, ranges, cancel = [], pause = [], reason }) => {
    const access = await gate(ctx, organizerId);
    const p = need(await findPlace(ctx, access, placeId));
    const tz = (await ctx.db.get(p.cityId))?.timezone ?? CITY_TZ;
    const date = nightOf(Date.now(), tz);
    const before = p.hours?.exceptions?.find((e) => e.date === date)?.ranges ?? null;
    const hours = withDate(p.hours, date, ranges);
    if (hours && !validHours(hours)) throw new ConvexError('bad hours');
    await ctx.db.patch(p._id, { hours });
    for (const id of cancel) {
      const e = need(await findEvent(ctx, access, id));
      if (e.placeId !== p._id || nightOf(e.startsAt, tz) !== date) throw new ConvexError('bad status');
      await switchEvent(ctx, access, e, 'cancelled', reason);
    }
    for (const id of pause) {
      const d = need(await findDeal(ctx, access, id));
      if (d.placeId !== p._id) throw new ConvexError('bad status');
      await switchDeal(ctx, access, d, 'paused', true);
    }
    await audit(ctx, access, 'place.today', { organizerId: access.organizer._id, target: p._id, detail: ranges === null ? 'usual' : formatRanges(ranges) || 'closed' });
    return { before };
  },
});

/**
 * "Löschen": into the bin (convex/bin.ts), any status; back with "Wiederherstellen" for 30 days, then gone with all
 * that hangs off it. A series date stays in the bin until its series goes: the daily job does not make it again, as
 * its occurrence is still taken. Same name and args as before the bin, for older builds.
 */
export const deleteEvent = mutation({
  args: { organizerId: v.string(), eventId: v.string() },
  handler: async (ctx, { organizerId, eventId }) => {
    const access = await gate(ctx, organizerId);
    const e = need(await findEvent(ctx, access, eventId));
    return binItem(ctx, access, 'event', e);
  },
});

// --- Deals ---

const dealFields = {
  ...schema.tables.deals.validator.omit('placeId', 'maxRedemptionsPerDay', 'requiresAge18', 'status', 'resumeAt', 'review', 'reviewNote', 'announcedAt', 'unseen', 'publishOk', 'campaignId', 'brand', 'stockAt', 'stockOutAt').fields,
  // A venue's own limit: 'ever' is a campaign's (convex/campaigns.ts).
  cap: v.optional(v.object({ count: v.number(), period: v.union(v.literal('day'), v.literal('week'), v.literal('month')) })),
  placeId: v.string(),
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
    const d = await findDeal(ctx, access, dealId, true);
    return d && dealOut(d, d.placeName);
  },
});

export const createDeal = mutation({
  args: { organizerId: v.string(), ...dealFields },
  handler: async (ctx, args) => {
    const access = await gate(ctx, args.organizerId);
    await limitCreates(ctx, access);
    const publishAt = args.draft ? undefined : checkPublishAt(args.publishAt, Date.now(), args.validToDate);
    const state = args.draft ? { status: 'draft' as const, review: undefined } : holdBack(publishState(who(access), undefined, 'active'), publishAt);
    const dealId = await ctx.db.insert('deals', { ...(await dealDoc(ctx, access, args)), ...state, ...later(access, publishAt), ...unseen(access, state.status === 'active') });
    await publishThen(ctx, 'deals', dealId, publishAt);
    await lookAt(ctx, saver(access), 'deal', null, dealId);
    await announce(ctx, 'deals', dealId);
    await audit(ctx, access, 'deal.create', { organizerId: access.organizer._id, target: dealId });
    return { dealId, status: state.status, review: state.review ?? null, publishAt: publishAt ?? null };
  },
});

export const updateDeal = mutation({
  args: { organizerId: v.string(), dealId: v.string(), ...dealFields },
  handler: async (ctx, args) => {
    const access = await gate(ctx, args.organizerId);
    const d = need(await findDeal(ctx, access, args.dealId));
    if (d.campaignId) throw new ConvexError('campaign deal'); // its terms are the campaign's (convex/campaigns.ts)
    const publish = d.status === 'draft' ? !(args.draft && !d.review) : needsReview(access); // same rule as updateEvent
    const publishAt = d.status === 'draft' && publish ? checkPublishAt(args.publishAt, Date.now(), args.validToDate) : undefined;
    const state = publish ? holdBack(publishState(who(access), d.review, 'active'), publishAt) : { status: d.status, review: d.review };
    const approving = access.asAdmin && d.review === 'pending'; // "Anpassen & freigeben", as in updateEvent
    const doc = await dealDoc(ctx, access, args);
    await ctx.db.patch(d._id, { ...doc, ...state, ...later(access, publishAt), ...clearNote(state), ...unseen(access, state.status === 'active'), ...(approving && { unseen: undefined }) });
    await publishThen(ctx, 'deals', d._id, publishAt);
    await lookAt(ctx, saver(access), 'deal', d, d._id);
    await announce(ctx, 'deals', d._id);
    await audit(ctx, access, 'deal.update', { organizerId: access.organizer._id, target: d._id });
    if (approving) await approvedEdit(ctx, access.user, 'deal', d._id, access.organizer._id, doc.title, changedFields(d, doc), publishAt);
    return { status: state.status, review: state.review ?? null, publishAt: publishAt ?? null };
  },
});

async function dealTz(ctx: QueryCtx, deal: Doc<'deals'>) {
  const place = await ctx.db.get(deal.placeId);
  return ((place && (await ctx.db.get(place.cityId))) || null)?.timezone ?? CITY_TZ;
}

/**
 * The pause switch. Activating a draft publishes it (untrusted venues: sends it to review). `untilMorning` with
 * 'paused' ("Pause bis morgen"): the deal switches itself back on when this night ends (06:00), so a venue that pauses
 * on a full night need not remember to. A deal past its last date can't be switched on ('deal ended'): it needs new dates.
 */
export const setDealStatus = mutation({
  args: { organizerId: v.string(), dealId: v.string(), status: v.union(v.literal('active'), v.literal('paused')), untilMorning: v.optional(v.boolean()) },
  handler: async (ctx, { organizerId, dealId, status, untilMorning }) => {
    const access = await gate(ctx, organizerId);
    return switchDeal(ctx, access, need(await findDeal(ctx, access, dealId)), status, untilMorning);
  },
});

/** `setDealStatus` for a deal that is known. */
async function switchDeal(ctx: MutationCtx, access: Access, d: Doc<'deals'>, status: 'active' | 'paused', untilMorning?: boolean) {
  const now = Date.now();
  const tz = await dealTz(ctx, d);
  if (status === 'active' && d.status !== 'active' && dealPhase(d, now, tz) === 'ended') throw new ConvexError('deal ended');
  // A brand's round runs only while its goods are at the venue (convex/campaigns.ts `stock`).
  if (status === 'active' && d.campaignId && (!d.stockAt || d.stockOutAt)) throw new ConvexError('no stock');
  let state: { status: Doc<'deals'>['status']; review: Doc<'deals'>['review'] };
  if (d.status === status) state = { status: d.status, review: d.review };
  else if (d.status === 'draft') {
    if (status === 'paused') throw new ConvexError('bad status');
    state = d.publishOk && !d.review ? { status, review: undefined } : publishState(who(access), d.review, 'active');
  } else if (status === 'active' && d.review) state = publishState(who(access), d.review, 'active'); // hidden by an admin: back to review
  else state = { status, review: d.review }; // the pause switch
  // Any other change of the switch forgets the timer (its job then finds nothing to do).
  const resumeAt = state.status === 'paused' && !state.review && untilMorning ? feedWindow('tonight', now, tz)[1] : undefined;
  await ctx.db.patch(d._id, { ...state, resumeAt, publishAt: undefined, publishOk: undefined, ...clearNote(state), ...unseen(access, d.status === 'draft' && state.status === 'active') });
  if (resumeAt) await ctx.scheduler.runAt(resumeAt, internal.manage.resumeDeal, { dealId: d._id });
  await lookAt(ctx, saver(access), 'deal', d, d._id);
  await announce(ctx, 'deals', d._id);
  await audit(ctx, access, 'deal.status', { organizerId: access.organizer._id, target: d._id, detail: resumeAt ? 'paused until morning' : state.status });
  return { status: state.status, review: state.review ?? null, resumeAt: resumeAt ?? null };
}

/** "Pause bis morgen" is over: the deal runs again, unless the venue or an admin touched the switch since. */
export const resumeDeal = internalMutation({
  args: { dealId: v.id('deals') },
  handler: async (ctx, { dealId }) => {
    const d = await ctx.db.get(dealId);
    if (d?.status === 'paused' && !d.binnedAt && !d.review && d.resumeAt !== undefined && d.resumeAt <= Date.now()) await ctx.db.patch(d._id, { status: 'active', resumeAt: undefined });
  },
});

/**
 * Daily, when the night is over: a deal past its last date is switched off, so nothing lists it as running; its row
 * on "Heute" says "Abgelaufen". Guests never got it anyway (`dealValidAt`).
 * Every active deal, a page at a time (the next page is its own run). Only a deal with a last date costs a read, of
 * its place, once per place; the cities' time zones are read once per page.
 */
export const endDeals = internalMutation({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, { cursor }) => {
    const now = Date.now();
    const page = await ctx.db
      .query('deals')
      .withIndex('by_status', (q) => q.eq('status', 'active'))
      .paginate({ cursor: cursor ?? null, numItems: END_PAGE });
    const zones = new Map((await ctx.db.query('cities').take(200)).map((c) => [c._id as string, c.timezone]));
    const places = new Map<string, Promise<Doc<'places'> | null>>();
    const placeOf = (id: Id<'places'>) => places.get(id) ?? places.set(id, ctx.db.get(id)).get(id)!;
    for (const d of page.page) {
      if (d.validToDate === undefined) continue;
      const tz = zones.get((await placeOf(d.placeId))?.cityId ?? '') ?? CITY_TZ;
      if (dealPhase(d, now, tz) === 'ended') await ctx.db.patch(d._id, { status: 'paused' });
    }
    if (!page.isDone) await ctx.scheduler.runAfter(0, internal.manage.endDeals, { cursor: page.continueCursor });
  },
});
const END_PAGE = 500;

export const deleteDeal = mutation({
  args: { organizerId: v.string(), dealId: v.string() },
  handler: async (ctx, { organizerId, dealId }) => {
    const access = await gate(ctx, organizerId);
    const { placeName: _, ...d } = need(await findDeal(ctx, access, dealId));
    // Into the bin, paused there; a brand's deal with rounds given can't go (lib/binKinds/events.ts `checkDeal`).
    return binItem(ctx, access, 'deal', d);
  },
});
