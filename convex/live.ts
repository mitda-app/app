// Live signals that need a read of their own (docs/tech/HYPE.md "Live signals"). "Heute was los" is not here: it comes
// with the feed rows (`tonightUntil`, written hourly by convex/hype.ts). The rules are pure and tested in convex/lib/live.ts.
import { v } from 'convex/values';

import { query } from './_generated/server';
import { optionalUser } from './lib/access';
import { dealLeft } from './lib/live';
import { counted, dealCap, periodStart } from './lib/redeem';
import { ageOf, blocked, isAdult } from './lib/social';
import { DAY, HOUR } from './lib/time';
import { membersOf } from './rounds';

// shortcut: reads up to CAP rounds / active deals in one go; fine for one small city, add a city to the index past that.
const CAP = 500;
const AHEAD = 8 * DAY; // the feed's longest range is a week from tonight

/**
 * "Runde sucht noch 2" on event cards: the most free seats of a round at each event, by event id. Viewer-specific on
 * purpose, never part of the shared feed rows: a round is only visible to its own age pool (under 18 / 18+), so
 * guests and people without an age get nothing. The viewer's own rounds are left out: they know about those.
 */
export const rounds = query({
  args: { now: v.number() }, // the client's clock, by the hour
  handler: async (ctx, { now }) => {
    const out: Record<string, number> = {};
    const me = await optionalUser(ctx);
    const age = me ? ageOf(me, Date.now()) : undefined; // the server's clock: a caller's `now` must not pick the age pool
    if (!me || age === undefined) return out;
    // An hour back at most: the event page stops showing rounds two hours after the start, and `now` is up to an hour old.
    const open = await ctx.db
      .query('rounds')
      .withIndex('by_start', (q) => q.gte('startsAt', now - HOUR).lt('startsAt', now + AHEAD))
      .take(CAP);
    // Crew-only rounds look for nobody outside the crew: no label on cards.
    const candidates = open.filter((r) => r.adult === isAdult(age) && r.hostId !== me._id && !r.crewOnly);
    const seats = await Promise.all(
      candidates.map(async (r) => {
        const [host, members] = await Promise.all([
          ctx.db.get(r.hostId),
          membersOf(ctx, r._id),
        ]);
        if (!host || blocked(me, host) || members.some((m) => m.userId === me._id)) return 0;
        return r.spots - members.filter((m) => m.status === 'accepted').length;
      }),
    );
    candidates.forEach((r, i) => {
      if (seats[i] > (out[r.eventId] ?? 0)) out[r.eventId] = seats[i];
    });
    return out;
  },
});

/**
 * "Fast weg" on cards: the deals with little ('few') or nothing ('none') left of their limit, by deal id (and, for
 * builds before 1.45, by place id for the place's first deal); every other deal is not in the answer. In words, never the number. The same for every viewer, so one cached answer
 * serves all; it is asked again whenever a deal is claimed, which is why this is not part of the feed rows.
 */
export const deals = query({
  args: { night: v.string() }, // the city-local night ('YYYY-MM-DD', 06:00 cut), as on redemptions
  handler: async (ctx, { night }) => {
    const out: Record<string, 'none' | 'few'> = {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(night)) return out;
    const active = await ctx.db
      .query('deals')
      .withIndex('by_status', (q) => q.eq('status', 'active'))
      .take(CAP);
    // Every deal with a limit, keyed by its own id: a card reads the deal it shows (the teaser's `_id`), whichever of a
    // place's deals that is. Builds before 1.45 read by place id: they get the place's first deal, as before.
    const shown = active.filter((d) => dealCap(d));
    const seen = new Set<string>();
    const first = new Set(active.filter((d) => !seen.has(d.placeId) && !!seen.add(d.placeId)).map((d) => d._id));
    const left = await Promise.all(
      shown.map(async (d) => {
        const cap = dealCap(d)!;
        const taken = await ctx.db
          .query('redemptions')
          .withIndex('by_deal_day', (q) => q.eq('dealId', d._id).gte('day', periodStart(cap.period, night)))
          .take(CAP);
        // Only activations count: a claim can still run out, an activation can't, so "at most this many left" is certain.
        return dealLeft(cap.count, cap.count - taken.filter(counted).length);
      }),
    );
    shown.forEach((d, i) => {
      if (left[i] === 'some') return;
      out[d._id] = left[i];
      if (first.has(d._id)) out[d.placeId] = left[i];
    });
    return out;
  },
});
