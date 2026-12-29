// The admins' daily digest and the venues' journey stages (docs/tech/ADMIN.md "Digest", "Venues"). The line and the
// send rule are pure in convex/lib/digest.ts.
import { v } from 'convex/values';

import { internalMutation, query, type QueryCtx } from './_generated/server';
import { pendingChanges, pendingQueue } from './admin';
import { coverageOf, venueStage } from './adminContent';
import { awarenessQueue } from './awareness';
import { flagged } from './moderation';
import { openGuesses } from './judge';
import { requireAdmin } from './lib/access';
import { daysSince, digestLine, stuckFirst, thinDays, totalOf, type Lanes } from './lib/digest';
import type { Stage } from './lib/journey';
import { adminIds, notifyUser } from './lib/notify';
import { openRepair } from './lib/repair';
import { tryHit } from './lib/rateLimit';
import { DAY, localDate, wallClock } from './lib/time';

const DIGEST_HOUR = 8;
const N = 200; // rows read per lane: a count stops growing there

/** What waits in each inbox lane (not `look`: it never blocks). Read straight from the tables, like the inbox does. */
async function lanesOf(ctx: QueryCtx, now: number): Promise<Lanes> {
  const [[requests, events, deals, series], placeChanges, awareness, messages, reports, mail, sources, guesses, flags] = await Promise.all([
    pendingQueue(ctx, N),
    pendingChanges(ctx, N),
    awarenessQueue(ctx),
    ctx.db
      .query('threads')
      .withIndex('by_admin_unread', (q) => q.gt('adminUnread', 0))
      .take(N),
    ctx.db
      .query('reports')
      .withIndex('by_status', (q) => q.eq('status', 'open'))
      .take(N),
    ctx.db
      .query('inboundMail')
      .withIndex('by_status', (q) => q.eq('status', 'unmatched'))
      .take(N),
    ctx.db.query('sources').filter((q) => q.eq(q.field('binnedAt'), undefined)).take(500),
    openGuesses(ctx),
    flagged(ctx, now),
  ]);
  return {
    requests: requests.length,
    review: events.length + deals.length + series.filter((s) => s.review === 'pending').length,
    placeChanges: placeChanges.length,
    awareness: awareness.length,
    messages: messages.length,
    reports: reports.length,
    mail: mail.length,
    repairs: sources.filter((s) => openRepair(s)).length,
    guesses: guesses.length,
    flags: flags.filter((f) => !f.waits).length, // the others are counted with the item they are on
  };
}

/** The morning push: lanes, the three venues stuck longest (by the stored stage), the thin days of the next 7 per city. */
async function lineOf(ctx: QueryCtx, now: number) {
  // shortcut: up to 1000 venues (no index on isHouse); page it past that.
  const [lanes, organizers, cities] = await Promise.all([lanesOf(ctx, now), ctx.db.query('organizers').take(1000), ctx.db.query('cities').collect()]);
  const venues = organizers
    .filter((o) => !o.isHouse)
    .map((o) => ({ organizerId: o._id, name: o.name, stage: (o.stage as Stage | undefined) ?? null, at: o.stageAt ?? o._creationTime }));
  const stuck = stuckFirst(venues)
    .filter((s) => s.stage !== null && s.stage !== 'live')
    .slice(0, 3)
    .map(({ organizerId, name, stage, at }) => ({ organizerId, name, stage: stage!, since: at, days: daysSince(now, at) }));
  const coverage = await Promise.all(cities.map((city) => coverageOf(ctx, city, now)));
  return digestLine(lanes, stuck, [...new Set(coverage.flatMap((c) => thinDays(c.days)))]);
}

/** The top of the inbox: the same numbers the morning push has. */
export const today = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    const lanes = await lanesOf(ctx, now);
    return { lanes, total: totalOf(lanes) };
  },
});

/**
 * Hourly (convex/crons.ts). (a) Keeps every venue's `stage` / `stageAt`: written only when the stage changed; a venue
 * seen for the first time gets its creation time, so an old venue reads as stuck since it joined. (b) In a city where it
 * is 08:xx, sends the digest to every admin, once per local day. (c) Drops inbox claims that ran out: a tab closed on
 * an open card leaves one, and `inbox.claims` reads a bounded number of rows.
 */
export const tick = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    for (const c of await ctx.db.query('adminClaims').filter((q) => q.lt(q.field('until'), now)).take(500)) await ctx.db.delete(c._id);
    // shortcut: every venue's stage in one transaction (~4 reads per venue + one per place); fine for a few hundred venues.
    // Split into scheduled batches when it nears the transaction's read limit.
    for (const o of await ctx.db.query('organizers').take(1000)) {
      if (o.isHouse) continue;
      const { stage } = await venueStage(ctx, o, now);
      if (stage !== o.stage) await ctx.db.patch(o._id, { stage, stageAt: o.stage ? now : o._creationTime });
    }
    for (const city of await ctx.db.query('cities').collect()) {
      if (wallClock(now, city.timezone).h !== DIGEST_HOUR) continue;
      // Once per local day, also when the job is run by hand in that hour or a second city has the same morning.
      if (!(await tryHit(ctx, `digest:${localDate(now, city.timezone)}`, 1, DAY))) continue;
      const line = await lineOf(ctx, now);
      if (!line) continue;
      await Promise.all((await adminIds(ctx)).map((id) => notifyUser(ctx, id, { kind: 'admin.digest', detail: line })));
    }
  },
});
