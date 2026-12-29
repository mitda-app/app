// Numbers (docs/tech/NUMBERS.md): the app's sign of life per install, the daily counts of what people make, and the
// admins' numbers page. Everything kept is a count; the only row per device is `installs`, with no user and no IP.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc } from './_generated/dataModel';
import { internalMutation, query, type QueryCtx } from './_generated/server';
import { bump } from './funnel';
import { requireAdmin } from './lib/access';
import { cityBySlug } from './lib/city';
import { ACTION_KEYS, beatCounts, dayOf, history, installStats, monthsBack, NOTHING_MADE, weekOf, type Made } from './lib/pulse';
import { hit, saltedHash, tryHit } from './lib/rateLimit';
import { counted } from './lib/redeem';
import { DAY, HOUR } from './lib/time';

const KEEP_MS = 90 * DAY; // an install not seen for this long is forgotten
// shortcut: the numbers page reads at most this many installs (it says so: `truncated`); keep live counters in a table when it does.
const SCAN = 5000;
// shortcut: a day's count of one table stops at this many rows; count on write (`bump`) when a table makes that many a day.
const CAP = 1000;

// Its own hash, not `deviceKey`: an install row must not be joinable to `devices`, which knows the account.
const installKey = async (deviceId: string) => 'i' + (await saltedHash('install:' + deviceId.slice(0, 200)));

/**
 * One beat of an install (POST /pulse, convex/http.ts): remembers when it was last open and counts it once per day,
 * week and month. Over the limit it is refused (429), which the app ignores.
 */
export const beat = internalMutation({
  args: {
    deviceId: v.string(),
    platform: v.union(v.literal('ios'), v.literal('android'), v.literal('web')),
    version: v.string(),
    city: v.optional(v.string()),
    ipHash: v.string(),
    account: v.optional(v.boolean()), // unset: the token could not be checked, the row keeps what it said
  },
  handler: async (ctx, { deviceId, platform, version, city, ipHash, account }) => {
    const key = await installKey(deviceId);
    // Per IP only (it throws, so nothing of an over-limit beat is kept): a counter per install would tie install and IP together.
    await hit(ctx, `pulse:${ipHash}`, 3000, HOUR);
    const now = Date.now();
    const prev = await ctx.db
      .query('installs')
      .withIndex('by_key', (q) => q.eq('key', key))
      .unique();
    // A script minting install ids gets few rows per IP; a carrier's shared IP on a launch evening still fits.
    if (!prev && !(await tryHit(ctx, `pulse-new:${ipHash}`, 200, HOUR))) return;
    const signedIn = account ?? prev?.account ?? false;
    const row = {
      platform,
      version: /^\d+\.\d+\.\d+$/.test(version) ? version : 'unknown',
      city: city && (await cityBySlug(ctx, city)) ? city : undefined,
      account: signedIn,
      accountDay: signedIn ? dayOf(now) : prev?.accountDay,
      lastSeen: now,
    };
    if (prev) await ctx.db.patch(prev._id, row);
    else await ctx.db.insert('installs', { key, firstSeen: now, ...row });
    for (const c of beatCounts(prev, now, platform, signedIn)) await bump(ctx, c.day, c.step);
  },
});

/**
 * "Nutzung mitzählen" switched off on a device (POST /pulse with `off`; Art. 21 GDPR): its row goes. The day counts it
 * already added stay: they are numbers, with nothing of the device in them.
 */
export const forget = internalMutation({
  args: { deviceId: v.string(), ipHash: v.string() },
  handler: async (ctx, { deviceId, ipHash }) => {
    await hit(ctx, `pulse:${ipHash}`, 3000, HOUR);
    const key = await installKey(deviceId);
    const row = await ctx.db
      .query('installs')
      .withIndex('by_key', (q) => q.eq('key', key))
      .unique();
    if (row) await ctx.db.delete(row._id);
  },
});

const TABLES = {
  accounts: 'users',
  plans: 'plans',
  votes: 'votes',
  rounds: 'rounds',
  follows: 'follows',
  redemptions: 'redemptions',
  visits: 'visits',
  evenings: 'evenings',
  reports: 'reports',
  push: 'pushTokens',
} as const;

