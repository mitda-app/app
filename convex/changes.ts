// Changes to events (docs/tech/SOCIAL.md): a push (or a mail, where no push reaches) to everyone involved when an event is cancelled, its start moves by
// 30 minutes or more, or it gets another place. Every mutation that writes an event calls `eventChanged`.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, type MutationCtx, type QueryCtx } from './_generated/server';
import { changeOf, DEBOUNCE_MS, type Known } from './lib/changes';
import { eventReminders } from './homeReminders';
import { pushTo } from './lib/notify';
import { MAX_VOTE_ROWS } from './lib/plan';
import { membersOf } from './rounds';
import { CITY_TZ } from './lib/time';

// shortcut: reads the newest 1000 plans and 2000 lists per notice (neither has a by-event index), so a burst of new plans
// (limited per caller in `plans.create`, but not across many IPs) can push real planners out of the scan; add
// plan_events / list_items tables when they outgrow that or such a burst shows up.
const PLAN_SCAN = 1000;
const LIST_SCAN = 2000;
const ROUNDS = 200;

const isPublic = (e: Doc<'events'>) => e.status === 'published' || e.status === 'cancelled';
const stateOf = (e: Doc<'events'>): Known & { placeId?: Id<'places'> } => ({ startsAt: e.startsAt, placeId: e.placeId, cancelled: e.status === 'cancelled' });

/**
 * Call after every write that may change an event's start, place or status, with the row as it was before.
 * Remembers what people last knew (`changeKnown`) and sends one notice 10 minutes later about where things stand then.
 * Drafts that were never public and events that already started never start a notice.
 */
export async function eventChanged(ctx: MutationCtx, before: Doc<'events'>) {
  const after = await ctx.db.get(before._id);
  if (!after) return;
  // The way-home reminders set for it follow at once: one of them may be due before the notice (docs/tech/TRANSIT.md).
  await eventReminders(ctx, before, after);
  if (after.changeKnown) {
    // A notice is due. Its run is already scheduled unless the event was out of sight (back in review) until now.
    if (isPublic(before)) return;
  } else {
    if (!isPublic(before) || before.startsAt <= Date.now()) return;
    if (isPublic(after) && !changeOf(stateOf(before), stateOf(after))) return;
    await ctx.db.patch(after._id, { changeKnown: stateOf(before) });
  }
  if (isPublic(after)) await ctx.scheduler.runAfter(DEBOUNCE_MS, internal.changes.flush, { eventId: after._id });
}

/**
 * Signed-in people involved in the event, each once. `planned`: planned or voted with it, or in a round there ("Pläne
 * und Runden"); `saved`: only saved it ("Places und Events").
 */
async function audience(ctx: QueryCtx, eventId: Id<'events'>) {
  const [lists, plans, rounds] = await Promise.all([
    ctx.db.query('lists').order('desc').take(LIST_SCAN),
    ctx.db.query('plans').order('desc').take(PLAN_SCAN),
    ctx.db
      .query('rounds')
      .withIndex('by_event', (q) => q.eq('eventId', eventId))
      .take(ROUNDS),
  ]);
  // An open vote with this option, or a fixed plan that goes there. A fixed plan that goes elsewhere is done with it
  // (to another event, or to a place: then `winnerPlaceId` is set and `winnerId` is not).
  const involved = plans.filter((plan) => plan.eventIds.includes(eventId) && (plan.status === 'open' || plan.winnerId === eventId));
  const [votes, members] = await Promise.all([
    Promise.all(involved.map((plan) => ctx.db.query('votes').withIndex('by_plan_guest', (q) => q.eq('planId', plan._id)).take(MAX_VOTE_ROWS))),
    Promise.all(rounds.map((round) => membersOf(ctx, round._id))),
  ]);
  const planned = new Set<Id<'users'>>([
    ...involved.flatMap((plan) => (plan.creatorId ? [plan.creatorId] : [])),
    ...votes.flat().flatMap((vote) => (vote.userId ? [vote.userId] : [])),
    ...rounds.map((round) => round.hostId),
    ...members.flat().map((m) => m.userId),
  ]);
  const saved = new Set(lists.filter((list) => list.items.some((i) => i.kind === 'event' && i.id === eventId)).map((list) => list.ownerId));
  return { planned: [...planned], saved: [...saved].filter((id) => !planned.has(id)) };
}

/** Scheduled by `eventChanged`: tell people once about the event as it is now, compared with what they last knew. */
export const flush = internalMutation({
  args: { eventId: v.id('events') },
  returns: v.null(),
  handler: async (ctx, { eventId }) => {
    const e = await ctx.db.get(eventId);
    const known = e?.changeKnown;
    if (!e || !known || !isPublic(e)) return null; // in review or hidden: `eventChanged` schedules again when it is back
    const now = Date.now();
    // Over by both the old and the new start (e.g. it sat in review for days): nobody needs to hear.
    const over = Math.max(known.startsAt, e.startsAt) < now - DEBOUNCE_MS;
    const change = over ? null : changeOf(known, stateOf(e));
    const moved = change && change.kind !== 'event.cancelled';
    await ctx.db.patch(e._id, { changeKnown: undefined, ...(moved && { changed: { at: now, time: change.time, place: change.place } }) });
    if (!change) return null;

    const found = e.placeId ? await ctx.db.get(e.placeId) : null;
    const place = found?.status === 'published' ? found.name : undefined;
    const tz = (await ctx.db.get(e.cityId))?.timezone ?? CITY_TZ;
    // The text is written per recipient (lib/notify.ts): a moved event names its place only when that changed too.
    const args = { title: e.title, place: change.kind === 'event.moved' && !change.place ? undefined : place, reason: e.cancelReason, at: e.startsAt, now, tz };
    const { planned, saved } = await audience(ctx, e._id);
    // An account no push reaches (the web) gets the same as one mail.
    await pushTo(ctx, planned, change.kind, args, `/e/${e._id}`);
    await pushTo(ctx, saved, change.kind, args, `/e/${e._id}`, { kind: 'places' });
    return null;
  },
});
