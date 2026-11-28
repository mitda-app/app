// Repeating events (docs/tech/MANAGE.md). An eventSeries row holds the rule; real `events` rows exist 8 weeks ahead.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { audit, needsReview, requireRole } from './lib/access';
import { checkEvent } from './lib/manage';
import { hit } from './lib/rateLimit';
import { addDays, isDate, isTime, localDate, occurrences, startMs } from './lib/series';
import schema from './schema';
import { mirrorImages } from './mirror';
import { findStockPhoto } from './stock';
import { eventChanged } from './changes';

const HORIZON_DAYS = 56;
const MAX_FUTURE = 200; // far above 8 weeks of weekly dates plus cancelled leftovers
const MAX_LIST = 100;
const MAX_ACTIVE = 500;
const PLAN_SCAN = 1000;
const MAX_PER_ORGANIZER = 20; // keeps one venue from filling the daily job's and the admin queue's window

type Series = Doc<'eventSeries'>;

const column = schema.tables.eventSeries.validator.fields;
const fields = {
  placeId: v.optional(v.string()),
  title: v.string(),
  categories: v.array(v.string()),
  setting: column.setting,
  isFree: v.boolean(),
  priceMin: v.optional(v.number()),
  priceMax: v.optional(v.number()),
  ageMin: v.optional(v.number()),
  ageMax: v.optional(v.number()),
  ticketUrl: v.optional(v.string()),
  solo: v.optional(v.boolean()),
  startTime: v.string(),
  durationMin: v.optional(v.number()),
  freq: column.freq,
  weekday: v.number(),
  nth: v.optional(v.number()),
  startsOn: v.string(),
  endsOn: v.optional(v.string()),
};
type Input = {
  placeId?: string;
  title: string;
  categories: string[];
  setting: Series['setting'];
  isFree: boolean;
  priceMin?: number;
  priceMax?: number;
  ageMin?: number;
  ageMax?: number;
  ticketUrl?: string;
  solo?: boolean;
  startTime: string;
  durationMin?: number;
  freq: Series['freq'];
  weekday: number;
  nth?: number;
  startsOn: string;
  endsOn?: string;
};

// Ids arrive from URLs as plain strings; a malformed organizer id is the same as a foreign one.
async function gate(ctx: QueryCtx, organizerId: string) {
  const id = ctx.db.normalizeId('organizers', organizerId);
  if (!id) throw new ConvexError('forbidden');
  return requireRole(ctx, id, 'manager');
}

async function find(ctx: QueryCtx, organizerId: Id<'organizers'>, seriesId: string) {
  const id = ctx.db.normalizeId('eventSeries', seriesId);
  const series = id ? await ctx.db.get(id) : null;
  return series?.organizerId === organizerId ? series : null;
}

async function need(ctx: QueryCtx, organizerId: Id<'organizers'>, seriesId: string) {
  const series = await find(ctx, organizerId, seriesId);
  if (!series) throw new ConvexError('not found');
  return series;
}

/** Checked series fields. Optional keys are always present (undefined = unset), so a patch clears them. */
async function clean(ctx: QueryCtx, organizerId: Id<'organizers'>, a: Input) {
  // Same limits as single events; the dummy start only satisfies checkEvent.
  const { startsAt: _s, endsAt: _e, ...content } = checkEvent({ ...a, startsAt: 0 });
  const placeId = a.placeId === undefined ? null : ctx.db.normalizeId('places', a.placeId);
  const place = placeId ? await ctx.db.get(placeId) : null;
  if (a.placeId !== undefined && place?.organizerId !== organizerId) throw new ConvexError('bad place');
  if (!isTime(a.startTime)) throw new ConvexError('bad time');
  const d = a.durationMin;
  if (d !== undefined && !(Number.isInteger(d) && d >= 15 && d <= 1440)) throw new ConvexError('bad duration');
  const nth = a.freq === 'monthly' ? a.nth : undefined;
  if (![1, 2, 3, 4, 5, 6, 7].includes(a.weekday) || (a.freq === 'monthly' && ![1, 2, 3, 4, -1].includes(nth!))) {
    throw new ConvexError('bad rule');
  }
  if (!isDate(a.startsOn) || (a.endsOn !== undefined && !(isDate(a.endsOn) && a.endsOn >= a.startsOn))) {
    throw new ConvexError('bad dates');
  }
  return {
    ...content,
    placeId: place?._id,
    setting: a.setting,
    startTime: a.startTime,
    durationMin: d,
    freq: a.freq,
    weekday: a.weekday,
    nth,
    startsOn: a.startsOn,
    endsOn: a.endsOn,
  };
}

