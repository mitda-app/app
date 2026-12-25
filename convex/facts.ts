// One fact at a time (docs/tech/ADMIN.md "Rework v4: the fact contract"): the card of a place or an event with every
// fact's state and origin, and patches that change only what is sent. Admins and the venue's managers call the same
// functions; the venue's review rules (convex/manage.ts) apply to the venue.
//
// CONTRACT: the args and return types below are what the screens are built against. Change them only together with
// src/screens/manage/facts/ and the ADMIN.md section.
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import { patchPlace as adminPatchPlace } from './admin';
import { eventChanged } from './changes';
import { translateLater } from './descriptions';
import { answerHours, waitingHours } from './draftPage';
import { nightAge, OWN_SOURCES } from './finds';
import { announce } from './follows';
import { markLongRun } from './lib/longRun';
import { audit, ensureHouse, marksUnseen, needsReview, requireRole, requireUser } from './lib/access';
import { claim } from './lib/awareness';
import { EVENT_FACTS, eventFacts, expectOf, noteOrigins, PLACE_FACTS, placeFacts, type EventCard, type PlaceCard } from './lib/facts';
import { noteEdit } from './lib/findStats';
import { imageFor } from './lib/images';
import { checkEvent, newDescription, publishState } from './lib/manage';
import { placeGaps } from './lib/placeGaps';
import { eventAwareness, imageArgs, imageDoc, imageOut, patchPlace as venuePatchPlace } from './manage';
import { lookAt } from './moderation';
import { mirrorImages } from './mirror';
import { hours as hoursValidator, setting } from './schema';

/** Admins act as us (`access` null: live at once); everyone else must be manager or up of the row's venue ('forbidden'). */
async function sideOf(ctx: QueryCtx, user: Doc<'users'>, organizerId: Id<'organizers'> | undefined) {
  if (user.isAdmin) return { side: 'admin' as const, access: null };
  if (!organizerId) throw new ConvexError('forbidden');
  return { side: 'venue' as const, access: await requireRole(ctx, organizerId, 'manager') };
}

// The part of a card that `expect` is compared on: from the stored row alone, the same for the query and the patch.
const placeFields = (p: Doc<'places'>) => ({
  ...{ name: p.name, address: p.address, lat: p.lat, lng: p.lng, categories: p.categories, tags: p.tags, setting: p.setting, priceLevel: p.priceLevel },
  ...{ hours: p.hours ?? null, ageMin: p.ageMin ?? null, ageMax: p.ageMax ?? null, description: p.description ?? null, website: p.website ?? null, bookingUrl: p.bookingUrl ?? null, phone: p.phone ?? null },
  ...{ awareness: p.awareness ?? [], awarenessPending: p.awarenessPending ?? [], awarenessNote: p.awarenessNote ?? null },
});

const eventFields = (e: Doc<'events'>) => ({
  ...{ title: e.title, subtitle: e.subtitle ?? null, startsAt: e.startsAt, endsAt: e.endsAt ?? null, placeId: e.placeId ?? null, categories: e.categories, setting: e.setting },
  ...{ isFree: e.isFree, priceMin: e.priceMin ?? null, priceMax: e.priceMax ?? null, ageMin: e.ageMin ?? null, ageMax: e.ageMax ?? null },
  ...{ ticketUrl: e.ticketUrl ?? null, description: e.description ?? null },
  ...{ awareness: e.awareness ?? [], awarenessPending: e.awarenessPending ?? [], awarenessNote: e.awarenessNote ?? null },
});

const unknownFact = (facts: readonly string[], known: readonly string[]) => facts.some((f) => !known.includes(f));

/** A place's card. Admin, or manager and up of its venue; null when it is gone. */
export const place = query({
  args: { placeId: v.string() },
  handler: async (ctx, { placeId }): Promise<PlaceCard | null> => {
    const user = await requireUser(ctx, true);
    const id = ctx.db.normalizeId('places', placeId);
    const p = id && (await ctx.db.get(id));
    if (!p) return null;
    const { side, access } = await sideOf(ctx, user, p.organizerId);
    const [organizer, finds] = await Promise.all([
      p.organizerId ? ctx.db.get(p.organizerId) : null,
      ctx.db
        .query('finds')
        .withIndex('by_place', (q) => q.eq('placeId', p._id))
        .take(20),
    ]);
    // OpenStreetMap brought the place when its find is as old as the place, or older (it asked first). A later find
    // only matched a place we had: that one's values are a person's.
    const spot = finds.find((f) => f.spot && f._creationTime < p._creationTime + 1000)?.spot;
    const hoursDraft = access ? waitingHours(p) : null; // read off their website: theirs to say yes to (convex/draftPage.ts)
    const facts = placeFacts(p, { spot, person: organizer && !organizer.isHouse ? 'venue' : 'admin' });
    return {
      ...{ _id: p._id, side, organizerId: p.organizerId ?? null, organizerName: organizer?.name ?? null, status: p.status },
      canBook: !access || !needsReview(access),
      ...placeFields(p),
      ...(await imageOut(ctx, p)),
      image: (await imageFor(ctx, p)).image,
      ...{ pendingChange: p.pendingChange ?? null, reviewNote: p.reviewNote ?? null, gaps: placeGaps(p), verifiedAt: p.verifiedAt },
      hoursDraft,
      facts: hoursDraft ? { ...facts, hours: { state: 'guess', origin: 'ai' } } : facts,
    };
  },
});

