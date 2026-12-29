// Deal redemption (docs/tech/MANAGE.md "Redemption"): the guest claims a deal anywhere (it holds a spot for CLAIM_MS),
// then activates it on their own phone at the venue, in front of staff, with a hold. Staff check the sign of the night
// and the live code against Mein Place. No staff input, no scanning. Pure rules: convex/lib/redeem.ts, convex/lib/sign.ts.
import { ConvexError, v } from 'convex/values';

import type { Doc, Id, TableNames } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { audit, authUserId, membershipOf, requireAdmin, requireRole, requireUser } from './lib/access';
import { countRound, roundGiven } from './campaigns';
import { dealValidAt } from './lib/deals';
import { deviceKey, deviceStatus } from './lib/device';
import { flagOn } from './flags';
import { firstGroup } from './nudges';
import { env } from './lib/env';
import { claimKey, clearClaim } from './lib/inbox';
import { hit } from './lib/rateLimit';
import {
  ACTIVATIONS_PER_HOUR,
  activated,
  blockedUntil,
  blockFrom,
  canDispute,
  checkId,
  CLAIM_MS,
  CLAIMS_PER_HOUR,
  counted,
  dealBlock,
  DISPUTE_MS,
  guestLimit,
  locationVerdict,
  nearVenue,
  nextPeriod,
  nightOf,
  periodStart,
  pickTier,
  redeemPerk,
  SHOW_MS,
  tally,
  TRIAL_MAX,
  struck,
  trialsUsed,
  used,
  type Limit,
} from './lib/redeem';
import { logSecurity } from './lib/security';
import { daySign, liveCode, TICK_MS, tickSlot } from './lib/sign';
import { ageOf } from './lib/social';
import { DAY, HOUR } from './lib/time';

// Stats read at most this many redemptions of the last 30 days (newest first); beyond it `truncated` is true
// and the counts are a lower bound. shortcut: counted on read, move to a daily rollup table when a venue gets near it.
const SCAN = 5000;
// Bounded reads for the limits. Far above any real limit; a monthly cap past it would undercount.
const LIMIT_SCAN = 2000;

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

/** The title the guest saw: the variant's for an alcohol-free redemption, the name the row kept once the deal is gone. */
const titleOf = (deal: Doc<'deals'> | null | undefined, r: Row) => (r.alcoholFree && deal?.titleAlcoholFree) || deal?.title || r.dealTitle || null;

/** Deal titles and place names for a list of redemptions, and the per-deal numbers of 7 / 30 days. */
async function withNames(ctx: QueryCtx, rows: Row[]) {
  const [deals, places] = await Promise.all([byId(ctx, rows.map((r) => r.dealId)), byId(ctx, rows.map((r) => r.placeId))]);
  const perDeal = (now: number) =>
    [...group(rows.filter(counted), (r) => r.dealId)]
      .map(([dealId, rs]) => ({
        dealId,
        title: deals.get(dealId)?.title ?? rs[0].dealTitle ?? null,
        placeName: places.get(rs[0].placeId)?.name ?? null,
        organizerId: rs[0].organizerId ?? null,
        ...tally(rs, now),
      }))
      .sort((a, b) => b.month - a.month);
  const row = (r: Row) => ({
    _id: r._id,
    time: r.activatedAt ?? r._creationTime,
    dealTitle: titleOf(deals.get(r.dealId), r),
    placeName: places.get(r.placeId)?.name ?? null,
    perk: r.perk,
    condition: r.condition ?? null,
    groupSize: r.groupSize,
    alcoholFree: r.alcoholFree,
    showUntil: r.showUntil ?? 0,
    trial: r.trial ?? false, // the venue's own team trying the flow: shown marked, counted nowhere
    dispute: r.dispute ? { open: !!r.dispute.open, reason: r.dispute.reason, counts: !struck(r) } : null,
  });
  return { deals, places, perDeal, row };
}

/**
 * The guest's rows of this deal, and everyone's, in the period of each limit. With `device`, also the rows other accounts
 * claimed on this phone: the per-guest limit holds per device too, so a second account doesn't get the deal again.
 */
