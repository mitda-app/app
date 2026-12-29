// Free now, paid later (docs/PRODUCT.md §12.1): the monthly recap on Mein Place "Heute", the "Was kostet mitda?"
// page, and the founding partners on /for-places. No price anywhere: nothing here knows one.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalMutation, query, type QueryCtx } from './_generated/server';
import type { Doc, Id } from './_generated/dataModel';
import { requireRole } from './lib/access';
import { cityBySlug } from './lib/city';
import { env } from './lib/env';
import { imageFor } from './lib/images';
import { claimKey, clearClaim } from './lib/inbox';
import { DEMAND_MIN_PLANS, dueMonths, foundingNumber, monthOf, PROOF_MIN_PARTNERS, summarize } from './lib/recap';
import { monthsOf, type ExportRow } from './lib/recapCsv';
import { MAX_VOTE_ROWS } from './lib/plan';
import { activated, counted, struck } from './lib/redeem';
import { CITY_TZ, DAY, fromWallClock, nightOf } from './lib/time';

// shortcut: counted on read like redemptions.forOrganizer; move to a daily rollup when a venue nears these bounds.
const SCAN = 5000;
const ORGS = 1000;
const FOLLOWS = 5000;
const MONTHS = 24; // fixed months read for the picker, which shows twelve
const VOTE_PLANS = 200; // shortcut: voters are counted over the city's newest 200 plans of the week; a rollup past that

const announcedAt = () => (env.FEES_ANNOUNCED_AT ? Number(env.FEES_ANNOUNCED_AT) : null);

async function founding(ctx: QueryCtx, org: { _id: Id<'organizers'>; _creationTime: number; cityId: Id<'cities'> }) {
  const at = announcedAt();
  if (at !== null && org._creationTime >= at) return null;
  // Only the venues that came before (and this one) decide the number: later ones neither count nor re-run this.
  const all = await ctx.db
    .query('organizers')
    .withIndex('by_city', (q) => q.eq('cityId', org.cityId).lte('_creationTime', org._creationTime))
    .take(ORGS);
  const number = foundingNumber(org, all, at);
  return number === null ? null : { number, since: org._creationTime };
}

/** Distinct accounts following the venue or one of its places. */
async function followers(ctx: QueryCtx, organizerId: Id<'organizers'>, placeIds: Id<'places'>[]) {
  const lists = await Promise.all([
    ctx.db.query('follows').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId)).take(FOLLOWS),
    ...placeIds.map((id) => ctx.db.query('follows').withIndex('by_place', (q) => q.eq('placeId', id)).take(FOLLOWS)),
  ]);
  return new Set(lists.flat().map((f) => f.userId)).size;
}

/**
 * Mein Place: this month so far, founding status, and what stays free (followers, upcoming events). `demand` is set only
 * in a month without groups and only when the city's planning is big enough to impress (DEMAND_MIN_PLANS).
 * Staff may read it, as they read the redemption counts. `now` = the client's clock (queries stay cacheable).
 */
export const forOrganizer = query({
  args: { organizerId: v.id('organizers'), now: v.number() },
  handler: async (ctx, { organizerId, now }) => {
    const { organizer } = await requireRole(ctx, organizerId, 'staff');
    const city = await ctx.db.get(organizer.cityId);
    if (!city) return null;
    const [raw, places, upcoming] = await Promise.all([
      ctx.db
        .query('redemptions')
        .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId).gt('_creationTime', now - 63 * DAY))
        .order('desc')
        .take(SCAN),
      ctx.db.query('places').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId)).filter((q) => q.eq(q.field('binnedAt'), undefined)).collect(),
      ctx.db
        .query('events')
        .withIndex('by_organizer_start', (q) => q.eq('organizerId', organizerId).gt('startsAt', now))
        .filter((q) => q.eq(q.field('binnedAt'), undefined))
        .take(500),
    ]);
    const month = summarize(raw.filter(counted), nightOf(now, city.timezone));

    let demand: { plans: number; voters: number } | null = null;
    if (month.groups === 0) {
      // The city's plans of the week, newest first, and only their own votes: a vote elsewhere re-runs nothing here.
      const plans = await ctx.db
        .query('plans')
        .withIndex('by_city', (q) => q.eq('cityId', organizer.cityId).gt('_creationTime', now - 7 * DAY))
        .order('desc')
        .take(SCAN);
      if (plans.length >= DEMAND_MIN_PLANS) {
        const votes = await Promise.all(
          plans.slice(0, VOTE_PLANS).map((p) => ctx.db.query('votes').withIndex('by_plan_guest', (q) => q.eq('planId', p._id)).take(MAX_VOTE_ROWS)),
        );
        demand = { plans: plans.length, voters: new Set(votes.flat().map((x) => x.guestToken)).size };
      }
    }

    const [partner, fans] = await Promise.all([founding(ctx, organizer), followers(ctx, organizerId, places.map((p) => p._id))]);
    return {
      ...month,
      truncated: raw.length === SCAN,
      founding: partner,
      followers: fans,
      events: upcoming.filter((e) => e.status === 'published').length,
      places: places.length,
      demand,
    };
  },
});