/** An event's card. Admin, or manager and up of its venue; null when it is gone. */
export const event = query({
  args: { eventId: v.string() },
  handler: async (ctx, { eventId }): Promise<EventCard | null> => {
    const user = await requireUser(ctx, true);
    const id = ctx.db.normalizeId('events', eventId);
    const e = id && (await ctx.db.get(id));
    if (!e) return null;
    const { side } = await sideOf(ctx, user, e.organizerId);
    const [organizer, at, finds] = await Promise.all([
      e.organizerId ? ctx.db.get(e.organizerId) : null,
      e.placeId ? ctx.db.get(e.placeId) : null,
      OWN_SOURCES.includes(e.source)
        ? []
        : ctx.db
            .query('finds')
            .withIndex('by_event', (q) => q.eq('eventId', e._id))
            .take(50),
    ]);
    // The find of the source that brought it: the earliest one of a source (as lib/findStats.ts counts them).
    const find = finds.find((f) => f.sourceId && f.fact);
    const reader = (find?.sourceId && (await ctx.db.get(find.sourceId))?.reader) || null;
    const placePicture = !at || at.imageHidden ? null : at.imageId || at.imageUrl ? 'own' : at.stockImage ? 'stock' : null;
    return {
      ...{ _id: e._id, side, cityId: e.cityId, organizerId: e.organizerId ?? null, organizerName: organizer?.name ?? null },
      ...{ status: e.status, review: e.review ?? null, reviewNote: e.reviewNote ?? null, source: e.source, sourceUrl: e.sourceUrl ?? null, reader, seriesId: e.seriesId ?? null },
      ...eventFields(e),
      ...{ placeName: at?.name ?? null, program: e.program ?? [] },
      ...(await imageOut(ctx, e)),
      image: (await imageFor(ctx, e, at)).image,
      facts: eventFacts(e, { fact: find?.fact, edits: find?.edits, reader, nightAge: nightAge(at), placePicture }),
    };
  },
});

/**
 * Changes only the facts that are sent. `expect`: `expectOf(card, keys)` of the card the editor showed; a stored value
 * that differs throws 'changed' (leave it out to save anyway). `confirm`: facts a person looked at and found right
 * (their origin becomes this side's; nothing else changes). An admin's patch is live at once and settles a venue's
 * waiting change of that fact; a venue's name, address, (untrusted) description and new awareness claims wait.
 * `waiting`: this patch now waits for review.
 */