async function clock(ctx: QueryCtx, cityId: Id<'cities'>) {
  const city = await ctx.db.get(cityId);
  if (!city) throw new ConvexError('no city');
  const now = Date.now();
  return { tz: city.timezone, now, today: localDate(now, city.timezone) };
}

/** Events of the series dated today or later (any status, detached or not). */
function upcoming(ctx: QueryCtx, seriesId: Id<'eventSeries'>, today: string) {
  return ctx.db
    .query('events')
    .withIndex('by_series_occurrence', (q) => q.eq('seriesId', seriesId).gte('occurrence', today))
    .take(MAX_FUTURE);
}

function eventOn(ctx: QueryCtx, seriesId: Id<'eventSeries'>, date: string) {
  return ctx.db
    .query('events')
    .withIndex('by_series_occurrence', (q) => q.eq('seriesId', seriesId).eq('occurrence', date))
    .first();
}

/** The event fields a series dictates for one date. */
function eventFields(s: Series, date: string, tz: string) {
  const startsAt = startMs(date, s.startTime, tz);
  return {
    placeId: s.placeId,
    title: s.title,
    startsAt,
    endsAt: s.durationMin === undefined ? undefined : startsAt + s.durationMin * 60_000,
    categories: s.categories,
    setting: s.setting,
    priceMin: s.priceMin,
    priceMax: s.priceMax,
    isFree: s.isFree,
    ageMin: s.ageMin,
    ageMax: s.ageMax,
    ticketUrl: s.ticketUrl,
    solo: s.solo,
    verifiedAt: Date.now(),
  };
}

/**
 * Create the missing events from today to 8 weeks ahead. Idempotent: a date that has a row is never created again,
 * whatever happened to that row (cancelled, detached, hidden).
 */
async function materialize(ctx: MutationCtx, seriesId: Id<'eventSeries'>) {
  const s = await ctx.db.get(seriesId);
  if (!s || s.status !== 'active' || s.review) return 0;
  const { tz, now, today } = await clock(ctx, s.cityId);
  // New dates take the photo an earlier date found (same seed anyway), so a series is searched only once.
  const last = await ctx.db.query('events').withIndex('by_series_occurrence', (q) => q.eq('seriesId', s._id)).order('desc').first();
  const stockImage = last?.stockImage;
  const fresh: Id<'events'>[] = [];
  const uncopied: Id<'events'>[] = [];
  let created = 0;
  for (const date of occurrences(s, today, addDays(today, HORIZON_DAYS))) {
    const row = eventFields(s, date, tz);
    if (row.startsAt <= now || (await eventOn(ctx, s._id, date))) continue;
    const id = await ctx.db.insert('events', {
      ...row,
      cityId: s.cityId,
      organizerId: s.organizerId,
      source: 'organizer',
      status: 'published',
      seriesId: s._id,
      occurrence: date,
      stockImage,
    });
    if (!stockImage) fresh.push(id);
    else if (!stockImage.storageId) uncopied.push(id); // the earlier date's copy is not there yet
    created++;
  }
  await findStockPhoto(ctx, fresh.map((id) => ({ table: 'events' as const, id })));
  await mirrorImages(ctx, uncopied.map((id) => ({ table: 'events' as const, id })));
  return created;
}

/**
 * Take events out of the feed: delete those no plan points at, cancel the others so their vote links show "abgesagt".
 */
async function retire(ctx: MutationCtx, events: Doc<'events'>[]) {
  if (events.length === 0) return;
  // shortcut: scans open plans (bounded), add a plan_events table when plans grow
  // Locked plans count too (their page still lists the event). Bound hit = unsure = cancel instead of delete.
  const plans = await ctx.db.query('plans').order('desc').take(PLAN_SCAN);
  const planned = new Set<string>(plans.flatMap((p) => p.eventIds));
  // Saved to a list or with an Offene Runde: cancelled too, so those people hear about it (convex/changes.ts).
  const lists = await ctx.db.query('lists').order('desc').take(PLAN_SCAN);
  for (const l of lists) for (const i of l.items) planned.add(i.id);
  const sure = plans.length < PLAN_SCAN && lists.length < PLAN_SCAN;
  for (const e of events) {
    if (e.status === 'hidden') continue; // hidden by an admin: the row must stay so the date is never recreated
    const round = await ctx.db.query('rounds').withIndex('by_event', (q) => q.eq('eventId', e._id)).first();
    if (sure && !planned.has(e._id) && !round) await ctx.db.delete(e._id);
    else if (e.status === 'published') {
      await ctx.db.patch(e._id, { status: 'cancelled' }); // hidden stays hidden
      await eventChanged(ctx, e);
    }
  }
}

