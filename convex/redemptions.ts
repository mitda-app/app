// Deal redemption, Too Good To Go style (docs/tech/MANAGE.md "Redemption"): the guest redeems on their own phone
// in front of staff, who only look at the live screen. Pure rules: convex/lib/redeem.ts.
import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Doc, Id, TableNames } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import { requireAdmin, requireRole, requireUser } from './lib/access';
import { ageAt } from './lib/age';
import { dealValidAt } from './lib/deals';
import { hit } from './lib/rateLimit';
import { checkId, redeemPerk, SHOW_MS, soldOut, tally } from './lib/redeem';
import { localDate } from './lib/series';

const DAY = 24 * 60 * 60 * 1000;
// Stats read at most this many redemptions of the last 30 days (newest first); beyond it `truncated` is true
// and the counts are a lower bound. shortcut: counted on read, move to a daily rollup table when a venue gets near it.
const SCAN = 5000;

type Row = Doc<'redemptions'>;

async function byId<T extends TableNames>(ctx: QueryCtx, ids: Id<T>[]) {
  const uniq = [...new Set(ids)];
  const docs = await Promise.all(uniq.map((id) => ctx.db.get(id)));
  return new Map(uniq.map((id, i) => [id, docs[i]]));
}

function group<K>(rows: Row[], key: (r: Row) => K) {
  const out = new Map<K, Row[]>();
  for (const r of rows) {
    const list = out.get(key(r));
    if (list) list.push(r);
    else out.set(key(r), [r]);
  }
  return out;
}

/** The title the guest saw: the variant's for an alcohol-free redemption. null once the deal is deleted. */
const titleOf = (deal: Doc<'deals'> | null | undefined, alcoholFree: boolean) =>
  (alcoholFree && deal?.titleAlcoholFree) || deal?.title || null;

/** Deal titles and place names for a list of redemptions, and the per-deal numbers of 7 / 30 days. */
async function withNames(ctx: QueryCtx, rows: Row[]) {
  const deals = await byId(ctx, rows.map((r) => r.dealId));
  const places = await byId(ctx, rows.map((r) => r.placeId));
  const perDeal = (now: number) =>
    [...group(rows, (r) => r.dealId)]
      .map(([dealId, rs]) => ({
      dealId,
      title: deals.get(dealId)?.title ?? null,
      placeName: places.get(rs[0].placeId)?.name ?? null,
      organizerId: rs[0].organizerId ?? null,
      ...tally(rs, now),
    }))
      .sort((a, b) => b.month - a.month);
  const row = (r: Row) => ({
    _id: r._id,
    time: r._creationTime,
    dealTitle: titleOf(deals.get(r.dealId), r.alcoholFree),
    placeName: places.get(r.placeId)?.name ?? null,
    perk: r.perk,
    groupSize: r.groupSize,
    alcoholFree: r.alcoholFree,
    showUntil: r.showUntil,
  });
  return { deals, perDeal, row };
}

/**
 * Redeem a deal for a group, in front of staff. Returns the redemption id for the live screen; a second call on the
 * same city-local day returns the first redemption instead of failing, so reopening the screen works.
 * `now` is accepted for symmetry with the queries but ignored: the server clock decides.
 */