/**
 * "Monat als Datei": the months this venue has counted groups in, newest first. Staff may read it, like the counts.
 * `final`: the month is fixed and its numbers no longer change.
 * shortcut: the running months are counted on read over the venue's last SCAN redemptions.
 */
export const months = query({
  args: { organizerId: v.id('organizers') },
  handler: async (ctx, { organizerId }) => {
    await requireRole(ctx, organizerId, 'staff');
    const raw = await ctx.db.query('redemptions').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId)).order('desc').take(SCAN);
    const fixed = await ctx.db.query('statements').withIndex('by_organizer_month', (q) => q.eq('organizerId', organizerId)).order('desc').take(MONTHS);
    const closed = new Set(fixed.map((s) => s.month));
    return [
      ...monthsOf(raw.filter((r) => counted(r) && !closed.has(monthOf(r.day)))).map((m) => ({ ...m, final: false })),
      ...fixed.filter((s) => s.groups > 0).map((s) => ({ month: s.month, groups: s.groups, people: s.people, final: true })),
    ].sort((a, b) => (a.month < b.month ? 1 : -1));
  },
});

/** Every activated redemption of the venue in `month`, as the file and the fixed month hold it. Nothing about a guest. */
async function monthOfVenue(ctx: QueryCtx, organizer: Doc<'organizers'>, timezone: string, month: string) {
  const [y, m] = month.split('-').map(Number);
  // A night belongs to the day it began on, and a claim can sit a while before it is activated: a day of slack on both ends.
  const from = fromWallClock(y, m, 1, 0, timezone) - DAY;
  const to = fromWallClock(y, m + 1, 1, 0, timezone) + DAY;
  const raw = await ctx.db
    .query('redemptions')
    .withIndex('by_organizer', (q) => q.eq('organizerId', organizer._id).gt('_creationTime', from).lt('_creationTime', to))
    .take(SCAN);
  const mine = raw.filter((r) => activated(r) && monthOf(r.day) === month);
  const places = await ctx.db.query('places').withIndex('by_organizer', (q) => q.eq('organizerId', organizer._id)).collect();
  const placeName = new Map(places.map((p) => [p._id as string, p.name]));
  const deals = new Map(await Promise.all([...new Set(mine.map((r) => r.dealId))].map(async (id) => [id as string, (await ctx.db.get(id))?.title ?? null] as const)));
  const rows: ExportRow[] = mine.map((r) => ({
    at: r.activatedAt ?? r._creationTime,
    day: r.day,
    place: placeName.get(r.placeId) ?? '',
    deal: deals.get(r.dealId) ?? r.dealTitle ?? null,
    tier: r.condition ?? null,
    groupSize: r.groupSize,
    perk: r.perk,
    trial: r.trial === true,
    struck: struck(r),
  }));
  return { mine, several: places.length > 1, rows, truncated: raw.length === SCAN };
}

/**
 * Daily (convex/crons.ts): fixes the months that are over (lib/recap.ts `dueMonths`), one venue per run so that one that
 * fails holds up no other; it is tried again the next day.
 */