export const patchPlace = mutation({
  args: {
    placeId: v.string(),
    expect: v.optional(v.string()),
    confirm: v.optional(v.array(v.string())),
    name: v.optional(v.string()),
    address: v.optional(v.string()),
    lat: v.optional(v.number()), // admin only, with lng
    lng: v.optional(v.number()),
    categories: v.optional(v.array(v.string())),
    tags: v.optional(v.array(v.string())),
    setting: v.optional(setting),
    priceLevel: v.optional(v.number()),
    hours: v.optional(v.union(hoursValidator, v.null())), // null = unknown
    ageMin: v.optional(v.union(v.number(), v.null())), // the age lock: null = no limit at that end
    ageMax: v.optional(v.union(v.number(), v.null())),
    description: v.optional(v.string()), // '' clears
    website: v.optional(v.union(v.string(), v.null())), // admin only; null removes
    bookingUrl: v.optional(v.union(v.string(), v.null())), // admins and venues past review (`canBook`); null removes
    phone: v.optional(v.union(v.string(), v.null())),
    awareness: v.optional(v.array(v.string())), // every ticked signal
    image: v.optional(v.object(imageArgs)), // the picture group's state, whole
  },
  handler: async (ctx, { placeId, expect, confirm = [], ...sent }): Promise<{ waiting: boolean }> => {
    const user = await requireUser(ctx, true);
    const id = ctx.db.normalizeId('places', placeId);
    const p = id && (await ctx.db.get(id));
    const { side, access } = await sideOf(ctx, user, p?.organizerId);
    if (!p) throw new ConvexError('not found');
    const keys = Object.keys(sent);
    if (unknownFact(confirm, PLACE_FACTS)) throw new ConvexError('bad fact');
    if (expect !== undefined && expect !== expectOf(placeFields(p), keys)) throw new ConvexError('changed');
    let waiting = false;
    // "Stimmt so" at hours that still wait: they go live now, as they were read.
    const agreed = access && confirm.includes('hours') ? waitingHours(p) : null;
    if (agreed) await venuePatchPlace(ctx, access!, p, { hours: agreed }, 'hours');
    if (keys.length > 0 && access) {
      const { website, lat, lng, ...own } = sent;
      if (website !== undefined || lat !== undefined || lng !== undefined) throw new ConvexError('forbidden'); // the pin and the website are ours to set
      waiting = (await venuePatchPlace(ctx, access, p, own, keys.join(','))).waiting;
    } else if (keys.length > 0) await adminPatchPlace(ctx, user, { placeId: p._id, ...sent });
    if (agreed || keys.includes('hours')) await answerHours(ctx, p, user._id);
    if (confirm.length > 0) {
      await noteOrigins(ctx, p, side, user._id, confirm);
      await audit(ctx, access ?? { user }, access ? 'place.confirm' : 'admin.place.confirm', { organizerId: p.organizerId, target: p._id, detail: confirm.join(',') });
    }
    return { waiting };
  },
});

/**
 * The same for an event. null clears an optional fact. A venue at trust level "new" that edits a live event sends it
 * back to review, as its form does: `review` says so. An admin's patch of a waiting event does NOT approve it (the
 * decision stays its own tap); the date of a series it changes becomes detached.
 */