/**
 * Apply the series to its future dates nobody edited on their own. Dates the rule still has keep their event row and
 * only get new fields: plans, votes and share cards store event ids, so a recreated event would break every vote
 * link that is already out.
 */
async function syncEvents(ctx: MutationCtx, s: Series) {
  const { tz, now, today } = await clock(ctx, s.cityId);
  const keep = new Set(occurrences(s, today, addDays(today, HORIZON_DAYS)));
  const gone: Doc<'events'>[] = [];
  for (const e of await upcoming(ctx, s._id, today)) {
    if (e.detached || e.status === 'cancelled' || e.startsAt <= now) continue;
    if (keep.has(e.occurrence!)) {
      await ctx.db.patch(e._id, eventFields(s, e.occurrence!, tz));
      await eventChanged(ctx, e);
    } else gone.push(e);
  }
  await retire(ctx, gone);
}

/** The series the organizer set up, newest first. */
export const list = query({
  args: { organizerId: v.string() },
  handler: async (ctx, { organizerId }) => {
    const access = await gate(ctx, organizerId);
    return ctx.db
      .query('eventSeries')
      .withIndex('by_organizer', (q) => q.eq('organizerId', access.organizer._id))
      .order('desc')
      .take(MAX_LIST);
  },
});

/** One series with its dated events from today on (for "skip" and "only this date"). Null for unknown or foreign ids. */
export const get = query({
  args: { organizerId: v.string(), seriesId: v.string() },
  handler: async (ctx, { organizerId, seriesId }) => {
    const access = await gate(ctx, organizerId);
    const series = await find(ctx, access.organizer._id, seriesId);
    if (!series) return null;
    const { today } = await clock(ctx, series.cityId);
    const events = await upcoming(ctx, series._id, today);
    return {
      series,
      events: events.map((e) => ({
        _id: e._id,
        occurrence: e.occurrence!,
        startsAt: e.startsAt,
        status: e.status,
        detached: e.detached ?? false,
      })),
    };
  },
});

/** New series. Untrusted venues: one review item, no events until an admin approves (convex/admin.ts). */
export const create = mutation({
  args: { organizerId: v.string(), ...fields },
  handler: async (ctx, { organizerId, ...input }) => {
    const access = await gate(ctx, organizerId);
    if (!access.asAdmin) await hit(ctx, 'create:' + access.organizer._id, 30, 3600_000);
    const mine = await ctx.db
      .query('eventSeries')
      .withIndex('by_organizer', (q) => q.eq('organizerId', access.organizer._id))
      .take(200);
    if (mine.filter((s) => s.status === 'active').length >= MAX_PER_ORGANIZER) throw new ConvexError('too many series');
    const review = needsReview(access) ? ('pending' as const) : undefined;
    const seriesId = await ctx.db.insert('eventSeries', {
      ...(await clean(ctx, access.organizer._id, input)),
      organizerId: access.organizer._id,
      cityId: access.organizer.cityId,
      skipDates: [],
      status: 'active',
      review,
    });
    const created = await materialize(ctx, seriesId);
    await audit(ctx, access, 'series.create', { organizerId: access.organizer._id, target: seriesId });
    return { seriesId, review: review ?? null, created };
  },
});

/** Called by convex/admin.ts after approving a series, and per series by the daily job. */
export const materializeOne = internalMutation({
  // sync: also bring the existing future dates in line (after an admin approved an edited series).
  args: { seriesId: v.id('eventSeries'), sync: v.optional(v.boolean()) },
  handler: async (ctx, { seriesId, sync }) => {
    const s = await ctx.db.get(seriesId);
    if (sync && s && s.status === 'active' && !s.review) await syncEvents(ctx, s);
    return materialize(ctx, seriesId);
  },
});

/** Daily (convex/crons.ts): keep every live series 8 weeks ahead. */
export const materializeAll = internalMutation({
  args: {},
  handler: async (ctx) => {
    // shortcut: first 500 active series per run (pending and rejected ones count too); page with a cursor beyond that
    const active = await ctx.db
      .query('eventSeries')
      .withIndex('by_status', (q) => q.eq('status', 'active'))
      .take(MAX_ACTIVE);
    const live = active.filter((s) => !s.review);
    // One scheduled run per series: a broken series fails alone.
    for (const s of live) await ctx.scheduler.runAfter(0, internal.series.materializeOne, { seriesId: s._id });
    return live.length;
  },
});

