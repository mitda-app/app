// A Place's printed sign with a QR code (docs/tech/MANAGE.md "The sign"): its permanent address mitda.de/s/<code>,
// and how often each sign (door, table) was scanned. Counts only: nothing about who scanned.
import { v } from 'convex/values';

import { internalMutation, internalQuery, mutation, query, type QueryCtx } from './_generated/server';
import { gateManager } from './lib/access';
import { dayOf } from './lib/pulse';
import { tryHit } from './lib/rateLimit';
import { newSignCode, parseSign, scanOnceKey, sumScans } from './lib/scans';
import { DAY, MIN } from './lib/time';

/** The outer limit per IP, over all signs: a script walking through codes does not get far. */
const SCANS_PER_10_MIN = 60;

const byCode = (ctx: QueryCtx, code: string) =>
  ctx.db
    .query('places')
    .withIndex('by_sign_code', (q) => q.eq('signCode', code))
    .unique();

/** The venue's own place behind an id from a URL; a malformed or foreign id is null. Managers and up, like the Place page. */
async function ownPlace(ctx: QueryCtx, organizerId: string, placeId: string) {
  const { organizer } = await gateManager(ctx, organizerId);
  const id = ctx.db.normalizeId('places', placeId);
  const place = id ? await ctx.db.get(id) : null;
  return place?.organizerId === organizer._id ? place : null;
}

const last30 = (ctx: QueryCtx, placeId: NonNullable<Awaited<ReturnType<typeof ownPlace>>>['_id'], now: number) =>
  ctx.db
    .query('signScans')
    .withIndex('by_place_day', (q) => q.eq('placeId', placeId).gte('day', dayOf(now - 29 * DAY)))
    .collect();

/** mitda.de/s/<segment>: the public page behind a printed address, or null (unknown code, a Place that is not public). */
export const resolve = query({
  args: { segment: v.string() },
  handler: async (ctx, { segment }) => {
    const sign = parseSign(segment.slice(0, 16));
    const place = sign && (await byCode(ctx, sign.code));
    return place?.status === 'published' ? { placeId: place._id } : null;
  },
});

/** One scan of a sign, today (UTC). Internal: the page counts via POST /scan (convex/http.ts), which sees the IP and drops bots. */
export const count = internalMutation({
  args: { segment: v.string(), ipHash: v.string() },
  handler: async (ctx, { segment, ipHash }) => {
    const sign = parseSign(segment.slice(0, 16));
    const place = sign && (await byCode(ctx, sign.code));
    if (!sign || place?.status !== 'published') return;
    // Over the limit: the guest still lands on the page, the scan just isn't counted.
    if (!(await tryHit(ctx, `scan:${ipHash}`, SCANS_PER_10_MIN, 10 * MIN))) return;
    const day = dayOf(Date.now());
    // One scan per visitor, sign and day: a reload or back-and-forth must not push a Place's number up.
    // shortcut: a whole table behind one IP (the bar's Wi-Fi) counts once a day; count per device once guests send a token.
    if (!(await tryHit(ctx, scanOnceKey(day, place._id, sign.source, ipHash), 1, DAY))) return;
    // shortcut: one row per place, sign and day, so two scans in the same instant conflict and Convex retries; fine at a bar's volume.
    const row = (await ctx.db.query('signScans').withIndex('by_place_day', (q) => q.eq('placeId', place._id).eq('day', day)).collect()).find((r) => r.source === sign.source);
    if (row) await ctx.db.patch(row._id, { count: row.count + 1 });
    else await ctx.db.insert('signScans', { placeId: place._id, source: sign.source, day, count: 1 });
  },
});

/** The sign page of one place: its code (null until `ensureCode` made one) and the scans of the last 30 days per sign. */
export const forPlace = query({
  args: { organizerId: v.string(), placeId: v.string(), now: v.number() },
  handler: async (ctx, { organizerId, placeId, now }) => {
    const place = await ownPlace(ctx, organizerId, placeId);
    if (!place) return null;
    return { published: place.status === 'published', code: place.signCode ?? null, ...sumScans(await last30(ctx, place._id, now), dayOf(now - 29 * DAY)) };
  },
});

/** Gives the place its sign code the first time its sign page opens. Never changed afterwards: paper is out there. */
export const ensureCode = mutation({
  args: { organizerId: v.string(), placeId: v.string() },
  handler: async (ctx, { organizerId, placeId }) => {
    const place = await ownPlace(ctx, organizerId, placeId);
    if (!place) return null;
    if (place.signCode) return place.signCode;
    for (let i = 0; i < 10; i++) {
      const code = newSignCode(Math.random);
      if (await byCode(ctx, code)) continue;
      await ctx.db.patch(place._id, { signCode: code });
      return code;
    }
    return null;
  },
});

/** "Heute": the scans of all the venue's signs in the last 30 days. */
export const total = query({
  args: { organizerId: v.string(), now: v.number() },
  handler: async (ctx, { organizerId, now }) => {
    const { organizer } = await gateManager(ctx, organizerId);
    const places = await ctx.db.query('places').withIndex('by_organizer', (q) => q.eq('organizerId', organizer._id)).filter((q) => q.eq(q.field('binnedAt'), undefined)).collect();
    const sums = await Promise.all(places.filter((p) => p.signCode).map(async (p) => sumScans(await last30(ctx, p._id, now), dayOf(now - 29 * DAY))));
    return sums.reduce((n, s) => n + s.door + s.table, 0);
  },
});

/** What the sign's picture needs (convex/doorSign.tsx): the name of a public place. */
export const paper = internalQuery({
  args: { segment: v.string() },
  handler: async (ctx, { segment }) => {
    const sign = parseSign(segment.slice(0, 16));
    const place = sign && (await byCode(ctx, sign.code));
    return sign && place?.status === 'published' ? { name: place.name, ...sign } : null;
  },
});
