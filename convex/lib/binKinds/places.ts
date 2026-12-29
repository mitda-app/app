// Bin kind 'place' (convex/lib/bin.ts, docs/tech/BIN.md). Admins only. Everything at the Place goes into the bin with it
// and comes back with it; the purge takes it all, one batch per run (convex/purge.ts `item`), and leaves a tombstone
// (`purged`) so no place source brings it back as new.
import type { Doc } from '../../_generated/dataModel';
import type { MutationCtx } from '../../_generated/server';
import { countRound } from '../../campaigns';
import type { BinKind } from '../bin.ts';
import { byId, drop, dropLinks, dropReminders, forgetFinds, gone, ROWS } from './cascade.ts';
import { checkDeal, later, purgeDeal, purgeEvent, purgeSeries } from './events.ts';

const EVENTS = 10; // per run, with all that hangs off each

/** A Place gone for good. False: more to delete, run again. Its own row goes last, so a run cut short starts over. */
export async function purgePlace(ctx: MutationCtx, p: Doc<'places'>) {
  const id = p._id;
  const events = await ctx.db.query('events').withIndex('by_place_start', (q) => q.eq('placeId', id)).take(EVENTS);
  for (const e of events) await purgeEvent(ctx, e);
  if (events.length === EVENTS) return false;
  for (const s of await ctx.db.query('eventSeries').withIndex('by_place', (q) => q.eq('placeId', id)).take(5)) if (!(await purgeSeries(ctx, s))) return false;
  for (const d of await ctx.db.query('deals').withIndex('by_place_status', (q) => q.eq('placeId', id)).take(5)) if (!(await purgeDeal(ctx, d))) return false;
  if ((await ctx.db.query('eventSeries').withIndex('by_place', (q) => q.eq('placeId', id)).first()) || (await ctx.db.query('deals').withIndex('by_place_status', (q) => q.eq('placeId', id)).first())) return false;
  // Its own deals are gone; one that a merge moved to another Place lives on, and its counter follows (campaigns.ts).
  const rounds = await ctx.db.query('redemptions').withIndex('by_place', (q) => q.eq('placeId', id)).take(ROWS);
  for (const r of rounds) await countRound(ctx, r, null);
  const full = [
    await drop(ctx, rounds),
    await drop(ctx, await ctx.db.query('showings').withIndex('by_place_start', (q) => q.eq('placeId', id)).take(ROWS)),
    await drop(ctx, await ctx.db.query('follows').withIndex('by_place', (q) => q.eq('placeId', id)).take(ROWS)),
    await drop(ctx, await ctx.db.query('signScans').withIndex('by_place_day', (q) => q.eq('placeId', id)).take(ROWS)),
    await drop(ctx, await ctx.db.query('pageHits').withIndex('by_place_day', (q) => q.eq('placeId', id)).take(ROWS)),
    await drop(ctx, await ctx.db.query('aiCorrections').withIndex('by_place', (q) => q.eq('placeId', id)).take(ROWS)),
  ].some((done) => !done);
  if (full) return false;
  // Its claim page (/claim/<code>) goes with the outreach row: the code is no more.
  await drop(ctx, await ctx.db.query('outreach').withIndex('by_place', (q) => q.eq('placeId', id)).take(10));
  await dropLinks(ctx, await ctx.db.query('links').withIndex('by_place', (q) => q.eq('placeId', id)).take(ROWS));
  for (const table of ['placeVectors', 'walks', 'placeDrafts', 'postTexts', 'dealTips', 'aiRules'] as const) {
    await drop(ctx, await ctx.db.query(table).withIndex('by_place', (q) => q.eq('placeId', id)).take(ROWS));
  }
  await drop(ctx, await ctx.db.query('followNews').withIndex('by_source', (q) => q.eq('source', id)).take(10));
  // A venue's own calendar has nowhere left to put its events: it stops, and an admin may point it elsewhere.
  for (const s of await ctx.db.query('sources').withIndex('by_place', (q) => q.eq('placeId', id)).take(50)) await ctx.db.patch(s._id, { placeId: undefined, active: false });
  // A place source's photo the Place took (finds.ts `fillPlace`) stays the find's: the finds are kept as memory.
  const finds = await ctx.db.query('finds').withIndex('by_place', (q) => q.eq('placeId', id)).take(ROWS);
  const kept = new Set(finds.flatMap((f) => [f.spot?.image?.storageId, ...(f.spot?.photos ?? []).map((x) => x.storageId)]));
  await forgetFinds(ctx, 'placeId', id);
  await dropReminders(ctx, `/p/${id}`);
  await byId(ctx, id);
  for (const file of [p.imageId, p.imageCopyId, p.pageLogoId]) if (file && !kept.has(file)) await ctx.storage.delete(file);
  await gone(ctx, 'place', id, { name: p.name, cityId: p.cityId, lat: p.lat, lng: p.lng });
  await ctx.db.delete(id);
  return true;
}

const place: BinKind<'places'> = {
  table: 'places',
  team: false,
  title: (p) => p.name,
  organizerId: (_ctx, p) => p.organizerId,
  // Off every guest surface, and out of every inbox lane (look, page, name change, awareness claim) until it is back.
  out: () => ({ status: 'hidden', unseen: undefined, pageUnseen: undefined, pendingChange: undefined, awarenessPending: undefined }),
  // A brand's deal with rounds given can't go (events.ts `checkDeal`), so neither can its Place.
  check: async (ctx, p) => {
    for (const d of await ctx.db.query('deals').withIndex('by_place_status', (q) => q.eq('placeId', p._id)).take(100)) await checkDeal(ctx, d);
  },
  // Everything at it: its events (past ones too), series and deals, so nothing of it shows anywhere while it is in the bin.
  // shortcut: up to 1000 events; a Place with more keeps its oldest unbinned (the purge still takes them all).
  children: async (ctx, p) => {
    const [events, series, deals] = await Promise.all([
      ctx.db.query('events').withIndex('by_place_start', (q) => q.eq('placeId', p._id)).order('desc').take(1000),
      ctx.db.query('eventSeries').withIndex('by_place', (q) => q.eq('placeId', p._id)).take(100),
      ctx.db.query('deals').withIndex('by_place_status', (q) => q.eq('placeId', p._id)).take(100),
    ]);
    return [
      ...events.filter((e) => !e.binnedAt).map((doc) => ({ kind: 'event' as const, doc })),
      ...series.filter((s) => !s.binnedAt).map((doc) => ({ kind: 'series' as const, doc })),
      ...deals.filter((d) => !d.binnedAt).map((doc) => ({ kind: 'deal' as const, doc })),
    ];
  },
  purge: later('place'),
};

export const PLACE_KINDS = { place };