export const patchEvent = mutation({
  args: {
    eventId: v.string(),
    expect: v.optional(v.string()),
    confirm: v.optional(v.array(v.string())),
    title: v.optional(v.string()),
    subtitle: v.optional(v.union(v.string(), v.null())), // the line under the title, part of the `title` fact; null or '' clears
    startsAt: v.optional(v.number()),
    endsAt: v.optional(v.union(v.number(), v.null())),
    placeId: v.optional(v.union(v.string(), v.null())),
    categories: v.optional(v.array(v.string())),
    setting: v.optional(setting),
    isFree: v.optional(v.boolean()),
    priceMin: v.optional(v.union(v.number(), v.null())),
    priceMax: v.optional(v.union(v.number(), v.null())),
    ageMin: v.optional(v.union(v.number(), v.null())),
    ageMax: v.optional(v.union(v.number(), v.null())),
    ticketUrl: v.optional(v.union(v.string(), v.null())),
    description: v.optional(v.string()), // '' clears
    awareness: v.optional(v.array(v.string())),
    image: v.optional(v.object(imageArgs)),
  },
  handler: async (ctx, { eventId, expect, confirm = [], ...sent }): Promise<{ review: boolean }> => {
    const user = await requireUser(ctx, true);
    const id = ctx.db.normalizeId('events', eventId);
    const e = id && (await ctx.db.get(id));
    const { side, access } = await sideOf(ctx, user, e?.organizerId);
    if (!e) throw new ConvexError('not found');
    const keys = Object.keys(sent);
    if (unknownFact(confirm, EVENT_FACTS)) throw new ConvexError('bad fact');
    if (expect !== undefined && expect !== expectOf(eventFields(e), keys)) throw new ConvexError('changed');
    let review = false;
    if (keys.length > 0) {
      // The sent facts laid over the stored ones, through the form's checks as a whole (a price needs its other end, an
      // act its event). A moved start takes the end and the acts with it, as the form does.
      const has = (...names: (keyof typeof sent)[]) => names.some((k) => k in sent);
      const over = <T>(x: T | null | undefined, stored: T | undefined) => (x === undefined ? stored : (x ?? undefined));
      const startsAt = sent.startsAt ?? e.startsAt;
      const shift = startsAt - e.startsAt;
      const checked = checkEvent({
        ...{ title: sent.title ?? e.title, startsAt, endsAt: sent.endsAt === undefined ? (e.endsAt === undefined ? undefined : e.endsAt + shift) : (sent.endsAt ?? undefined) },
        ...{ categories: sent.categories ?? e.categories, isFree: sent.isFree ?? e.isFree, priceMin: over(sent.priceMin, e.priceMin), priceMax: over(sent.priceMax, e.priceMax) },
        ...{ ageMin: over(sent.ageMin, e.ageMin), ageMax: over(sent.ageMax, e.ageMax), ticketUrl: over(sent.ticketUrl, e.ticketUrl), solo: e.solo },
        program: e.program?.map((s) => ({ ...s, startsAt: s.startsAt + shift, ...(s.endsAt !== undefined && { endsAt: s.endsAt + shift }) })),
        ...(sent.description !== undefined && { description: sent.description }),
        ...(sent.subtitle !== undefined && { subtitle: sent.subtitle ?? '' }),
      });
      const doc = {
        ...(has('title') && { title: checked.title }),
        ...('subtitle' in checked && { subtitle: checked.subtitle }),
        ...(has('startsAt') && { startsAt: checked.startsAt, endsAt: checked.endsAt, program: checked.program }),
        ...(has('endsAt') && { endsAt: checked.endsAt }),
        ...(has('categories') && { categories: checked.categories }),
        ...(has('isFree', 'priceMin', 'priceMax') && { isFree: checked.isFree, priceMin: checked.priceMin, priceMax: checked.priceMax }),
        ...(has('ageMin', 'ageMax') && { ageMin: checked.ageMin, ageMax: checked.ageMax }),
        ...(has('ticketUrl') && { ticketUrl: checked.ticketUrl }),
        ...('description' in checked && { description: checked.description }),
        ...(sent.setting && { setting: sent.setting }),
      };
      // A venue picks among its own places. An admin picks any place of the city, and the event then belongs to that
      // place's venue (else to the house) and takes its setting, as in Funde's quick form (finds.saveEvent).
      const to = sent.placeId ? ctx.db.normalizeId('places', sent.placeId) : null;
      const at = to ? await ctx.db.get(to) : null;
      if (sent.placeId && !(at && (access ? at.organizerId === access.organizer._id : at.cityId === e.cityId))) throw new ConvexError('bad place');
      const placed = {
        ...(has('placeId') && { placeId: at?._id }),
        ...(!access && at && at._id !== e.placeId && { organizerId: at.organizerId ?? (await ensureHouse(ctx, e.cityId)), ...(!sent.setting && { setting: at.setting }) }),
      };
      const aware = !sent.awareness
        ? {}
        : access
          ? await eventAwareness(ctx, access, { awareness: sent.awareness, placeId: (has('placeId') ? at?._id : e.placeId) ?? undefined }, e)
          : claim(sent.awareness, [], true);
      const pictured = sent.image ? await imageDoc(ctx, sent.image, e) : {};
      // A live event of a venue that is not trusted yet goes back to review when edited (manage.updateEvent). A draft
      // stays what it is: one fact saved is not "publish".
      // One that was approved for later counts as live here.
      const held = e.status === 'draft' && !e.review && e.publishAt !== undefined;
      if (access && e.status === 'cancelled' && needsReview(access)) throw new ConvexError('event cancelled'); // as manage.updateEvent
      const back = !!access && (e.status === 'published' || held) && needsReview(access);
      if (held && checked.startsAt <= e.publishAt!) throw new ConvexError('bad publish time');
      const described = newDescription(e, doc);
      await ctx.db.patch(e._id, {
        ...doc,
        ...placed,
        ...aware,
        ...pictured,
        ...(described && { descriptionAlt: undefined }),
        ...(back && { ...publishState({ asAdmin: false, needsReview: true }, e.review, 'published'), reviewNote: undefined }),
        ...(held && access && { publishOk: undefined }), // changed since an admin looked
        ...(e.seriesId && { detached: true }), // "only this date": series edits no longer touch it
        ...(access && e.status === 'published' && marksUnseen(access) && { unseen: true as const }),
        verifiedAt: Date.now(),
      });
      await markLongRun(ctx, e._id);
      review = back;
      if (described) await translateLater(ctx, 'events', e._id);
      if (!access) await noteEdit(ctx, e); // what an admin changed of a found event counts against its source
      await noteOrigins(ctx, e, side, user._id);
      if (sent.image) await mirrorImages(ctx, [{ table: 'events', id: e._id }]);
      await lookAt(ctx, { asAdmin: !access || access.asAdmin, userId: user._id }, 'event', e, e._id);
      await announce(ctx, 'events', e._id);
      await eventChanged(ctx, e);
      const organizerId = 'organizerId' in placed ? placed.organizerId : e.organizerId;
      await audit(ctx, access ?? { user }, access ? 'event.update' : 'admin.event.update', { organizerId, target: e._id, detail: keys.join(',') });
    }
    if (confirm.length > 0) {
      await noteOrigins(ctx, e, side, user._id, confirm);
      await audit(ctx, access ?? { user }, access ? 'event.confirm' : 'admin.event.confirm', { organizerId: e.organizerId, target: e._id, detail: confirm.join(',') });
    }
    return { review };
  },
});