export const redeem = mutation({
  args: { dealId: v.id('deals'), groupSize: v.number(), now: v.optional(v.number()) },
  handler: async (ctx, { dealId, groupSize }) => {
    const user = await requireUser(ctx);
    const deal = await ctx.db.get(dealId);
    const place = deal && (await ctx.db.get(deal.placeId));
    const city = place && (await ctx.db.get(place.cityId));
    if (!deal || !place || !city) throw new ConvexError('deal unavailable');

    const now = Date.now();
    // shortcut: the calendar day, so a deal running past midnight can be redeemed once before and once after 00:00;
    // switch to a "night" day (06:00 cut like the feed) if venues complain.
    const day = localDate(now, city.timezone);
    // Bounded: one deal on one day. The cap is far above any real maxRedemptionsPerDay.
    const today = await ctx.db
      .query('redemptions')
      .withIndex('by_deal_day', (q) => q.eq('dealId', dealId).eq('day', day))
      .take(2000);
    const mine = today.find((r) => r.userId === user._id);
    if (mine) return mine._id;

    if (deal.status !== 'active' || deal.review || place.status !== 'published') throw new ConvexError('deal unavailable');
    if (!dealValidAt(deal, now, city.timezone)) throw new ConvexError('deal not valid now');
    const age =
      user.birthYear !== undefined && user.birthMonth !== undefined ? ageAt({ year: user.birthYear, month: user.birthMonth }, now) : undefined;
    const pick = redeemPerk(deal, groupSize, age);
    if (typeof pick === 'string') throw new ConvexError(pick);
    if (soldOut(today.length, deal.maxRedemptionsPerDay)) throw new ConvexError('sold out');
    // Counts new redemptions only: a throw above rolls the counter back, and reopening returned earlier.
    await hit(ctx, 'redeem:' + user._id, 10, 3600_000);

    return ctx.db.insert('redemptions', {
      dealId,
      placeId: place._id,
      organizerId: place.organizerId,
      userId: user._id,
      groupSize,
      perk: pick.perk,
      alcoholFree: pick.alcoholFree,
      day,
      showUntil: now + SHOW_MS,
    });
  },
});

/** The live screen. Only the owner reads it; anyone else (and signed out) gets null. */
export const get = query({
  args: { redemptionId: v.string() }, // from the URL: a bad id is "not found", not a crash
  handler: async (ctx, { redemptionId }) => {
    const userId = await getAuthUserId(ctx);
    const id = ctx.db.normalizeId('redemptions', redemptionId);
    const r = id && (await ctx.db.get(id));
    if (!r || !userId || r.userId !== userId) return null;
    const { deals, row } = await withNames(ctx, [r]);
    const deal = deals.get(r.dealId);
    // A deleted deal can't say whether it had alcohol: no ID hint then.
    return { ...row(r), _creationTime: r._creationTime, checkId: !!deal && checkId(deal, r.alcoholFree) };
  },
});

/** The caller's 20 newest redemptions. Signed out: []. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const rows = await ctx.db
      .query('redemptions')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .order('desc')
      .take(20);
    const { row } = await withNames(ctx, rows);
    return rows.map(row);
  },
});

/** Venue dashboard "Heute" + numbers. Staff may read; no guest names. `now` = the client's clock (queries stay cacheable). */
export const forOrganizer = query({
  args: { organizerId: v.id('organizers'), now: v.number() },
  handler: async (ctx, { organizerId, now }) => {
    const { organizer } = await requireRole(ctx, organizerId, 'staff');
    const city = await ctx.db.get(organizer.cityId);
    const rows = await ctx.db
      .query('redemptions')
      .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId).gt('_creationTime', now - 30 * DAY))
      .order('desc')
      .take(SCAN);
    const { perDeal, row } = await withNames(ctx, rows);
    const day = city && localDate(now, city.timezone);
    const today = rows.filter((r) => r.day === day).map((r) => ({ ...row(r), live: r.showUntil > now }));
    const t = tally(rows, now);
    return {
      today,
      counts: {
        today: today.length,
        week: t.week,
        month: t.month,
        // Over 30 days, one decimal; null without redemptions.
        avgGroupSize: t.month ? Math.round((t.guestsMonth / t.month) * 10) / 10 : null,
      },
      deals: perDeal(now),
      truncated: rows.length === SCAN,
    };
  },
});

/** Admin: raw numbers for everything, 7 and 30 days. */
export const adminStats = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    const rows = await ctx.db
      .query('redemptions')
      .withIndex('by_creation_time', (q) => q.gt('_creationTime', now - 30 * DAY))
      .order('desc')
      .take(SCAN);
    const { perDeal } = await withNames(ctx, rows);
    const byOrganizer = group(rows, (r) => r.organizerId ?? null);
    const organizers = await byId(ctx, [...byOrganizer.keys()].flatMap((id) => (id ? [id] : [])));
    return {
      total: tally(rows, now),
      organizers: [...byOrganizer]
        // organizerId null = places without a venue account.
        .map(([id, rs]) => ({ organizerId: id, name: (id && organizers.get(id)?.name) ?? null, ...tally(rs, now) }))
        .sort((a, b) => b.month - a.month),
      deals: perDeal(now),
      truncated: rows.length === SCAN,
    };
  },
});