export const freezeDue = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    for (const o of await ctx.db.query('organizers').take(ORGS)) {
      const timezone = (await ctx.db.get(o.cityId))?.timezone ?? CITY_TZ;
      for (const month of dueMonths(nightOf(now, timezone))) {
        if (month < monthOf(nightOf(o._creationTime, timezone))) continue;
        const done = await ctx.db.query('statements').withIndex('by_organizer_month', (q) => q.eq('organizerId', o._id).eq('month', month)).first();
        if (!done) await ctx.scheduler.runAfter(0, internal.recap.freeze, { organizerId: o._id, month });
      }
    }
  },
});

/**
 * Writes one venue's month down for good (`statements`). An objection we never answered is settled for the venue: the
 * group stays out, here and in the live numbers.
 * shortcut: the rows sit in one document (1 MB), enough for some 3000 groups a month; split them per week past that.
 */
export const freeze = internalMutation({
  args: { organizerId: v.id('organizers'), month: v.string() },
  handler: async (ctx, { organizerId, month }) => {
    const organizer = await ctx.db.get(organizerId);
    if (!organizer || (await ctx.db.query('statements').withIndex('by_organizer_month', (q) => q.eq('organizerId', organizerId).eq('month', month)).first())) return;
    const timezone = (await ctx.db.get(organizer.cityId))?.timezone ?? CITY_TZ;
    const { mine, several, rows, truncated } = await monthOfVenue(ctx, organizer, timezone, month);
    if (truncated) throw new Error(`month too big to fix: ${organizerId} ${month}`); // half a month must never pass for a whole one
    for (const r of mine) {
      if (!r.dispute?.open) continue;
      await ctx.db.patch(r._id, { dispute: { reason: r.dispute.reason, at: r.dispute.at, counts: false } });
      await clearClaim(ctx, claimKey('report', r._id));
    }
    const real = mine.filter(counted);
    await ctx.db.insert('statements', { organizerId, month, venue: organizer.name, timezone, several, groups: real.length, people: real.reduce((n, r) => n + r.groupSize, 0), rows });
  },
});

/**
 * One month ('YYYY-MM') for the file (convex/lib/recapCsv.ts): every activated redemption with its deal, tier, group size
 * and perk, trial runs and objections marked. A fixed month comes as it was written down. Nothing about a guest.
 */
export const exportMonth = query({
  args: { organizerId: v.id('organizers'), month: v.string() },
  handler: async (ctx, { organizerId, month }) => {
    const { organizer } = await requireRole(ctx, organizerId, 'staff');
    const city = await ctx.db.get(organizer.cityId);
    const m = Number(month.slice(5));
    if (!city || !/^\d{4}-\d{2}$/.test(month) || m < 1 || m > 12) return null;
    const fixed = await ctx.db.query('statements').withIndex('by_organizer_month', (q) => q.eq('organizerId', organizerId).eq('month', month)).first();
    if (fixed) return { venue: fixed.venue, month, timezone: fixed.timezone, several: fixed.several, rows: fixed.rows, truncated: false };
    const { several, rows, truncated } = await monthOfVenue(ctx, organizer, city.timezone, month);
    return { venue: organizer.name, month, timezone: city.timezone, several, rows, truncated };
  },
});

/** /for-places: the founding partners of a city, newest first, with a picture each. null below PROOF_MIN_PARTNERS. */
export const partners = query({
  args: { citySlug: v.string() },
  handler: async (ctx, { citySlug }) => {
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return null;
    const at = announcedAt();
    const orgs = (await ctx.db.query('organizers').withIndex('by_city', (q) => q.eq('cityId', city._id)).take(ORGS)).filter(
      (o) => !o.isHouse && o.status === 'active' && (at === null || o._creationTime < at),
    );
    if (orgs.length < PROOF_MIN_PARTNERS) return null;
    // One published place per venue, with its own picture: the faces of the row.
    const faces: { name: string; image: string }[] = [];
    for (const o of orgs.sort((a, b) => b._creationTime - a._creationTime)) {
      if (faces.length === 5) break;
      const place = (await ctx.db.query('places').withIndex('by_organizer', (q) => q.eq('organizerId', o._id)).take(5)).find((p) => p.status === 'published');
      if (!place) continue;
      const { image } = await imageFor(ctx, place);
      if (image) faces.push({ name: place.name, image });
    }
    return { count: orgs.length, faces };
  },
});