/** What was made on the UTC day `day` (days since 1970): the rows created then per table, the opens from their day counters. */
async function madeOn(ctx: QueryCtx, day: number): Promise<Made> {
  const created = (table: (typeof TABLES)[keyof typeof TABLES]) =>
    ctx.db
      .query(table)
      .withIndex('by_creation_time', (q) => q.gte('_creationTime', day * DAY).lt('_creationTime', (day + 1) * DAY))
      .take(CAP);
  const [plans, redemptions, opens, ...rest] = await Promise.all([
    created('plans') as Promise<Doc<'plans'>[]>,
    created('redemptions') as Promise<Doc<'redemptions'>[]>,
    ctx.db.query('opens').withIndex('by_day', (q) => q.eq('day', day)).take(CAP * 2),
    ...ACTION_KEYS.map(async (key) => (key === 'plans' || key === 'redemptions' || key === 'opens' ? 0 : (await created(TABLES[key])).length)),
  ]);
  return {
    ...(Object.fromEntries(ACTION_KEYS.map((key, i) => [key, rest[i]])) as Record<(typeof ACTION_KEYS)[number], number>),
    plans: plans.length,
    redemptions: redemptions.filter(counted).length, // a claim nobody activated is no redemption
    opens: opens.reduce((n, o) => n + o.count, 0),
    planners: new Set(plans.flatMap((p) => p.creatorId ?? p.creatorGuest ?? [])).size,
  };
}

/**
 * Daily, shortly after midnight UTC (convex/crons.ts): the last two days' counts as `a_<key>` rows, because rounds, plans and
 * evenings are deleted later and would take their numbers with them. Sets the counts, so a second run changes nothing.
 * Also forgets installs not seen for 90 days.
 */
export const snapshot = internalMutation({
  args: {},
  handler: async (ctx) => {
    const today = Math.floor(Date.now() / DAY);
    // The day before too: a deal claimed before midnight and activated after it still counts, and a missed run is made up.
    for (const day of [today - 2, today - 1]) {
      for (const [key, n] of Object.entries(await madeOn(ctx, day))) if (n) await bump(ctx, dayOf(day * DAY), `a_${key}`, n, true);
    }
    const gone = await ctx.db
      .query('installs')
      .withIndex('by_last_seen', (q) => q.lt('lastSeen', Date.now() - KEEP_MS))
      .take(500);
    await Promise.all(gone.map((r) => ctx.db.delete(r._id)));
    // More left than one batch: continue right away instead of waiting a day.
    if (gone.length === 500) await ctx.scheduler.runAfter(0, internal.pulse.snapshot, {});
  },
});

/** The first of the 8 weeks the page shows (that covers its 30 days). */
const since = (now: number) => weekOf(now - 49 * DAY);
/** The counter rows of the closed days, `since` to yesterday, one read per day and `range` of steps. */
const closedDays = async (ctx: QueryCtx, now: number, ranges: { from: string; to: string }[]) => {
  const start = Date.parse(since(now));
  const days = Array.from({ length: Math.floor((now - start) / DAY) }, (_, i) => dayOf(start + i * DAY));
  const rows = days.flatMap((day) => ranges.map(({ from, to }) => ctx.db.query('funnel').withIndex('by_day_step', (q) => q.eq('day', day).gte('step', from).lt('step', to)).collect()));
  return (await Promise.all(rows)).flat();
};
// The `p_` counters of a closed day still move: a beat counts on its week's Monday, its month's 1st, and "came back" on
// the week the install was new. Everything else (`a_`, `use_`, `ask_`, the picks) stays as it is.
const BEATS = [{ from: 'p_', to: 'p`' }]; // '`' is the character after '_'
const REST = [{ from: '', to: 'p_' }, { from: 'p`', to: '\uffff' }];

/**
 * "Zahlen" in the admin area, the part that moves: installs now, the active and returning counts, what today adds. The
 * page adds `adminPast` to it (lib/pulse.ts `addHistory`). `now` comes from the client (cacheable).
 */
export const adminStats = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    const [installs, cities, beats, rows, monthRows, today] = await Promise.all([
      ctx.db
        .query('installs')
        .withIndex('by_last_seen', (q) => q.gte('lastSeen', now - KEEP_MS))
        .order('desc')
        .take(SCAN),
      ctx.db.query('cities').collect(),
      closedDays(ctx, now, BEATS),
      ctx.db.query('funnel').withIndex('by_day_step', (q) => q.eq('day', dayOf(now))).collect(),
      // The months before the 8 weeks are one row each.
      Promise.all(
        monthsBack(now, 6)
          .filter((month) => month < since(now))
          .map((month) => ctx.db.query('funnel').withIndex('by_day_step', (q) => q.eq('day', month).eq('step', 'p_month')).unique()),
      ),
      madeOn(ctx, Math.floor(now / DAY)),
    ]);
    return {
      ...installStats(installs, cities, now),
      truncated: installs.length === SCAN, // then the install numbers are lower bounds
      ...history([...beats, ...rows, ...monthRows.flatMap((r) => r ?? [])], today, now),
    };
  },
});

/** What the closed days add to `adminStats`: nearly all of the counter rows, read once a day instead of on every app start. `day`: today, in days since 1970. */
export const adminPast = query({
  args: { day: v.number() },
  handler: async (ctx, { day }) => {
    await requireAdmin(ctx);
    return history(await closedDays(ctx, day * DAY, REST), NOTHING_MADE, day * DAY);
  },
});
