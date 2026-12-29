// Two entries that are one (docs/tech/FINDS.md "Merging"): everything people did with the loser moves to the winner,
// the winner takes what only the loser knew, and the loser is hidden. Nothing is deleted, so a wrong merge can be
// looked at and undone by hand; only the link page and the own picture are the winner's from then on.
import { ConvexError } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';
import { eventChanged } from './changes';
import { translateLater } from './descriptions';
import { moveGiveaways } from './giveaways';
import { markLongRun } from './lib/longRun';
import { claimable } from './lib/access';
import { handPlace } from './lib/handPlace';
import { MAX_VOTE_ROWS } from './lib/plan';
import { DAY } from './lib/time';
import { mirrorImages } from './mirror';

// shortcut: saved lists and plans have no index by entry, so only the newest ones are searched (as convex/changes.ts
// does). Older ones keep pointing at the hidden loser, which still resolves. visits, roundMates, crewOut, redemptions
// and walks are history or recomputed, and stay as they are.
const LIST_SCAN = 2000;
const PLAN_SCAN = 1000;
const ROWS = 1000;

/** Unset fields of `winner` that `loser` has. */
function gaps<T extends object, K extends keyof T>(winner: T, loser: T, keys: K[]) {
  return Object.fromEntries(keys.filter((k) => winner[k] === undefined && loser[k] !== undefined).map((k) => [k, loser[k]])) as Partial<Pick<T, K>>;
}

/**
 * The age lock out of both. The winner's word stays: half a lock of the loser's that would shut everyone out is left, and
 * so is any for one a person said is for everyone.
 */
function ages(winner: Doc<'places'> | Doc<'events'>, loser: Doc<'places'> | Doc<'events'>) {
  const open = winner.ageMin === undefined && winner.ageMax === undefined;
  if (open && ['venue', 'admin'].includes(winner.origins?.age ?? '')) return {};
  const got = gaps(winner, loser, ['ageMin', 'ageMax']);
  const { ageMin = 0, ageMax = Infinity } = { ...winner, ...got };
  return ageMin <= ageMax ? got : {};
}

const PICTURE = ['imageId', 'imageUrl', 'imageCopyId', 'imageCrop', 'imageCredit'] as const;
/** The loser's own picture for a winner that has none and wants one. It leaves the loser (`without`): a file has one owner. */
const pictureOf = (winner: Doc<'places'> | Doc<'events'>, loser: Doc<'places'> | Doc<'events'>) =>
  winner.imageId || winner.imageUrl || winner.imageHidden || loser.imageHidden || ('picturesOff' in loser && loser.picturesOff) ? {} : gaps(winner, loser, [...PICTURE]);
const without = (taken: object) => Object.fromEntries(Object.keys(taken).map((k) => [k, undefined]));

async function moveInLists(ctx: MutationCtx, kind: 'event' | 'place', from: string, to: string) {
  const lists = await ctx.db.query('lists').order('desc').take(LIST_SCAN);
  for (const list of lists) {
    if (!list.items.some((i) => i.kind === kind && i.id === from)) continue;
    const has = list.items.some((i) => i.kind === kind && i.id === to);
    await ctx.db.patch(list._id, {
      items: list.items.flatMap((i) => (i.kind === kind && i.id === from ? (has ? [] : [{ kind, id: to }]) : [i])),
    });
  }
}

type Stop = Doc<'evenings'>['stops'][number];
/** The stops with the loser as the winner, or null when none is the loser. */
const movedStops = (stops: Stop[] | undefined, kind: 'event' | 'place', from: string, to: string) =>
  stops?.some((s) => s.kind === kind && s.id === from) ? stops.map((s) => (s.kind === kind && s.id === from ? { ...s, id: to } : s)) : null;

/** Evenings still ahead (`by_ends`): their stops point at the winner. Past ones are history and go with cleanup. */
async function moveInEvenings(ctx: MutationCtx, kind: 'event' | 'place', from: string, to: string) {
  const evenings = await ctx.db
    .query('evenings')
    .withIndex('by_ends', (q) => q.gt('endsAt', Date.now()))
    .take(ROWS);
  for (const e of evenings) {
    const stops = movedStops(e.stops, kind, from, to);
    if (stops) await ctx.db.patch(e._id, { stops });
  }
}