async function limitRows(ctx: QueryCtx, { deal, place, userId, night, device }: { deal: Doc<'deals'>; place: Doc<'places'>; userId: Id<'users'>; night: string; device?: string }) {
  const guest = guestLimit(deal);
  const cap = deal.cap;
  const from = periodStart(guest.period, night);
  // The blocker looks at the guest's and the phone's rows at the whole place: it may close all of its deals.
  const block = dealBlock(place);
  const since = blockFrom(block, night);
  const rows = () => ctx.db.query('redemptions');
  const [mine, onDevice, atPlace, deviceAtPlace, all] = await Promise.all([
    rows().withIndex('by_user_deal_day', (q) => q.eq('userId', userId).eq('dealId', deal._id).gte('day', from)).take(LIMIT_SCAN),
    device ? rows().withIndex('by_deal_device_day', (q) => q.eq('dealId', deal._id).eq('deviceKey', device).gte('day', from)).take(LIMIT_SCAN) : [],
    block.days > 0 ? rows().withIndex('by_user_place_day', (q) => q.eq('userId', userId).eq('placeId', place._id).gte('day', since)).take(LIMIT_SCAN) : [],
    block.days > 0 && device ? rows().withIndex('by_device_place_day', (q) => q.eq('deviceKey', device).eq('placeId', place._id).gte('day', since)).take(LIMIT_SCAN) : [],
    cap ? capRows(ctx, deal._id, cap, night) : [],
  ]);
  const others = onDevice.filter((r) => r.userId !== userId);
  return { guest, cap, mine, others, all, blocked: blockedUntil([...atPlace, ...deviceAtPlace], block, deal._id, night) };
}

// A trial takes nothing out of the venue's total: its team trying the flow must not use up the guests' spots.
// null: the period holds more rows than one read takes, so the deal counts as sold out rather than oversold.
// shortcut: a cap above LIMIT_SCAN closes early; keep a counter row per deal and period when a venue sets one that high.
async function capRows(ctx: QueryCtx, dealId: Id<'deals'>, cap: Limit, night: string) {
  const rows = await ctx.db
    .query('redemptions')
    .withIndex('by_deal_day', (q) => q.eq('dealId', dealId).gte('day', periodStart(cap.period, night)))
    .take(LIMIT_SCAN);
  return rows.length === LIMIT_SCAN ? null : rows.filter((r) => !r.trial);
}

/** Spots left under the cap; null without one. */
const spotsLeft = (cap: Limit | undefined, rows: Row[] | null, now: number) => (cap ? (rows ? Math.max(0, cap.count - used(rows, now)) : 0) : null);

/** Where a guest stands with a deal: the open claim or live activation, spots left, and when they may claim again. */
function standing(rows: Awaited<ReturnType<typeof limitRows>>, now: number, night: string) {
  const open = rows.mine.find((r) => (activated(r) ? (r.showUntil ?? 0) > now : r.claimedUntil! > now));
  const atLimit = used(rows.mine, now) + used(rows.others, now) >= rows.guest.count;
  const limitAgain = atLimit ? (nextPeriod(rows.guest.period, night) ?? '') : null;
  return {
    open: open ?? null,
    // The night the guest may claim again ('' = never, 'ever'): the later of the per-guest limit and the blocker.
    again: limitAgain === '' || rows.blocked === null ? limitAgain : limitAgain === null || rows.blocked > limitAgain ? rows.blocked : limitAgain,
    left: spotsLeft(rows.cap, rows.all, now),
  };
}

async function load(ctx: QueryCtx, dealId: Id<'deals'>) {
  const deal = await ctx.db.get(dealId);
  const place = deal && (await ctx.db.get(deal.placeId));
  const city = place && (await ctx.db.get(place.cityId));
  if (!deal || !place || !city) throw new ConvexError('deal unavailable');
  return { deal, place, city };
}

const live = (deal: Doc<'deals'>, place: Doc<'places'>) => deal.status === 'active' && !deal.review && place.status === 'published';

/**
 * A claim keeps its 15 minutes: a pause, "Heute zu", an edit that goes back to review or the end of the deal's hours
 * must not take it from a group that stands at the bar. What we hid and what was deleted is gone at once.
 */
const honoured = (deal: Doc<'deals'>, place: Doc<'places'>) => deal.review !== 'rejected' && !deal.binnedAt && place.status === 'published';

/**
 * Claim a deal for a group: holds a spot in the limits for CLAIM_MS, from anywhere. Claiming again while a claim or
 * activation of this deal is open returns that one, so reopening the screen works.
 */
