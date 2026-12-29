// Changes to events (docs/tech/SOCIAL.md): a push (or a mail, where no push reaches) to everyone involved when an event is cancelled, deleted or
// hidden, its start moves by 30 minutes or more, or it gets another place. Every mutation that writes an event calls `eventChanged`.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, type MutationCtx, type QueryCtx } from './_generated/server';
import { giveawayFollows, takingPart } from './giveaways';
import { changeOf, DEBOUNCE_MS, isOff, type Known } from './lib/changes';
import { eventReminders } from './homeReminders';
import { pushTo } from './lib/notify';
import { MAX_VOTE_ROWS } from './lib/plan';
import { membersOf, syncRoundStarts } from './rounds';
import { CITY_TZ } from './lib/time';

// shortcut: reads the newest 1000 plans per notice (no by-event index), so a burst of new plans (limited per caller in
// `plans.create`, but not across many IPs) can push real planners out of the scan; add a plan_events table when they
// outgrow that or such a burst shows up. Lists (no by-item index either) are read whole, a page per run (`tellSaved`).
const PLAN_SCAN = 1000;
const LIST_PAGE = 1000;
const ROUNDS = 200;

/** People can be told how it stands: on, or off (`isOff`). A draft is back in review: nobody knows yet. */
const isSettled = (e: Doc<'events'>) => e.status !== 'draft';
const stateOf = (e: Doc<'events'>): Known & { placeId?: Id<'places'> } => ({ startsAt: e.startsAt, placeId: e.placeId, cancelled: isOff(e) });

/**
 * Call after every write that may change an event's start, place or status, with the row as it was before.
 * Remembers what people last knew (`changeKnown`) and sends one notice 10 minutes later about where things stand then.
 * Drafts that were never public and events that already started never start a notice.
 */
export async function eventChanged(ctx: MutationCtx, before: Doc<'events'>) {
  const after = await ctx.db.get(before._id);
  if (!after) return;
  // The way-home reminders set for it follow at once: one of them may be due before the notice (docs/tech/TRANSIT.md).
  // Deleted or hidden: with the notice (`flush`), so "Rückgängig" in time leaves them alone.
  if (after.status !== 'hidden') await eventReminders(ctx, before, after);
  // Rounds keep a copy of the start (for their index): it moves with the event.
  if (after.startsAt !== before.startsAt) await syncRoundStarts(ctx, after);
  // A hidden event's giveaway waits for it to come back (giveaways.tick).
  if (after.status !== 'hidden' && (after.startsAt !== before.startsAt || after.status !== before.status)) await giveawayFollows(ctx, after);
  if (after.changeKnown) {
    // A notice is due. Its run is already scheduled unless the event was out of sight (back in review) until now.
    if (isSettled(before)) return;
  } else {
    if (!isSettled(before) || before.startsAt <= Date.now()) return;
    if (isSettled(after) && !changeOf(stateOf(before), stateOf(after))) return;
    await ctx.db.patch(after._id, { changeKnown: stateOf(before) });
  }
  if (isSettled(after)) await ctx.scheduler.runAfter(DEBOUNCE_MS, internal.changes.flush, { eventId: after._id });
}

/** Signed-in people who planned or voted with the event, or are in a round there ("Pläne und Runden"), each once. */
async function planners(ctx: QueryCtx, eventId: Id<'events'>) {
  const [plans, rounds] = await Promise.all([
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
  return [...planned];
}

const changeKey = v.union(v.literal('event.cancelled'), v.literal('event.moved'), v.literal('event.newPlace'));

/**
 * Scheduled by `flush`, then by itself: one page of all lists; whoever saved the event and is not in `told` hears it
 * ("Places und Events"). `told` carries the planners and everyone told so far, so nobody hears it twice.
 */
export const tellSaved = internalMutation({
  args: { eventId: v.id('events'), key: changeKey, args: v.record(v.string(), v.union(v.string(), v.number())), cursor: v.union(v.string(), v.null()), told: v.array(v.id('users')) },
  returns: v.null(),
  handler: async (ctx, { eventId, key, args, cursor, told }) => {
    const page = await ctx.db.query('lists').paginate({ numItems: LIST_PAGE, cursor });
    const skip = new Set<string>(told);
    const saved = [...new Set(page.page.filter((list) => !skip.has(list.ownerId) && list.items.some((i) => i.kind === 'event' && i.id === eventId)).map((list) => list.ownerId))];
    await pushTo(ctx, saved, key, args, `/e/${eventId}`, { kind: 'places' });
    if (!page.isDone) await ctx.scheduler.runAfter(0, internal.changes.tellSaved, { eventId, key, args, cursor: page.continueCursor, told: [...told, ...saved] });
    return null;
  },
});

/** Scheduled by `eventChanged`: tell people once about the event as it is now, compared with what they last knew. */
export const flush = internalMutation({
  args: { eventId: v.id('events') },
  returns: v.null(),
  handler: async (ctx, { eventId }) => {
    const e = await ctx.db.get(eventId);
    const known = e?.changeKnown;
    if (!e || !known || !isSettled(e)) return null; // in review: `eventChanged` schedules again when it is back
    const now = Date.now();
    // Over by both the old and the new start (e.g. it sat in review for days): nobody needs to hear.
    const over = Math.max(known.startsAt, e.startsAt) < now - DEBOUNCE_MS;
    const change = over ? null : changeOf(known, stateOf(e));
    const moved = change && change.kind !== 'event.cancelled';
    await ctx.db.patch(e._id, { changeKnown: undefined, ...(moved && { changed: { at: now, time: change.time, place: change.place } }) });
    if (!change) return null;
    if (e.status === 'hidden') await eventReminders(ctx, e, e);

    const found = e.placeId ? await ctx.db.get(e.placeId) : null;
    const place = found?.status === 'published' ? found.name : undefined;
    const tz = (await ctx.db.get(e.cityId))?.timezone ?? CITY_TZ;
    // The text is written per recipient (lib/notify.ts): a moved event names its place only when that changed too.
    const args = { title: e.title, place: change.kind === 'event.moved' && !change.place ? undefined : place, reason: e.cancelReason, at: e.startsAt, now, tz };
    const planned = [...new Set([...(await planners(ctx, e._id)), ...(await takingPart(ctx, e._id))])];
    // An account no push reaches (the web) gets the same as one mail.
    await pushTo(ctx, planned, change.kind, args, `/e/${e._id}`);
    const clean = Object.fromEntries(Object.entries(args).filter((a): a is [string, string | number] => a[1] !== undefined));
    await ctx.scheduler.runAfter(0, internal.changes.tellSaved, { eventId: e._id, key: change.kind, args: clean, cursor: null, told: planned });
    return null;
  },
});
