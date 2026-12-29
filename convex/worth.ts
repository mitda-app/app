// "Lohnt sich das?" (docs/tech/AI.md "Worth it"): the model's word on what people sent us themselves and waits for an
// admin: an invitation that asks for Entdecken, a Place's own event, series or deal, a request to list a new Place. It
// only advises: nothing here publishes, declines or holds back, and off, over the cap or failing, everything is as
// without it. Off until an admin turns it on (`OPT_IN` in lib/aiCost.ts): an invitation's words go to the model.
import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, type MutationCtx, type QueryCtx } from './_generated/server';
import { ask, metered } from './ai';
import { pendingQueue } from './admin';
import { orNone, placeName, verdictOut, withRules } from './judge';
import type { cached } from './lib/cache';
import { note } from './lib/note';
import { sha } from './lib/reader';
import { isPaused } from './lib/sourceProblem';
import { CITY_TZ, localDate } from './lib/time';
import { dealItem, eventItem, invitationItem, obviousWorth, readWorth, requestItem, seriesItem, WORTH_PROMPT, WORTH_SCHEMA, worthInput, type WorthItem, type WorthKind } from './lib/worth';
import { gate as gateV } from './schema';

const TABLES = { gathering: 'gatherings', event: 'events', series: 'eventSeries', deal: 'deals', request: 'requests' } as const;
type Thing = { [K in WorthKind]: { kind: K; doc: Doc<(typeof TABLES)[K]> } }[WorthKind];
type Get = ReturnType<typeof cached>;

/** The thing as the model sees it while it waits for us; null when it does not wait (any more) or is not ours to judge. */
async function itemOf(ctx: QueryCtx, { kind, doc }: Thing, now: number): Promise<WorthItem | null> {
  switch (kind) {
    case 'gathering':
      return doc.publish === 'asked' && doc.status === 'open' && doc.startsAt > now ? invitationItem(doc, doc.where.kind === 'place' ? await placeName(ctx, doc.where.placeId) : undefined) : null;
    case 'event':
      // A found one is the gate's (convex/judge.ts), one we entered ourselves nobody's.
      return doc.review === 'pending' && doc.source === 'organizer' && doc.startsAt > now ? eventItem(doc, await placeName(ctx, doc.placeId)) : null;
    case 'series':
      return doc.review === 'pending' && doc.status === 'active' ? seriesItem(doc, await placeName(ctx, doc.placeId)) : null;
    case 'deal':
      return doc.review === 'pending' ? dealItem(doc, await placeName(ctx, doc.placeId)) : null;
    case 'request':
      // A claim is about who someone is, not about the Place: no model can tell that.
      return doc.status === 'pending' && doc.kind === 'join' ? requestItem(doc) : null;
  }
}

async function thingOf(ctx: QueryCtx, kind: WorthKind, targetId: string): Promise<Thing | null> {
  const id = ctx.db.normalizeId(TABLES[kind], targetId);
  const doc = id && (await ctx.db.get(id));
  return doc && ({ kind, doc } as Thing);
}
const rowsOf = (ctx: QueryCtx, targetId: string) =>
  ctx.db
    .query('worths')
    .withIndex('by_target', (q) => q.eq('targetId', targetId))
    .take(5);
const versionOf = (item: WorthItem) => sha(JSON.stringify(item));
const placeIdOf = ({ kind, doc }: Thing) => (kind === 'gathering' || kind === 'request' ? undefined : doc.placeId);

/**
 * A person decided (`kept`: taken in as it is). The row goes; what is learned is whether its doubt held, under the
 * entry's title, for an invitation only "Einladung": a guest's words must not outlive it. A clean one turned down says
 * nothing: the no may have been about anything.
 */
export async function settleWorth(ctx: MutationCtx, targetId: string, kept: boolean, by: Id<'users'>) {
  for (const r of await rowsOf(ctx, targetId)) {
    await ctx.db.delete(r._id);
    const was = r.verdict.doubt ?? 'none';
    if (was === 'none' && !kept) continue;
    const x = await thingOf(ctx, r.kind, targetId);
    const title = r.kind === 'gathering' ? 'Einladung' : r.kind === 'request' ? `Anfrage: ${(x?.doc as Doc<'requests'> | undefined)?.venueName ?? ''}` : ((x?.doc as { title?: string } | undefined)?.title ?? '');
    await note(ctx, { task: 'worth', by, title, fields: [{ field: 'doubt', was, now: kept ? 'none' : was }], placeId: x ? placeIdOf(x) : undefined });
  }
}
/** Gone with its thing: an invitation taken back or called off, an account deleted. */
export async function forgetWorth(ctx: MutationCtx, targetId: string) {
  for (const r of await rowsOf(ctx, targetId)) await ctx.db.delete(r._id);
}
/** After a save or a request: judged now instead of at the next hour. Costs a query when it does not wait. */
export const worthSoon = (ctx: MutationCtx, kind: WorthKind, targetId: string) => ctx.scheduler.runAfter(0, internal.worth.run, { kind, targetId });

// --- Judging ---

const MAX = 100;
type Todo = { kind: WorthKind; targetId: string; of: string; item: WorthItem; placeId?: Id<'places'> };

