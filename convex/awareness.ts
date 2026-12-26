// Admin side of the awareness signals (docs/tech/MANAGE.md "Awareness signals"): the claims that wait, and the decision.
// The venue side is the `awareness` field of the place and event forms (convex/manage.ts); the rule is in lib/awareness.ts.
import { ConvexError, v } from 'convex/values';

import type { Doc } from './_generated/dataModel';
import { mutation, type QueryCtx } from './_generated/server';
import { audit, requireAdmin } from './lib/access';
import { decided, signals } from './lib/awareness';
import { noteOrigins } from './lib/facts';
import { cached } from './lib/cache';
import { checkReason } from './lib/manage';
import { notifyOrganizer } from './lib/notify';
import { claimKey, clearClaim } from './lib/inbox';

/** Part of the admin queue (admin.queue): every place and event with signals waiting. */
export async function awarenessQueue(ctx: QueryCtx) {
  // Unset sorts before every array: gte([]) = "has a claim waiting".
  const [places, events] = await Promise.all([
    ctx.db
      .query('places')
      .withIndex('by_awareness_pending', (q) => q.gte('awarenessPending', []))
      .take(100),
    ctx.db
      .query('events')
      .withIndex('by_awareness_pending', (q) => q.gte('awarenessPending', []))
      .take(100),
  ]);
  const get = cached(ctx);
  const row = async (kind: 'place' | 'event', doc: Doc<'places'> | Doc<'events'>, title: string, placeName: string | null, startsAt: number | null) => ({
    _id: doc._id as string,
    kind,
    title,
    placeName,
    startsAt,
    live: signals(doc.awareness),
    pending: signals(doc.awarenessPending),
    organizerId: doc.organizerId ?? null,
    organizerName: (await get(doc.organizerId))?.name ?? null,
  });
  return Promise.all([
    ...places.map((p) => row('place', p, p.name, null, null)),
    ...events.map(async (e) => row('event', e, e.title, (await get(e.placeId))?.name ?? null, e.startsAt)),
  ]);
}

/** Approve or reject the waiting signals of one place or event. `reason` (rejections only) is shown to the venue. */
export const review = mutation({
  args: { kind: v.union(v.literal('place'), v.literal('event')), id: v.string(), approve: v.boolean(), reason: v.optional(v.string()) },
  handler: async (ctx, { kind, id, approve, reason }) => {
    const user = await requireAdmin(ctx);
    const note = approve ? undefined : checkReason(reason);
    const placeId = kind === 'place' ? ctx.db.normalizeId('places', id) : null;
    const eventId = kind === 'event' ? ctx.db.normalizeId('events', id) : null;
    const doc = placeId ? await ctx.db.get(placeId) : eventId ? await ctx.db.get(eventId) : null;
    if (!doc?.awarenessPending) throw new ConvexError('not pending');
    const patch = decided(doc, approve, note);
    if (placeId) await ctx.db.patch(placeId, patch);
    else if (eventId) await ctx.db.patch(eventId, patch);
    if (approve) await noteOrigins(ctx, doc, doc.origins?.awareness === 'ai' ? 'admin' : 'venue', null, ['awareness']); // the venue's claim, or one read off its website and borne out by us, now live
    await clearClaim(ctx, claimKey('review', id, 'awareness')); // decided: nobody "has" the inbox card any more

    const { organizerId } = doc;
    // Checked once for an event = checked for this venue's next events too (a place's signals belong to that place only).
    const organizer = approve && eventId && organizerId ? await ctx.db.get(organizerId) : null;
    if (organizer) await ctx.db.patch(organizer._id, { awarenessApproved: signals(organizer.awarenessApproved, doc.awarenessPending) });

    await audit(ctx, { user }, `admin.awareness.${approve ? 'approve' : 'reject'}`, {
      organizerId,
      target: id,
      detail: approve ? doc.awarenessPending.join(', ') : note,
    });
    if (organizerId) {
      await notifyOrganizer(ctx, organizerId, {
        kind: approve ? 'awareness.approved' : 'awareness.rejected',
        target: id,
        targetKind: kind,
        title: 'title' in doc ? doc.title : doc.name,
        detail: note,
      });
    }
  },
});
