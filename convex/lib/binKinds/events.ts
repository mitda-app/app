// Bin kinds 'event', 'series', 'deal' (convex/lib/bin.ts, docs/tech/BIN.md). A Place's team bins its own; admins all.
// Purging runs in convex/purge.ts `item`, one thing per mutation, so a series with years of dates fits: a purge that
// returns false had more to delete and runs again.
import { ConvexError } from 'convex/values';

import { internal } from '../../_generated/api';
import type { Doc } from '../../_generated/dataModel';
import type { MutationCtx } from '../../_generated/server';
import { eventChanged } from '../../changes';
import type { BinKind } from '../bin.ts';
import { given } from '../redeem.ts';
import { byId, drop, dropLinks, dropReminders, forgetFinds, gone, ROWS } from './cascade.ts';

/** The real purge waits for its own mutation (convex/purge.ts `item`): the bin's job never carries a Place's whole past. */
export const later = (kind: 'place' | 'event' | 'series' | 'deal') => async (ctx: MutationCtx, doc: { _id: string }) => {
  await ctx.scheduler.runAfter(0, internal.purge.item, { kind, id: doc._id });
};

/** A draft with a later moment whose run found it in the bin: woken again (`manage.publishDue` goes at once when it is past). */
async function publishAgain(ctx: MutationCtx, table: 'events' | 'deals', x: Doc<'events'> | Doc<'deals'>) {
  if (x.status === 'draft' && x.publishAt !== undefined) await ctx.scheduler.runAt(Math.max(x.publishAt, Date.now()), internal.manage.publishDue, { table, id: x._id });
}

/** An event gone for good, with everything that hangs off it (BIN.md). Arrays and unindexed fields: the sweep. */
export async function purgeEvent(ctx: MutationCtx, e: Doc<'events'>) {
  const id = e._id;
  await forgetFinds(ctx, 'eventId', id);
  await dropLinks(ctx, await ctx.db.query('links').withIndex('by_event', (q) => q.eq('eventId', id)).take(ROWS));
  for (const r of await ctx.db.query('rounds').withIndex('by_event', (q) => q.eq('eventId', id)).take(ROWS)) {
    await drop(ctx, await ctx.db.query('roundMembers').withIndex('by_round_status', (q) => q.eq('roundId', r._id)).take(ROWS));
    await drop(ctx, await ctx.db.query('roundSays').withIndex('by_round', (q) => q.eq('roundId', r._id)).take(ROWS));
    await drop(ctx, await ctx.db.query('roundLive').withIndex('by_round', (q) => q.eq('roundId', r._id)).take(ROWS));
    await ctx.db.delete(r._id);
  }
  for (const g of await ctx.db.query('giveaways').withIndex('by_event', (q) => q.eq('eventId', id)).take(ROWS)) {
    await drop(ctx, await ctx.db.query('giveawayEntries').withIndex('by_giveaway_state', (q) => q.eq('giveawayId', g._id)).take(ROWS));
    await drop(ctx, await ctx.db.query('giveawayMembers').withIndex('by_giveaway_user', (q) => q.eq('giveawayId', g._id)).take(ROWS));
    await drop(ctx, await ctx.db.query('giveawayDraws').withIndex('by_giveaway', (q) => q.eq('giveawayId', g._id)).take(ROWS));
    await ctx.db.delete(g._id);
  }
  // A cinema showing someone put in a plan: the showing stays, its event goes.
  if (e.placeId) {
    for (const s of await ctx.db.query('showings').withIndex('by_place_start', (q) => q.eq('placeId', e.placeId!).eq('startsAt', e.startsAt)).take(50)) {
      if (s.eventId === id) await ctx.db.patch(s._id, { eventId: undefined });
    }
  }
  await dropReminders(ctx, `/e/${id}`);
  await drop(ctx, await ctx.db.query('postTexts').withIndex('by_event', (q) => q.eq('eventId', id)).take(ROWS));
  await byId(ctx, id);
  // The pictures are its own, unless another date of its group shows the same file.
  const others = e.dates ? (await ctx.db.query('events').withIndex('by_dates', (q) => q.eq('dates', e.dates)).take(200)).filter((x) => x._id !== id) : [];
  const shared = new Set(others.flatMap((x) => [x.imageId, x.imageCopyId]));
  for (const file of [e.imageId, e.imageCopyId]) if (file && !shared.has(file)) await ctx.storage.delete(file);
  // A date of a series that stays is left out of it from now on: the daily job would make it again (series.ts `materialize`).
  const s = e.seriesId && e.occurrence && e.startsAt > Date.now() ? await ctx.db.get(e.seriesId) : null;
  if (s && !s.binnedAt && !s.skipDates.includes(e.occurrence!)) await ctx.db.patch(s._id, { skipDates: [...s.skipDates, e.occurrence!] });
  await gone(ctx, 'event', id, { name: e.title, cityId: e.cityId });
  await ctx.db.delete(id);
}

