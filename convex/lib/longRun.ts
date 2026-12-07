// The stored mark of a long run (convex/lib/span.ts): `events.longUntil` is the end of an event that runs longer than a
// week, unset on every other one, so the feed finds the few exhibitions that are on through an index instead of
// reading every upcoming event (convex/feed.ts `eventsIn`).
import type { Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import { longUntilOf } from './span';

/** Call after every write that sets an event's start or end: brings `longUntil` in line, writing only when it changed. */
export async function markLongRun(ctx: MutationCtx, eventId: Id<'events'>) {
  const e = await ctx.db.get(eventId);
  if (e && e.longUntil !== longUntilOf(e)) await ctx.db.patch(eventId, { longUntil: longUntilOf(e) });
}
