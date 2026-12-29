// The stored marks of an event of several days (convex/lib/span.ts): `events.longUntil` is the end of an event that
// runs longer than a week, unset on every other one, so the feed finds the few exhibitions that are on through an index
// instead of reading every upcoming event (convex/feed.ts `eventsIn`). `events.runUntil` is the same for a run of one to seven days
// (a festival), null on every other event; unset = not marked yet, and `eventsIn` looks at those by their start.
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import { longUntilOf, runUntilOf } from './span';

export const marksOf = (e: Doc<'events'>) => ({ longUntil: longUntilOf(e), runUntil: runUntilOf(e) });
export const marked = (e: Doc<'events'>) => e.longUntil === longUntilOf(e) && e.runUntil === runUntilOf(e);

/** Call after every write that sets an event's start or end: brings both marks in line, writing only when one changed. */
export async function markLongRun(ctx: MutationCtx, eventId: Id<'events'>) {
  const e = await ctx.db.get(eventId);
  if (e && !marked(e)) await ctx.db.patch(eventId, marksOf(e));
}