/** "This and all following": new series fields, applied to the future dates nobody edited on their own. */
export const update = mutation({
  args: { organizerId: v.string(), seriesId: v.string(), ...fields },
  handler: async (ctx, { organizerId, seriesId, ...input }) => {
    const access = await gate(ctx, organizerId);
    const old = await need(ctx, access.organizer._id, seriesId);
    if (old.status !== 'active') throw new ConvexError('series ended');
    // Admins put a rejected series live. For venues, anything rejected, pending or edited before they are trusted
    // waits for review; the dates already out stay as approved until then (admin approval syncs them).
    const review = access.asAdmin
      ? old.review === 'rejected' ? undefined : old.review
      : old.review || needsReview(access) ? ('pending' as const) : undefined;
    const data = { ...(await clean(ctx, old.organizerId, input)), review, reviewNote: undefined };
    await ctx.db.patch(old._id, data);
    const s: Series = { ...old, ...data };
    if (!review) await syncEvents(ctx, s);
    const created = await materialize(ctx, s._id);
    await audit(ctx, access, 'series.update', { organizerId: s.organizerId, target: s._id });
    return { review: review ?? null, created };
  },
});

/** Leave out one date. Its event is cancelled, not deleted: vote links must show "abgesagt". */
export const skip = mutation({
  args: { organizerId: v.string(), seriesId: v.string(), date: v.string() },
  handler: async (ctx, { organizerId, seriesId, date }) => {
    const access = await gate(ctx, organizerId);
    const s = await need(ctx, access.organizer._id, seriesId);
    if (s.status !== 'active') throw new ConvexError('series ended');
    const { today } = await clock(ctx, s.cityId);
    // Only real upcoming dates of the rule: keeps skipDates small and meaningful.
    if (!isDate(date) || date < today || occurrences({ ...s, skipDates: [] }, date, date).length === 0) {
      throw new ConvexError('bad date');
    }
    if (!s.skipDates.includes(date)) await ctx.db.patch(s._id, { skipDates: [...s.skipDates, date] });
    const event = await eventOn(ctx, s._id, date);
    if (event?.status === 'published') {
      await ctx.db.patch(event._id, { status: 'cancelled' });
      await eventChanged(ctx, event);
    }
    await audit(ctx, access, 'series.skip', { organizerId: s.organizerId, target: s._id, detail: date });
  },
});

/** Undo a skip: the date is back in the rule and its cancelled event is published again. */
export const unskip = mutation({
  args: { organizerId: v.string(), seriesId: v.string(), date: v.string() },
  handler: async (ctx, { organizerId, seriesId, date }) => {
    const access = await gate(ctx, organizerId);
    const s = await need(ctx, access.organizer._id, seriesId);
    if (s.status !== 'active') throw new ConvexError('series ended');
    if (!s.skipDates.includes(date)) throw new ConvexError('bad date');
    const skipDates = s.skipDates.filter((d) => d !== date);
    await ctx.db.patch(s._id, { skipDates });
    // The rule may have changed since the skip: only revive a date it still has.
    const event = await eventOn(ctx, s._id, date);
    if (event?.status === 'cancelled' && occurrences({ ...s, skipDates }, date, date).length > 0) {
      // A date edited on its own while it was cancelled gets the same review as any edit by an untrusted venue.
      const unseen = !access.asAdmin && needsReview(access) && event.detached;
      await ctx.db.patch(event._id, unseen ? { status: 'draft', review: 'pending' } : { status: 'published' });
      await eventChanged(ctx, event);
    }
    // The date was skipped before its event existed.
    await materialize(ctx, s._id);
    await audit(ctx, access, 'series.unskip', { organizerId: s.organizerId, target: s._id, detail: date });
  },
});

/** Stop the series today. Dates edited on their own (detached) stay. */
export const end = mutation({
  args: { organizerId: v.string(), seriesId: v.string() },
  handler: async (ctx, { organizerId, seriesId }) => {
    const access = await gate(ctx, organizerId);
    const s = await need(ctx, access.organizer._id, seriesId);
    if (s.status === 'ended') return;
    const { now, today } = await clock(ctx, s.cityId);
    await ctx.db.patch(s._id, { status: 'ended', endsOn: today });
    await retire(ctx, (await upcoming(ctx, s._id, today)).filter((e) => !e.detached && e.startsAt > now));
    await audit(ctx, access, 'series.end', { organizerId: s.organizerId, target: s._id });
  },
});