/** Everything that may wait for us; `itemOf` says what does. */
async function waiting(ctx: QueryCtx, now: number): Promise<Thing[]> {
  const [[requests, events, deals, series], asked] = await Promise.all([
    pendingQueue(ctx, MAX),
    ctx.db
      .query('gatherings')
      .withIndex('by_publish', (q) => q.eq('publish', 'asked').gt('startsAt', now))
      .take(MAX),
  ]);
  return [
    ...asked.map((doc) => ({ kind: 'gathering' as const, doc })),
    ...events.map((doc) => ({ kind: 'event' as const, doc })),
    ...series.map((doc) => ({ kind: 'series' as const, doc })),
    ...deals.map((doc) => ({ kind: 'deal' as const, doc })),
    ...requests.map((doc) => ({ kind: 'request' as const, doc })),
  ];
}

/** What waits for us without a word on the words it has now (only the one thing with `kind` and `targetId`). */
export const todo = internalQuery({
  args: { kind: v.optional(v.string()), targetId: v.optional(v.string()), now: v.number() },
  handler: async (ctx, { kind, targetId, now }): Promise<Todo[]> => {
    const things = kind && targetId ? [await thingOf(ctx, kind as WorthKind, targetId)] : await waiting(ctx, now);
    const out: Todo[] = [];
    for (const x of things) {
      if (!x) continue;
      const item = await itemOf(ctx, x, now);
      if (!item) continue;
      const of = await versionOf(item);
      if ((await rowsOf(ctx, x.doc._id)).some((r) => r.of === of)) continue;
      out.push({ kind: x.kind, targetId: x.doc._id, of, item, placeId: placeIdOf(x) });
    }
    return out;
  },
});

export const keep = internalMutation({
  args: { kind: v.string(), targetId: v.string(), of: v.string(), verdict: gateV },
  handler: async (ctx, { kind, targetId, of, verdict }) => {
    // Read again here: it may have been changed or decided while the model was looking.
    const x = await thingOf(ctx, kind as WorthKind, targetId);
    const item = x && (await itemOf(ctx, x, Date.now()));
    if (!x || !item || (await versionOf(item)) !== of) return;
    await forgetWorth(ctx, targetId);
    await ctx.db.insert('worths', { kind: x.kind, targetId, of, verdict });
  },
});

/** Rows whose thing is gone, decided elsewhere or changed: they say nothing any more. */
export const sweep = internalMutation({
  args: {},
  handler: async (ctx) => {
    // shortcut: the table holds only what waits for a person, so it stays small; page it past 500
    for (const r of await ctx.db.query('worths').take(500)) {
      const x = await thingOf(ctx, r.kind, r.targetId);
      const item = x && (await itemOf(ctx, x, Date.now()));
      if (!item || (await versionOf(item)) !== r.of) await ctx.db.delete(r._id);
    }
  },
});

/** After a save (`kind` and `targetId`), and hourly for what the cap or a busy model left (convex/crons.ts). One thing an ask: nobody's words go along with another's. */
export const run = internalAction({
  args: { kind: v.optional(v.string()), targetId: v.optional(v.string()) },
  handler: async (ctx, { kind, targetId }): Promise<number> => {
    if (!targetId) await ctx.runMutation(internal.worth.sweep, {});
    let done = 0;
    try {
      await metered(ctx).may('worth'); // switched off is off, for code's part too
      const now = Date.now();
      for (const x of await ctx.runQuery(internal.worth.todo, { kind, targetId, now })) {
        try {
          const said = obviousWorth(x.item) ?? readWorth(await ask(ctx, 'worth', WORTH_PROMPT, worthInput(x.item, localDate(now, CITY_TZ)), WORTH_SCHEMA, { placeId: x.placeId, ok: (a) => !!readWorth(a) }).catch(orNone));
          if (!said) continue; // paid for and still no answer: it goes without one
          const [ruled] = await withRules(ctx, 'worth', [said]);
          await ctx.runMutation(internal.worth.keep, { kind: x.kind, targetId: x.targetId, of: x.of, verdict: { ...ruled!, at: Date.now() } });
          done++;
        } catch (e) {
          if (isPaused(e)) throw e;
          console.warn(`worth: ${x.kind} not judged this hour`, e); // never its words
        }
      }
    } catch (e) {
      if (!isPaused(e)) throw e;
    }
    return done;
  },
});

// --- What the inbox shows (convex/inbox.ts) ---

/** The word on a waiting thing, if it is about what stands there now; null without one. */
export async function worthOf(ctx: QueryCtx, get: Get, x: Thing) {
  const item = await itemOf(ctx, x, Date.now());
  if (!item) return null;
  const of = await versionOf(item);
  const r = (await rowsOf(ctx, x.doc._id)).find((w) => w.of === of);
  const verdict = r && (await verdictOut(get, r.verdict));
  return verdict ? { ...verdict, doubt: r.verdict.doubt ?? null } : null;
}

/** For the host's own data export (convex/myData.ts), while it is kept. */
export async function worthFor(ctx: QueryCtx, gatheringId: Id<'gatherings'>) {
  const w = (await rowsOf(ctx, gatheringId))[0]?.verdict;
  return w && { Zweifel: w.doubt ?? 'keiner', Grund: w.why };
}