/** Its dates go one batch per run: a weekly series of years has hundreds. */
const DATES = 10;

export async function purgeSeries(ctx: MutationCtx, s: Doc<'eventSeries'>) {
  const dates = await ctx.db.query('events').withIndex('by_series_occurrence', (q) => q.eq('seriesId', s._id)).take(DATES);
  for (const e of dates) await purgeEvent(ctx, e);
  if (dates.length === DATES) return false;
  await byId(ctx, s._id);
  await gone(ctx, 'series', s._id, { name: s.title, cityId: s.cityId });
  await ctx.db.delete(s._id);
  return true;
}

export async function purgeDeal(ctx: MutationCtx, d: Doc<'deals'>) {
  // Groups that were there stay in the venue's numbers and its month (a venue must not lose, or erase, what was counted):
  // they keep the deal's name and lose the guest. Trials and unused claims go.
  const rows = await ctx.db
    .query('redemptions')
    .withIndex('by_deal_day', (q) => q.eq('dealId', d._id))
    .filter((q) => q.eq(q.field('dealTitle'), undefined))
    .take(ROWS);
  for (const r of rows) {
    if (given(r)) await ctx.db.patch(r._id, { dealTitle: (r.alcoholFree && d.titleAlcoholFree) || d.title, userId: undefined, deviceKey: undefined });
    else await ctx.db.delete(r._id);
  }
  if (rows.length === ROWS) return false;
  await byId(ctx, d._id);
  await gone(ctx, 'deal', d._id, { name: d.title });
  await ctx.db.delete(d._id);
  return true;
}

/** Rounds given on a brand's deal are the brand's report and count against the campaign's total: it is paused, never deleted. */
export async function checkDeal(ctx: MutationCtx, d: Doc<'deals'>) {
  if (d.campaignId && (await ctx.db.query('redemptions').withIndex('by_deal_day', (q) => q.eq('dealId', d._id)).take(2000)).some(given)) throw new ConvexError('rounds given');
}

const event: BinKind<'events'> = {
  table: 'events',
  team: true,
  title: (e) => e.title,
  organizerId: (_ctx, e) => e.organizerId,
  // Off every guest surface, and out of every inbox lane (review, look, awareness claim) until it is back.
  out: () => ({ status: 'hidden', review: undefined, unseen: undefined, awarenessPending: undefined }),
  // Whoever planned or saved it gets the notice of a cancellation, ten minutes on: "Rückgängig" until then and nobody hears.
  // `changeKnown`: live once, back in review now, and the people it was moved for still wait to hear.
  binned: async (ctx, e) => {
    if ((e.status === 'published' || e.changeKnown) && e.startsAt > Date.now()) await eventChanged(ctx, e);
  },
  restored: (ctx, e) => publishAgain(ctx, 'events', e),
  purge: later('event'),
};

const series: BinKind<'eventSeries'> = {
  table: 'eventSeries',
  team: true,
  title: (s) => s.title,
  organizerId: (_ctx, s) => s.organizerId,
  out: () => ({ status: 'ended', review: undefined, unseen: undefined }),
  // Its dates still to come go with it; the past ones stay where they are until the purge.
  children: async (ctx, s) =>
    (await ctx.db.query('events').withIndex('by_series_occurrence', (q) => q.eq('seriesId', s._id)).take(1000))
      .filter((e) => !e.binnedAt && e.startsAt > Date.now())
      .map((doc) => ({ kind: 'event' as const, doc })),
  purge: later('series'),
};

const deal: BinKind<'deals'> = {
  table: 'deals',
  team: true,
  title: (d) => d.title,
  organizerId: async (ctx, d) => (await ctx.db.get(d.placeId))?.organizerId,
  out: () => ({ status: 'paused', review: undefined, unseen: undefined }),
  check: checkDeal,
  restored: async (ctx, d) => {
    await publishAgain(ctx, 'deals', d);
    if (d.status === 'paused' && d.resumeAt !== undefined) await ctx.scheduler.runAt(Math.max(d.resumeAt, Date.now()), internal.manage.resumeDeal, { dealId: d._id });
  },
  purge: later('deal'),
};

export const EVENT_KINDS = { event, series, deal };