export const claim = mutation({
  // deviceId = src/utils/device.ts deviceId(), platform = EXPO_OS.
  args: { dealId: v.id('deals'), groupSize: v.number(), deviceId: v.string(), platform: v.optional(v.string()) },
  handler: async (ctx, { dealId, groupSize, deviceId, platform }) => {
    const user = await requireUser(ctx);
    const device = await deviceKey(deviceId);
    const status = await deviceStatus(ctx, device);
    if (status.banned) throw new ConvexError('device banned');
    // shortcut: the platform is the client's word, so a scripted client can say 'web' to skip attestation; close it
    // when the web gets its own check or loses deals.
    if (env.ATTEST_ENFORCE === '1' && platform !== 'web' && !status.attested) throw new ConvexError('device not verified');
    const { deal, place, city } = await load(ctx, dealId);
    const now = Date.now();
    const night = nightOf(now, city.timezone);
    const s = standing(await limitRows(ctx, { deal, place, userId: user._id, night, device }), now, night);
    if (s.open) return s.open._id;

    // Kill switch (docs/tech/FLAGS.md): off, every build gets the error it already shows for a deal that is gone.
    if (!live(deal, place) || !(await flagOn(ctx, 'dealClaims'))) throw new ConvexError('deal unavailable');
    if (!dealValidAt(deal, now, city.timezone)) throw new ConvexError('deal not valid now');
    const pick = redeemPerk(deal, groupSize, ageOf(user, now));
    if (typeof pick === 'string') throw new ConvexError(pick);
    if (s.again !== null) throw new ConvexError('limit reached');
    if (s.left === 0) throw new ConvexError('sold out');
    // Counts new claims only: a throw above rolls the counter back, and reopening returned earlier.
    await hit(ctx, 'redeem:' + user._id, CLAIMS_PER_HOUR, HOUR);
    // The venue's own team, or one of us, trying the flow: a trial (lib/redeem.ts `counted`).
    const trial = !!user.isAdmin || (!!place.organizerId && !!(await membershipOf(ctx, user._id, place.organizerId)));
    if (trial) {
      // Tonight's rows of the venue (of this deal, at a place without one): trials are free of the caps, so they have their own.
      const { organizerId } = place;
      const recent = organizerId
        ? await ctx.db.query('redemptions').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId).gt('_creationTime', now - 2 * DAY)).take(LIMIT_SCAN)
        : await ctx.db.query('redemptions').withIndex('by_deal_day', (q) => q.eq('dealId', dealId).eq('day', night)).take(LIMIT_SCAN);
      if (trialsUsed(recent, place._id, night, now) >= TRIAL_MAX) throw new ConvexError('trial limit');
    }

    return ctx.db.insert('redemptions', {
      dealId,
      placeId: place._id,
      organizerId: place.organizerId,
      userId: user._id,
      groupSize,
      perk: pick.perk,
      alcoholFree: pick.alcoholFree,
      ...(pick.condition && { condition: pick.condition }),
      day: night,
      claimedUntil: now + CLAIM_MS,
      deviceKey: device,
      ...(trial && { trial: true as const }),
    });
  },
});

async function ownClaim(ctx: MutationCtx, redemptionId: Id<'redemptions'>) {
  const user = await requireUser(ctx, true);
  const r = await ctx.db.get(redemptionId);
  if (!r || r.userId !== user._id) throw new ConvexError('not found');
  return r;
}

/**
 * Activate a claim in front of staff, at the venue: the phone must be within NEAR_M of the place. Coordinates are only
 * compared, never stored. Activating twice returns quietly. A faked fix (locationVerdict) is refused with
 * `{ blocked }` instead of a throw, so its security event is kept; a weak one activates and is flagged for staff.
 */
