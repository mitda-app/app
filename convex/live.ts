// Live signals that need a read of their own (docs/tech/HYPE.md "Live signals"). "Heute was los" is not here: it comes
// with the feed rows (`tonightUntil`, written hourly by convex/hype.ts). The rules are pure and tested in convex/lib/live.ts.
import { v } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import { query } from './_generated/server';
import { authUserId } from './lib/access';
import { dealLeft } from './lib/live';
import { activated, dealCap, periodStart } from './lib/redeem';
import { ageOf, isAdult } from './lib/social';

const HOUR = 3_600_000;
// shortcut: reads up to CAP rounds / deals in one go; fine for one small city, index deals by status past that.
const CAP = 500;

// The rule of convex/rounds.ts: taking someone out of your crew hides you from each other, rounds included.
const blocked = (a: Doc<'users'>, b: Doc<'users'>) => !!a.crewRemoved?.includes(b._id) || !!b.crewRemoved?.includes(a._id);

/**
 * "Runde sucht noch 2" on event cards: the most free seats of a round at each event, by event id. Viewer-specific on
 * purpose, never part of the shared feed rows: a round is only visible to its own age pool (under 18 / 18+), so
 * guests and people without an age get nothing. The viewer's own rounds are left out: they know about those.
 */
export const rounds = query({
  args: { now: v.number() }, // the client's clock, by the hour
  handler: async (ctx, { now }) => {
    const out: Record<string, number> = {};
    const userId = await authUserId(ctx);
    const me = userId ? await ctx.db.get(userId) : null;
    const age = me ? ageOf(me, Date.now()) : undefined; // the server's clock: a caller's `now` must not pick the age pool
    if (!me || age === undefined) return out;
    // An hour back at most: the event page stops showing rounds two hours after the start, and `now` is up to an hour old.
    const open = await ctx.db.query('rounds').withIndex('by_start', (q) => q.gte('startsAt', now - HOUR)).take(CAP);
    for (const r of open) {
      if (r.adult !== isAdult(age) || r.hostId === me._id) continue;
      const host = await ctx.db.get(r.hostId);
      if (!host || blocked(me, host)) continue;
      const members = await ctx.db.query('roundMembers').withIndex('by_round', (q) => q.eq('roundId', r._id)).take(50);
      if (members.some((m) => m.userId === me._id)) continue;
      const left = r.spots - members.filter((m) => m.status === 'accepted').length;
      if (left > (out[r.eventId] ?? 0)) out[r.eventId] = left;
    }
    return out;
  },
});

/**
 * "Fast weg" on cards: the places whose deal has little ('few') or nothing ('none') left of its limit, by place id;
 * every other place is not in the answer. In words, never the number. The same for every viewer, so one cached answer
 * serves all; it is asked again whenever a deal is claimed, which is why this is not part of the feed rows.
 */
export const deals = query({
  args: { night: v.string() }, // the city-local night ('YYYY-MM-DD', 06:00 cut), as on redemptions
  handler: async (ctx, { night }) => {
    const out: Record<string, 'none' | 'few'> = {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(night)) return out;
    const seen = new Set<string>();
    for (const d of await ctx.db.query('deals').take(CAP)) {
      // The deal a card shows: the place's first active one (`activeDeal`).
      if (d.status !== 'active' || seen.has(d.placeId)) continue;
      seen.add(d.placeId);
      const cap = dealCap(d);
      if (!cap) continue;
      const taken = await ctx.db
        .query('redemptions')
        .withIndex('by_deal_day', (q) => q.eq('dealId', d._id).gte('day', periodStart(cap.period, night)))
        .take(CAP);
      // Only activations count: a claim can still run out, an activation can't, so "at most this many left" is certain.
      const left = dealLeft(cap.count, cap.count - taken.filter(activated).length);
      if (left !== 'some') out[d.placeId] = left;
    }
    return out;
  },
});
