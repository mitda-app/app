// A Place changes hands (docs/tech/ADMIN.md "Place and Place-Konto"): an approved claim and an admin's own assignment.
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import { DAY } from './time.ts';

/**
 * Gives a Place to an account, with what the one before posted there: events, series and the giveaways of those events.
 * Deals hang on the Place and move by themselves; what others post at the Place stays theirs. Redemptions and the
 * conversation are the history of the account that had them, and stay with it.
 */
export async function handPlace(ctx: MutationCtx, place: Doc<'places'>, organizerId: Id<'organizers'>) {
  const from = place.organizerId;
  await ctx.db.patch(place._id, {
    organizerId,
    picturesOff: undefined, // a no to the picture release was about what we chose; from here its own people choose
  });
  // shortcut: the newest 2000 events of the place (upcoming ones are never cut off); page past that
  const events = await ctx.db
    .query('events')
    .withIndex('by_place_start', (q) => q.eq('placeId', place._id))
    .order('desc')
    .take(2000);
  for (const e of events.filter((x) => !x.organizerId || x.organizerId === from)) {
    await ctx.db.patch(e._id, { organizerId });
    if (e.startsAt < Date.now() - DAY) continue; // over: its giveaway is history too
    const giveaways = await ctx.db.query('giveaways').withIndex('by_event', (q) => q.eq('eventId', e._id)).collect();
    await Promise.all(giveaways.map((g) => ctx.db.patch(g._id, { organizerId })));
  }
  if (!from) return;
  // shortcut: reads up to 500 series of the account before; add a by_place index past that
  const series = await ctx.db
    .query('eventSeries')
    .withIndex('by_organizer', (q) => q.eq('organizerId', from))
    .take(500);
  await Promise.all(series.filter((s) => s.placeId === place._id).map((s) => ctx.db.patch(s._id, { organizerId })));
}