export const activate = mutation({
  args: {
    redemptionId: v.id('redemptions'),
    lat: v.number(),
    lng: v.number(),
    accuracy: v.number(),
    // From expo-location's LocationObject, and EXPO_OS.
    timestamp: v.optional(v.number()),
    mocked: v.optional(v.boolean()),
    platform: v.optional(v.string()),
  },
  handler: async (ctx, { redemptionId, lat, lng, accuracy, timestamp, mocked, platform }): Promise<{ blocked: 'mocked' | 'suspect' } | undefined> => {
    const r = await ownClaim(ctx, redemptionId);
    if (activated(r)) return;
    const now = Date.now();
    if (r.claimedUntil! <= now) throw new ConvexError('claim expired');
    const { deal, place, city } = await load(ctx, r.dealId);
    // Kill switch (docs/tech/FLAGS.md): off, every build gets the error it already shows for a deal that is gone.
    if (!honoured(deal, place) || !(await flagOn(ctx, 'dealClaims'))) throw new ConvexError('deal unavailable');
    // Rate-limited apart from claims. A 'too far' throw rolls the count back: older builds need it as a throw, and the
    // venue's edge is no secret (`get` sends the position and radius), so probing it gains nothing.
    await hit(ctx, 'activate:' + r.userId, ACTIVATIONS_PER_HOUR, HOUR);
    const verdict = locationVerdict(place, { lat, lng, accuracy, timestamp, mocked, platform }, now);
    const event = { userId: r.userId, deviceKey: r.deviceKey, placeId: place._id };
    if (verdict.kind === 'mocked' || verdict.kind === 'suspect') {
      await logSecurity(ctx, { ...event, kind: 'location.' + verdict.kind, ...(verdict.kind === 'suspect' && { detail: verdict.rule }) });
      return { blocked: verdict.kind };
    }
    if (!nearVenue(place, { lat, lng }, accuracy)) throw new ConvexError('too far');
    const flag = verdict.kind === 'weak' ? verdict.rule : undefined;
    if (flag) await logSecurity(ctx, { ...event, kind: flag === 'web' ? 'location.web' : 'location.weak', detail: flag });
    const done = { activatedAt: now, showUntil: now + SHOW_MS, ...(flag && { locationFlag: flag }) };
    await ctx.db.patch(r._id, done);
    await countRound(ctx, r, { ...r, ...done });
    await firstGroup(ctx, r);
    // A campaign's round: the venue's last one ends its deal, a few before it we and the venue are told (docs/tech/CAMPAIGNS.md).
    if (deal.campaignId && deal.cap && !r.trial) {
      const rows = await capRows(ctx, deal._id, deal.cap, nightOf(now, city.timezone));
      if (rows) await roundGiven(ctx, deal, deal.cap.count - rows.filter(activated).length);
    }
  },
});

/** Give a claim back before activating it (wrong group size, plans changed): the spot is free again. */
export const cancel = mutation({
  args: { redemptionId: v.id('redemptions') },
  handler: async (ctx, { redemptionId }) => {
    const r = await ownClaim(ctx, redemptionId);
    if (!activated(r)) await ctx.db.delete(r._id);
  },
});

/** The deal box's line: spots left, the guest's open claim or activation, and the night they may claim again. */
export const forDeal = query({
  args: { dealId: v.id('deals'), now: v.number() },
  handler: async (ctx, { dealId, now }) => {
    const userId = await authUserId(ctx);
    const deal = await ctx.db.get(dealId);
    const place = deal && (await ctx.db.get(deal.placeId));
    const city = place && (await ctx.db.get(place.cityId));
    if (!deal || !place || !city) return null;
    const night = nightOf(now, city.timezone);
    if (!userId) {
      const cap = deal.cap;
      return { left: spotsLeft(cap, cap ? await capRows(ctx, dealId, cap, night) : [], now), open: null, again: null };
    }
    const s = standing(await limitRows(ctx, { deal, place, userId, night }), now, night);
    return { left: s.left, again: s.again, open: s.open && { _id: s.open._id, activated: activated(s.open) } };
  },
});

/**
 * One redemption for its guest: a claim to activate, the live screen with the sign of the night, or the receipt.
 * Anyone else (and signed out) gets null. The sign is only sent while the activation is live.
 */