/** Plans with the loser as an option get the winner instead; a plan that already has both keeps both. */
async function moveInPlans(ctx: MutationCtx, kind: 'event' | 'place', from: string, to: string) {
  const plans = await ctx.db.query('plans').order('desc').take(PLAN_SCAN);
  for (const plan of plans) {
    // A built evening's later stops are no options: they move on their own.
    const stops = movedStops(plan.stops, kind, from, to);
    if (stops) await ctx.db.patch(plan._id, { stops });
    const ids: string[] = kind === 'event' ? plan.eventIds : (plan.placeIds ?? []);
    if (!ids.includes(from) || ids.includes(to)) continue;
    const swap = <T extends string>(id: T | undefined) => (id === from ? (to as T) : id);
    await ctx.db.patch(
      plan._id,
      kind === 'event'
        ? { eventIds: plan.eventIds.map((id) => swap(id)!), winnerId: swap(plan.winnerId) }
        : { placeIds: plan.placeIds!.map((id) => swap(id)!), winnerPlaceId: swap(plan.winnerPlaceId) },
    );
    const votes = await ctx.db
      .query('votes')
      .withIndex('by_plan_guest', (q) => q.eq('planId', plan._id))
      .take(MAX_VOTE_ROWS);
    for (const vote of votes) {
      if (kind === 'event' && vote.eventId === from) await ctx.db.patch(vote._id, { eventId: to as Id<'events'> });
      if (kind === 'place' && vote.placeId === from) await ctx.db.patch(vote._id, { placeId: to as Id<'places'> });
    }
  }
}

/** Finds that stand for the loser now stand for the winner; a "Doppelt?" about the pair itself is done. */
async function moveFinds(ctx: MutationCtx, kind: 'event' | 'place', from: string, to: string) {
  const mine =
    kind === 'event'
      ? await ctx.db.query('finds').withIndex('by_event', (q) => q.eq('eventId', from as Id<'events'>)).take(ROWS)
      : await ctx.db.query('finds').withIndex('by_place', (q) => q.eq('placeId', from as Id<'places'>)).take(ROWS);
  for (const f of mine) {
    if (!f.sourceId) await ctx.db.delete(f._id); // a hand-made pair: answered
    else await ctx.db.patch(f._id, kind === 'event' ? { eventId: to as Id<'events'> } : { placeId: to as Id<'places'> });
  }
  const open = await ctx.db
    .query('finds')
    .withIndex('by_ask', (q) => q.eq('ask', 'duplicate'))
    .take(ROWS);
  for (const f of open) {
    if (f.otherEventId !== from && f.otherPlaceId !== from) continue;
    if (!f.sourceId) await ctx.db.delete(f._id);
    else await ctx.db.patch(f._id, kind === 'event' ? { otherEventId: to as Id<'events'> } : { otherPlaceId: to as Id<'places'> });
  }
}

export async function mergeEvents(ctx: MutationCtx, loserId: Id<'events'>, winnerId: Id<'events'>) {
  const [loser, winner] = [await ctx.db.get(loserId), await ctx.db.get(winnerId)];
  if (!loser || !winner || loserId === winnerId) throw new ConvexError('not found');
  if (loser.binnedAt || winner.binnedAt) throw new ConvexError('binned'); // restore it first (convex/bin.ts)
  for (const round of await ctx.db.query('rounds').withIndex('by_event', (q) => q.eq('eventId', loserId)).take(ROWS)) {
    await ctx.db.patch(round._id, { eventId: winnerId, startsAt: winner.startsAt, cityId: winner.cityId });
  }
  for (const link of await ctx.db.query('links').withIndex('by_event', (q) => q.eq('eventId', loserId)).take(ROWS)) {
    await ctx.db.patch(link._id, { eventId: winnerId });
  }
  await moveGiveaways(ctx, loser, winner);
  await moveInLists(ctx, 'event', loserId, winnerId);
  await moveInPlans(ctx, 'event', loserId, winnerId);
  await moveInEvenings(ctx, 'event', loserId, winnerId);
  await moveFinds(ctx, 'event', loserId, winnerId);
  const picture = pictureOf(winner, loser);
  await ctx.db.patch(winnerId, {
    ...picture,
    ...ages(winner, loser),
    // A description comes with its translation (descriptionAlt), so nothing needs translating again.
    ...gaps(winner, loser, ['placeId', 'endsAt', 'priceMin', 'priceMax', 'ticketUrl', 'tickets', 'program', 'sourceUrl', 'description']),
    // Not when the winner's title says it already ("Good Feeling: Die 2010er Party").
    ...(!winner.title.toLowerCase().includes(loser.subtitle?.toLowerCase() ?? '') && gaps(winner, loser, ['subtitle'])),
    ...(winner.description === undefined && loser.description !== undefined && { descriptionAlt: loser.descriptionAlt }),
    ...(winner.categories.length === 0 && { categories: loser.categories }),
    // The public one stays public: a draft that wins over a live duplicate goes live with it.
    ...(loser.status === 'published' && winner.status === 'draft' && { status: 'published' as const, review: undefined }),
  });
  await markLongRun(ctx, winnerId); // it may have taken the loser's end
  await ctx.db.patch(loserId, { ...without(picture), status: 'hidden', review: undefined, reviewNote: `Doppelt: ${winner.title}` });
  await mirrorImages(ctx, picture.imageUrl ? [{ table: 'events', id: winnerId }] : []); // not copied yet
  if (winner.description === undefined && loser.description !== undefined && !loser.descriptionAlt) await translateLater(ctx, 'events', winnerId);
  await eventChanged(ctx, winner);
}