export const get = query({
  args: { redemptionId: v.string(), now: v.number() }, // from the URL: a bad id is "not found", not a crash
  handler: async (ctx, { redemptionId, now }) => {
    const userId = await authUserId(ctx);
    const id = ctx.db.normalizeId('redemptions', redemptionId);
    const r = id && (await ctx.db.get(id));
    if (!r || !userId || r.userId !== userId) return null;
    const { deals, places, row } = await withNames(ctx, [r]);
    const deal = deals.get(r.dealId);
    const place = places.get(r.placeId);
    const city = place && (await ctx.db.get(place.cityId));
    const on = activated(r);
    const isLive = on && (r.showUntil ?? 0) > now;
    const state: 'claimed' | 'expired' | 'live' | 'done' = on ? (isLive ? 'live' : 'done') : r.claimedUntil! > now ? 'claimed' : 'expired';
    return {
      ...row(r),
      state,
      claimedUntil: r.claimedUntil ?? null,
      rules: deal?.rules ?? [],
      finePrint: deal?.finePrint ?? null,
      sign: isLive && city ? await daySign(env.IP_HASH_SALT, r.placeId, nightOf(r.activatedAt!, city.timezone)) : null,
      // A deleted deal can't say whether it had alcohol: no ID hint then.
      checkId: !!deal && checkId(deal, r.alcoholFree),
      // The claimed screen's deal card: the tier the group got (its perk is the row's own, it may be the alcohol-free one).
      tier: (() => {
        const tier = deal?.tiers.find((x) => x.perk === r.perk || x.perkAlcoholFree === r.perk) ?? (deal && pickTier(deal.tiers, r.groupSize));
        return tier ? { minGroupSize: tier.minGroupSize, price: tier.price ?? null, regularPrice: tier.regularPrice ?? null } : null;
      })(),
      // Where to activate: the claimed screen watches the guest's position against it (`nearVenue`, the same rule as `activate`).
      place: place ? { name: place.name, address: place.address, lat: place.lat, lng: place.lng, radiusM: place.radiusM ?? null, entrances: place.entrances ?? null } : null,
    };
  },
});

// The live code is checked against the server clock: a slot more than one off is refused, so it can't be precomputed.
// Everything else reads the time from `slot` (its start), so the result depends on the args alone and is safe to cache.
const slotNow = (slot: number) => Math.abs(slot - tickSlot(Date.now())) <= 1;

/** The live code on the guest's screen, for `slot` = tickSlot(now); null outside the live window. */
export const code = query({
  args: { redemptionId: v.id('redemptions'), slot: v.number() },
  handler: async (ctx, { redemptionId, slot }) => {
    const userId = await authUserId(ctx);
    const r = await ctx.db.get(redemptionId);
    if (!r || r.userId !== userId || !activated(r) || !slotNow(slot)) return null;
    if ((r.showUntil ?? 0) <= slot * TICK_MS) return null;
    return liveCode(env.IP_HASH_SALT, r._id, slot);
  },
});

/**
 * Staff: the sign of the night per place, and the live code of each activation on a guest's screen right now, with
 * the first two letters of the guest's name so staff can tell two groups apart. Staff may read.
 */
export const staffLive = query({
  args: { organizerId: v.id('organizers'), slot: v.number() },
  handler: async (ctx, { organizerId, slot }) => {
    const { organizer } = await requireRole(ctx, organizerId, 'staff');
    const city = await ctx.db.get(organizer.cityId);
    if (!city) return null;
    const now = slot * TICK_MS;
    const places = await ctx.db
      .query('places')
      .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId))
      .filter((q) => q.eq(q.field('binnedAt'), undefined))
      .take(50);
    // Tonight's sign, give or take a day for a phone whose clock is off: nobody who leaves the team takes later ones along.
    if (Math.abs(now - Date.now()) > DAY) return null;
    const night = nightOf(now, city.timezone);
    // showUntil is set on activation only, so these are exactly the activations still on a guest's screen.
    const liveRows = await ctx.db
      .query('redemptions')
      .withIndex('by_organizer_show', (q) => q.eq('organizerId', organizerId).gt('showUntil', now))
      .take(200);
    const users = await byId(ctx, liveRows.flatMap((r) => (r.userId ? [r.userId] : [])));
    return {
      signs: await Promise.all(places.map(async (p) => ({ placeId: p._id, placeName: p.name, ...(await daySign(env.IP_HASH_SALT, p._id, night)) }))),
      live: await Promise.all(
        liveRows.map(async (r) => ({
          _id: r._id,
          // A staff phone whose clock is off gets no code, but still the sign.
          code: slotNow(slot) ? await liveCode(env.IP_HASH_SALT, r._id, slot) : null,
          nameHint: ((r.userId && users.get(r.userId)?.name) || '').trim().slice(0, 2) || null,
          // A weak location signal at activation: staff look twice at the sign and the code.
          unsure: r.locationFlag !== undefined,
          trial: r.trial ?? false,
        })),
      ),
    };
  },
});

/** Daily: claims that ran out without activation hold nothing; drop them. */
export const cleanupClaims = internalMutation({
  args: {},
  handler: async (ctx) => {
    // The week before yesterday: older run-out claims were dropped by earlier runs (up to 6 missed days are caught up).
    const to = Date.now() - DAY;
    const rows = await ctx.db
      .query('redemptions')
      .withIndex('by_creation_time', (q) => q.gte('_creationTime', to - 7 * DAY).lt('_creationTime', to))
      .order('desc')
      .take(1000);
    await Promise.all(rows.filter((r) => !activated(r)).map((r) => ctx.db.delete(r._id)));
  },
});

const ANON_AFTER = 90 * DAY;

/**
 * Daily (privacy text § 9): after 90 days a redemption no longer names the guest or their phone; venues keep the count.
 * 90 days outlast every per-guest limit but 'ever', so those keep both while their deal exists.
 * shortcut: reads the week before the cutoff, so up to 6 missed days are caught up; scan all rows if the job ever stops longer.
 */
export const anonymize = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - ANON_AFTER;
    const rows = await ctx.db
      .query('redemptions')
      .withIndex('by_creation_time', (q) => q.gte('_creationTime', cutoff - 7 * DAY).lt('_creationTime', cutoff))
      .take(2000);
    const named = rows.filter((r) => r.userId !== undefined || r.deviceKey !== undefined);
    const deals = await byId(ctx, named.map((r) => r.dealId));
    await Promise.all(
      named.filter((r) => {
        const deal = deals.get(r.dealId);
        return !(deal && guestLimit(deal).period === 'ever');
      }).map((r) => ctx.db.patch(r._id, { userId: undefined, deviceKey: undefined })),
    );
  },
});

/** The caller's 20 newest redemptions, open claims included (they lead back to the activation). Signed out: []. */
export const mine = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    const userId = await authUserId(ctx);
    if (!userId) return [];
    const rows = await ctx.db
      .query('redemptions')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .order('desc')
      .take(20);
    const { row } = await withNames(ctx, rows);
    // Run-out claims are noise here; the daily cleanup removes them.
    return rows.filter((r) => activated(r) || r.claimedUntil! > now).map((r) => ({ ...row(r), claimed: !activated(r) }));
  },
});

/** Venue dashboard "Heute" + numbers. Staff may read; no guest names. `now` = the client's clock (queries stay cacheable). */
export const forOrganizer = query({
  args: { organizerId: v.id('organizers'), now: v.number() },
  handler: async (ctx, { organizerId, now }) => {
    const { organizer } = await requireRole(ctx, organizerId, 'staff');
    const city = await ctx.db.get(organizer.cityId);
    const raw = await ctx.db
      .query('redemptions')
      .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId).gt('_creationTime', now - 30 * DAY))
      .order('desc')
      .take(SCAN);
    const rows = raw.filter(activated); // claims aren't visits yet
    const { perDeal, row } = await withNames(ctx, rows);
    const day = city && nightOf(now, city.timezone);
    // The list shows a trial (marked); the numbers leave it out.
    const today = rows.filter((r) => r.day === day).map((r) => ({ ...row(r), live: (r.showUntil ?? 0) > now }));
    // The nights before that a group can still be objected to ("Stimmt nicht"), and the answers to those that were.
    // shortcut: the newest 300; page them once a venue has more than 40 groups a night.
    const earlier = rows.filter((r) => r.day !== day && !r.trial && (r.activatedAt ?? r._creationTime) > now - DISPUTE_MS).slice(0, 300).map(row);
    const t = tally(rows.filter(counted), now);
    return {
      today,
      earlier,
      counts: {
        today: today.filter((r) => !r.trial && r.dispute?.counts !== false).length,
        week: t.week,
        month: t.month,
        // Over 30 days, one decimal; null without redemptions.
        avgGroupSize: t.month ? Math.round((t.guestsMonth / t.month) * 10) / 10 : null,
      },
      deals: perDeal(now),
      truncated: raw.length === SCAN,
    };
  },
});

/**
 * "Stimmt nicht": the venue says a group was not there, was smaller or is in the list twice. It stops counting at once and
 * waits in our inbox. `reason` null takes an objection back while it waits. Any member of the team: they were at the bar.
 */