export async function mergePlaces(ctx: MutationCtx, loserId: Id<'places'>, winnerId: Id<'places'>) {
  const [loser, winner] = [await ctx.db.get(loserId), await ctx.db.get(winnerId)];
  if (!loser || !winner || loserId === winnerId) throw new ConvexError('not found');
  if (loser.binnedAt || winner.binnedAt) throw new ConvexError('binned'); // restore it first (convex/bin.ts)
  const [loserFree, winnerFree] = [await claimable(ctx, loser), await claimable(ctx, winner)];
  // Two venues each run "their" place: that is a question for the venues, not for a merge.
  if (!loserFree && !winnerFree && loser.organizerId !== winner.organizerId) throw new ConvexError('two venues');
  // The venue that runs the loser keeps running it, with what we posted at the winner.
  if (winnerFree && !loserFree) await handPlace(ctx, winner, loser.organizerId!);

  for (const e of await ctx.db.query('events').withIndex('by_place_start', (q) => q.eq('placeId', loserId)).take(ROWS)) {
    await ctx.db.patch(e._id, { placeId: winnerId });
  }
  for (const s of await ctx.db.query('eventSeries').withIndex('by_place', (q) => q.eq('placeId', loserId)).take(ROWS)) {
    await ctx.db.patch(s._id, { placeId: winnerId });
  }
  for (const d of await ctx.db.query('deals').withIndex('by_place_status', (q) => q.eq('placeId', loserId)).take(ROWS)) {
    await ctx.db.patch(d._id, { placeId: winnerId });
  }
  for (const follow of await ctx.db.query('follows').withIndex('by_place', (q) => q.eq('placeId', loserId)).take(ROWS)) {
    const has = await ctx.db
      .query('follows')
      .withIndex('by_user', (q) => q.eq('userId', follow.userId).eq('placeId', winnerId))
      .first();
    if (has) await ctx.db.delete(follow._id);
    else await ctx.db.patch(follow._id, { placeId: winnerId });
  }
  for (const link of await ctx.db.query('links').withIndex('by_place', (q) => q.eq('placeId', loserId)).take(ROWS)) {
    await ctx.db.patch(link._id, { placeId: winnerId });
  }
  // Its calendars fill the winner from now on, and a cinema's programme runs there.
  for (const s of await ctx.db.query('sources').withIndex('by_place', (q) => q.eq('placeId', loserId)).take(ROWS)) {
    await ctx.db.patch(s._id, { placeId: winnerId });
  }
  for (const s of await ctx.db.query('showings').withIndex('by_place_start', (q) => q.eq('placeId', loserId)).take(ROWS)) {
    await ctx.db.patch(s._id, { placeId: winnerId });
  }
  await moveInLists(ctx, 'place', loserId, winnerId);
  await moveInPlans(ctx, 'place', loserId, winnerId);
  await moveInEvenings(ctx, 'place', loserId, winnerId);
  await moveFinds(ctx, 'place', loserId, winnerId);
  // Invitations still ahead (or of last night) at the loser.
  for (const g of await ctx.db.query('gatherings').withIndex('by_starts', (q) => q.gt('startsAt', Date.now() - DAY)).take(ROWS)) {
    if (g.where.kind === 'place' && g.where.placeId === loserId) await ctx.db.patch(g._id, { where: { kind: 'place', placeId: winnerId } });
  }
  // The outreach row (release answer, log) goes along, unless the winner has its own.
  const reach = await ctx.db.query('outreach').withIndex('by_place', (q) => q.eq('placeId', loserId)).first();
  if (reach && !(await ctx.db.query('outreach').withIndex('by_place', (q) => q.eq('placeId', winnerId)).first())) {
    await ctx.db.patch(reach._id, { placeId: winnerId });
  }
  // The link page (@handle) moves whole: the handle is unique, and the logo file has one owner.
  const page = gaps(winner, loser, ['handle', 'pageColor', 'pageLinks', 'pageLine', 'pageLead', 'pageLogoId']);
  const picture = pictureOf(winner, loser);
  await ctx.db.patch(winnerId, {
    ...page,
    ...picture,
    ...ages(winner, loser),
    ...gaps(winner, loser, ['hours', 'awareness', 'radiusM', 'entrances', 'description', 'website', 'phone', 'bookingUrl', 'dealBlock']),
    ...(winner.description === undefined && loser.description !== undefined && { descriptionAlt: loser.descriptionAlt }),
    ...(winner.categories.length === 0 && { categories: loser.categories }),
    tags: [...new Set([...winner.tags, ...loser.tags])].slice(0, 20),
    ...(loser.status === 'published' && { status: 'published' as const }),
  });
  await ctx.db.patch(loserId, {
    status: 'hidden',
    unseen: undefined,
    reviewNote: `Doppelt: ${winner.name}`,
    ...without({ ...page, ...picture }),
  });
  await mirrorImages(ctx, picture.imageUrl ? [{ table: 'places', id: winnerId }] : []);
  if (winner.description === undefined && loser.description !== undefined && !loser.descriptionAlt) await translateLater(ctx, 'places', winnerId);
}