export const dispute = mutation({
  args: { redemptionId: v.id('redemptions'), reason: v.union(v.literal('absent'), v.literal('fewer'), v.literal('twice'), v.null()) },
  handler: async (ctx, { redemptionId, reason }) => {
    const r = await ctx.db.get(redemptionId);
    if (!r?.organizerId) throw new ConvexError('not found');
    const access = await requireRole(ctx, r.organizerId, 'staff');
    const now = Date.now();
    if (!canDispute(r, now)) throw new ConvexError('dispute closed');
    if (reason === null && !r.dispute) return;
    await hit(ctx, 'dispute:' + access.user._id, 60, HOUR);
    const dispute = reason ? { reason, at: r.dispute?.at ?? now, open: true as const } : undefined;
    await ctx.db.patch(r._id, { dispute });
    await countRound(ctx, r, { ...r, dispute });
    if (!reason) await clearClaim(ctx, claimKey('report', r._id));
    await audit(ctx, access, reason ? 'redemption.dispute' : 'redemption.undispute', { organizerId: r.organizerId, target: r._id, detail: reason ?? undefined });
  },
});

/** The admin inbox's cards (convex/inbox.ts, lane `report`): the objections that wait for our answer. */
export async function openDisputes(ctx: QueryCtx, n: number) {
  const rows = await ctx.db
    .query('redemptions')
    .withIndex('by_dispute', (q) => q.eq('dispute.open', true))
    .take(n);
  const { row } = await withNames(ctx, rows);
  // Each venue read once, from the earliest of its objections' windows on. shortcut: LIMIT_SCAN redemptions for all of them; read per objection again once a venue passes that in two months.
  const venues = new Map(
    await Promise.all(
      [...group(rows, (r) => r.organizerId)].map(async ([organizerId, own]) => {
        const since = Math.min(...own.map((r) => r._creationTime)) - 30 * DAY;
        const theirs = await ctx.db
          .query('redemptions')
          .withIndex('by_organizer', (q) => q.eq('organizerId', organizerId).gt('_creationTime', since))
          .take(LIMIT_SCAN);
        return [organizerId, theirs.filter((x) => activated(x) && !x.trial)] as const;
      }),
    ),
  );
  return rows.map((r) => {
    // How often this venue objects: one group is a mistake at the bar, half of them is a pattern.
    const month = venues.get(r.organizerId)!.filter((x) => x._creationTime > r._creationTime - 30 * DAY);
    return { r, card: { ...row(r), reason: r.dispute!.reason, unsure: r.locationFlag !== undefined, groups: month.length, disputes: month.filter((x) => x.dispute).length } };
  });
}

/** Our answer to an objection: the group counts after all, or it stays out. */
export const judge = mutation({
  args: { id: v.id('redemptions'), counts: v.boolean() },
  handler: async (ctx, { id, counts }) => {
    const user = await requireAdmin(ctx);
    const r = await ctx.db.get(id);
    if (!r?.dispute) throw new ConvexError('not found');
    if (!r.dispute.open) return; // the other admin was faster, or the month is fixed
    const dispute = { reason: r.dispute.reason, at: r.dispute.at, counts };
    await ctx.db.patch(id, { dispute });
    await countRound(ctx, r, { ...r, dispute });
    await clearClaim(ctx, claimKey('report', id));
    await audit(ctx, { user }, counts ? 'admin.redemption.counts' : 'admin.redemption.struck', { organizerId: r.organizerId, target: id });
  },
});

/** Admin: raw numbers for everything, 7 and 30 days; with `organizerId` only that venue's (its detail pane). */
export const adminStats = query({
  args: { now: v.number(), organizerId: v.optional(v.id('organizers')) },
  handler: async (ctx, { now, organizerId }) => {
    await requireAdmin(ctx);
    const since = now - 30 * DAY;
    const raw = await (
      organizerId
        ? ctx.db.query('redemptions').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId).gt('_creationTime', since))
        : ctx.db.query('redemptions').withIndex('by_creation_time', (q) => q.gt('_creationTime', since))
    )
      .order('desc')
      .take(SCAN);
    const rows = raw.filter(counted);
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
      truncated: raw.length === SCAN,
    };
  },
});
