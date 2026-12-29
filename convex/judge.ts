// What the model judges before a person looks (docs/tech/AI.md "Judgements"): the gate for found events, the "Doppelt?"
// judge, the category it is not sure of, and which found places nobody needs to be asked about. It only ever advises or
// holds back: nothing here publishes what waits, discards or merges; a place left out stays listed at its source. The prompts and what of an answer counts are lib/judge.ts.
import type { FunctionReturnType } from 'convex/server';
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, mutation, query, type ActionCtx, type QueryCtx } from './_generated/server';
import { eventOut } from './admin';
import { ask, metered, rulesOfSource } from './ai';
import { patient, plain, type Job } from './batch';
import { OWN_SOURCES } from './finds';
import { audit, requireAdmin } from './lib/access';
import { settle, soon } from './lib/batch';
import { cached } from './lib/cache';
import { EVENT_CATEGORIES } from './lib/categories';
import type { Fact } from './lib/extract';
import { marked } from './lib/facts';
import { noteEdit } from './lib/findStats';
import { decidedOf, GATE_PROMPT, GATE_SCHEMA, gateInput, gateItems, obvious, PLACES_PROMPT, PLACES_SCHEMA, placesInput, readGate, readPlaces, readTwins, ruleNamed, TWINS_PROMPT, TWINS_SCHEMA, twinsInput, type Decided, type FoundPlace, type Gate, type GateItem, type Pair, type Side } from './lib/judge';
import { skipOf } from './lib/memory';
import { note } from './lib/note';
import { isLater } from './lib/reader';
import { errorParts, isPaused } from './lib/sourceProblem';
import { CITY_TZ, localDate, MIN } from './lib/time';
import { metersBetween } from '../src/utils/near';
import { fit as fitV, gate as gateV, guess as guessV, twin as twinV } from './schema';

const chunks = <T>(rows: T[], size: number) => Array.from({ length: Math.ceil(rows.length / size) }, (_, n) => rows.slice(n * size, (n + 1) * size));

type Get = ReturnType<typeof cached>;
type Scope = { sourceId?: Id<'sources'>; placeId?: Id<'places'> };
type Judged = { key: string; gate: NonNullable<Doc<'finds'>['gate']>; category?: { first: string; second: string; why: string } };

// Paid for and still no answer: asked again it would be no better, so the thing goes without a judgement.
const USELESS = ['ai refusal', 'ai max_tokens', 'ai unreadable'];
export const orNone = (e: unknown) => {
  if (USELESS.includes(errorParts(e).code)) return null;
  throw e;
};

/** The rules the answers named, as ids. */
export const rulesNamed = internalQuery({
  args: { task: v.string(), named: v.array(v.string()) },
  handler: async (ctx, { task, named }) => {
    // Only the tasks whose rules it was told: a Place's own lines ('profile') are many and would push newer rules out.
    const tasks = [...new Set([task, 'categories', ...(task === 'gate' ? ['listing'] : [])])];
    const rows = await Promise.all(tasks.map((t) => ctx.db.query('aiRules').withIndex('by_task', (q) => q.eq('task', t)).take(2000)));
    const rules = rows.flat().filter((r) => r.on && !r.deleted && (r.task !== 'listing' || !!skipOf(r.text)));
    return named.map((n) => ruleNamed(n, rules)?._id ?? null);
  },
});
export async function withRules<T extends { rule?: string }>(ctx: ActionCtx, task: string, rows: (T | undefined)[]) {
  const named = rows.map((r) => r?.rule ?? '');
  const ids: (Id<'aiRules'> | null)[] = named.some(Boolean) ? await ctx.runQuery(internal.judge.rulesNamed, { task, named }) : [];
  return rows.map((r, i) => r && { ...r, rule: ids[i] ?? undefined });
}

// --- The gate ---

const BATCH = 40; // events in one ask: a read's new ones are one ask, a source's first read a few

/** Every item judged: by code where it is plain, the rest by the model. Throws what the ask throws (off, cap, busy). `at`: when they were read. */
async function gate(ctx: ActionCtx, items: GateItem[], scope: Scope, job: Job, at: number): Promise<Judged[]> {
  await job.meter.may('gate'); // switched off is off, for code's part too
  const byCode = new Map(items.map((i) => [i, obvious(i)]));
  const rest = items.filter((i) => !byCode.get(i));
  const batches = chunks(rest, BATCH);
  const answers = await settle(
    batches.map(async (batch) => {
      const read = (a: unknown) => readGate(a, batch.length);
      const said = await ask(ctx, 'gate', GATE_PROMPT, gateInput(batch, localDate(at, CITY_TZ)), GATE_SCHEMA, { ...scope, job, ok: (a) => read(a).every(Boolean) }).catch(orNone);
      const got = await withRules(ctx, 'gate', read(said));
      return batch.map((item, i) => ({ item, got: got[i] }));
    }),
  );
  const code = [...byCode].flatMap(([item, got]) => (got ? [{ item, got: { ...got, rule: undefined } }] : []));
  return [...code, ...answers.flat()].flatMap(({ item, got }) => {
    const { category, ...verdict } = got ?? ({} as Omit<Gate, 'rule'> & { rule?: Id<'aiRules'> });
    return item.keys.map((key) => ({ key, gate: { ...verdict, at }, ...(category && { category }) }));
  });
}

/** Which of these the source has not brought before. */
export const fresh = internalQuery({
  args: { sourceId: v.id('sources'), keys: v.array(v.string()) },
  handler: async (ctx, { sourceId, keys }) => {
    const known = await Promise.all(
      keys.map((key) =>
        ctx.db
          .query('finds')
          .withIndex('by_source_key', (q) => q.eq('sourceId', sourceId).eq('key', key))
          .first(),
      ),
    );
    return { keys: keys.filter((_, i) => !known[i]), place: (await placeName(ctx, (await ctx.db.get(sourceId))?.placeId)) ?? null };
  },
});
export const placeName = async (ctx: QueryCtx, id: Id<'places'> | undefined) => (id ? (await ctx.db.get(id))?.name : undefined);

/**
 * What one read found and we do not know yet, judged before it is taken in (finder.ts `read`), in one ask. `text`: the
 * page. [] when the model is off, over its cap or not answering: then everything goes on as without a gate, and what
 * waits is judged by the next `run`. Something on tonight or tomorrow does not wait for a batch.
 */
export async function gateFacts(ctx: ActionCtx, s: Pick<Doc<'sources'>, '_id' | 'placeId' | 'categories' | 'name'>, facts: Fact[], text: string, job: Job, at: number): Promise<Judged[]> {
  try {
    const { keys, place } = await ctx.runQuery(internal.judge.fresh, { sourceId: s._id, keys: facts.map((f) => f.key) });
    const news = facts.filter((f) => keys.includes(f.key));
    const mine = news.some((f) => soon(f.startsAt)) ? { ...job, meter: metered(ctx) } : job;
    return news.length ? await gate(ctx, gateItems(news, text, { place: place ?? undefined, categories: s.categories }), { sourceId: s._id, placeId: s.placeId }, mine, at) : [];
  } catch (e) {
    if (isLater(e)) throw e;
    console.warn(`judge: ${s.name} goes without the gate`, e);
    return [];
  }
}

// --- What waits without a judgement ---

const MAX = 200;
const factSide = (f: Fact, from: string, place?: string): Side => ({ title: f.title, from, startsAt: f.startsAt, endsAt: f.endsAt, noTime: f.noTime, place: f.venue ?? place, isFree: f.isFree, priceMin: f.priceMin, priceMax: f.priceMax, ageMin: f.ageMin, categories: f.categories, about: f.description });
async function eventSide(ctx: QueryCtx, id: Id<'events'> | undefined): Promise<Side | null> {
  const e = id ? await ctx.db.get(id) : null;
  if (!e) return null;
  const from = e.source === 'organizer' ? 'the Place itself' : e.source === 'manual' ? 'our editors' : e.source;
  return { title: [e.title, e.subtitle].filter(Boolean).join(' · '), from, startsAt: e.startsAt, endsAt: e.endsAt, place: await placeName(ctx, e.placeId), isFree: e.isFree, priceMin: e.priceMin, priceMax: e.priceMax, ageMin: e.ageMin, categories: e.categories, about: e.description };
}

// `as`: the thing in the words it is judged by. A judgement counts only while they are still the same (`keep`).
type Draft = { eventId: Id<'events'>; sourceId: Id<'sources'>; placeId?: Id<'places'>; startsAt: number; item: GateItem; as: string };
type Twins = { findId: Id<'finds'>; sourceId?: Id<'sources'>; startsAt?: number; pair: Pair; as: string };

/** A found draft nobody judged yet, or not since its source got a new "Weglassen: …", as the gate sees it; else null. */
async function draftOf(ctx: QueryCtx, e: Doc<'events'>): Promise<Draft | null> {
  if (e.review !== 'pending' || OWN_SOURCES.includes(e.source) || e.startsAt < Date.now()) return null;
  const find = await foundBy(ctx, e._id);
  if (!find?.sourceId || !find.fact) return null;
  // shortcut: a rule that is changed or switched on again counts for new events only; rows do not say when they changed
  if (find.gate && !(await rulesOfSource(ctx, find.sourceId)).some((r) => r.on && !r.deleted && !!skipOf(r.text) && r._creationTime > find.gate!.at)) return null;
  const [item] = gateItems([{ ...find.fact, key: find._id, venue: (await placeName(ctx, e.placeId)) ?? find.fact.venue, categories: e.categories, description: e.description }], '');
  return { eventId: e._id, sourceId: find.sourceId, placeId: e.placeId, startsAt: e.startsAt, item, as: JSON.stringify(item) };
}

/** An open "Doppelt?" nobody judged yet, as the judge sees it; else null. */
async function pairOf(ctx: QueryCtx, f: Doc<'finds'>): Promise<Twins | null> {
  if (f.ask !== 'duplicate' || f.twin) return null;
  const source = f.sourceId ? await ctx.db.get(f.sourceId) : null;
  const from = source?.name ?? 'our editors';
  const [spot, near] = [f.placeId ? await ctx.db.get(f.placeId) : null, f.otherPlaceId ? await ctx.db.get(f.otherPlaceId) : null];
  const mine = f.spot ? { name: f.spot.name, address: f.spot.address, categories: f.spot.category ? [f.spot.category] : [], lat: f.spot.lat, lng: f.spot.lng } : spot;
  const placeSide = (p: { name: string; address?: string; categories: string[] }, who: string): Side => ({ title: p.name, from: who, address: p.address, categories: p.categories });
  const a = f.fact ? factSide(f.fact, from, await placeName(ctx, source?.placeId)) : ((await eventSide(ctx, f.eventId)) ?? (mine && placeSide(mine, from)));
  const b = (await eventSide(ctx, f.otherEventId)) ?? (near && placeSide(near, 'mitda'));
  if (!a || !b) return null;
  const pair = { a, b, ...(mine && near && { meters: Math.round(metersBetween(mine, near)) }) };
  return { findId: f._id, sourceId: f.sourceId, startsAt: a.startsAt, pair, as: JSON.stringify(pair) };
}

/** Found drafts and open "Doppelt?" nobody judged yet, each with its source: a read while the model was off, a pair entered by hand. */
export const todo = internalQuery({
  args: {},
  handler: async (ctx): Promise<{ drafts: Draft[]; pairs: Twins[] }> => {
    const waiting = await ctx.db
      .query('events')
      .withIndex('by_review', (q) => q.eq('review', 'pending'))
      .take(MAX);
    const open = await ctx.db
      .query('finds')
      .withIndex('by_ask', (q) => q.eq('ask', 'duplicate'))
      .take(MAX);
    const [drafts, pairs] = await Promise.all([Promise.all(waiting.map((e) => draftOf(ctx, e))), Promise.all(open.map((f) => pairOf(ctx, f)))]);
    return { drafts: drafts.filter((d) => d !== null), pairs: pairs.filter((p) => p !== null) };
  },
});

/** The find of the source that brought an event (the earliest: later ones only watch it). */
async function foundBy(ctx: QueryCtx, eventId: Id<'events'>) {
  const finds = await ctx.db
    .query('finds')
    .withIndex('by_event', (q) => q.eq('eventId', eventId))
    .take(50);
  return finds.find((f) => f.sourceId && f.fact) ?? null;
}

export const keep = internalMutation({
  args: {
    gates: v.optional(v.array(v.object({ eventId: v.id('events'), as: v.string(), key: v.id('finds'), gate: gateV, category: v.optional(guessV) }))),
    twins: v.optional(v.array(v.object({ findId: v.id('finds'), as: v.string(), twin: twinV }))),
  },
  handler: async (ctx, { gates = [], twins = [] }) => {
    // Read again here: it may have been decided, judged or changed, and its source gone, while the answer was out.
    for (const { eventId, as, key, gate, category } of gates) {
      const e = await ctx.db.get(eventId);
      if (e && (await draftOf(ctx, e))?.as === as) await ctx.db.patch(key, { gate, category });
    }
    for (const { findId, as, twin } of twins) {
      const f = await ctx.db.get(findId);
      if (f && (await pairOf(ctx, f))?.as === as) await ctx.db.patch(findId, { twin });
    }
  },
});

const PAIRS = 20;

type Todo = { drafts: Draft[]; pairs: Twins[] };
const isSoon = (r: { startsAt?: number }) => r.startsAt !== undefined && soon(r.startsAt);

/** Judges these, one ask a source. A source whose ask fails waits for the next hour. */
async function judgeAll(ctx: ActionCtx, { drafts, pairs }: Todo, job: Job) {
  const bySource = <T extends { sourceId?: Id<'sources'> }>(rows: T[]) => [...Map.groupBy(rows, (r) => r.sourceId).values()];
  const done = { drafts: 0, pairs: 0 };
  const at = await job.once('at', async () => Date.now());
  let later: unknown; // put in line: the others are too, before the job stops
  const each = async <T>(groups: T[], what: (group: T) => Promise<void>) => {
    for (const g of groups) {
      try {
        await what(g);
      } catch (e) {
        if (isPaused(e)) return;
        if (isLater(e)) later = e;
        else console.warn('judge: not judged this hour', e);
      }
    }
  };
  await each(bySource(drafts), async (rows) => {
    const judged = await gate(ctx, rows.map((r) => r.item), { sourceId: rows[0].sourceId, placeId: rows[0].placeId }, job, at);
    const of = new Map(rows.map((r) => [r.item.keys[0], r]));
    await ctx.runMutation(internal.judge.keep, { gates: judged.map(({ key, gate, category }) => ({ eventId: of.get(key)!.eventId, as: of.get(key)!.as, key: key as Id<'finds'>, gate, category })) });
    done.drafts += judged.length;
  });
  const batches = bySource(pairs).flatMap((rows) => chunks(rows, PAIRS));
  await each(batches, async (rows) => {
    const read = (a: unknown) => readTwins(a, rows.length);
    const said = await ask(ctx, 'duplicates', TWINS_PROMPT, twinsInput(rows.map((r) => r.pair)), TWINS_SCHEMA, { sourceId: rows[0].sourceId, job, ok: (a) => read(a).every(Boolean) }).catch(orNone);
    const got = await withRules(ctx, 'duplicates', read(said));
    await ctx.runMutation(internal.judge.keep, { twins: rows.map((r, i) => ({ findId: r.findId, as: r.as, twin: { ...got[i], at } })) });
    done.pairs += rows.length;
  });
  if (later) throw later;
  return done;
}

// --- One run at a time ---

const HELD_MS = 10 * MIN; // no action lives longer, so a run that died is over by then
const workV = v.union(v.literal('waiting'), v.literal('places'));

/** `work` taken for this run: until when, its name for `end`. Null while another run is at it, which has it looked at again when it ends. */
export const begin = internalMutation({
  args: { work: workV, now: v.boolean() },
  handler: async (ctx, { work, now }) => {
    const row = await ctx.db
      .query('judging')
      .withIndex('by_key', (q) => q.eq('key', work))
      .unique();
    if (row && row.until > Date.now()) {
      await ctx.db.patch(row._id, { again: now || !!row.again });
      return null;
    }
    const until = Date.now() + HELD_MS;
    if (row) await ctx.db.patch(row._id, { until, again: undefined });
    else await ctx.db.insert('judging', { key: work, until });
    return until;
  },
});
export const end = internalMutation({
  args: { work: workV, until: v.number() },
  handler: async (ctx, { work, until }) => {
    const row = await ctx.db
      .query('judging')
      .withIndex('by_key', (q) => q.eq('key', work))
      .unique();
    if (row?.until !== until) return; // over its time, and another run took it
    await ctx.db.delete(row._id);
    if (row.again !== undefined) await ctx.scheduler.runAfter(0, internal.judge.run, { now: row.again });
  },
});

/** `what`, unless a run is at the same already: each asks before it stores, so two would pay for the same answers. */
async function alone<T>(ctx: ActionCtx, work: 'waiting' | 'places', now: boolean, what: () => Promise<T>): Promise<T | null> {
  const until: number | null = await ctx.runMutation(internal.judge.begin, { work, now });
  if (until === null) return null;
  try {
    return await what();
  } finally {
    await ctx.runMutation(internal.judge.end, { work, until });
  }
}

/**
 * Judges what waits without a judgement (`todo`): after every read that asked a "Doppelt?", and hourly for the rest
 * (convex/crons.ts). Costs nothing when nothing waits. What is on tonight or tomorrow, and everything with `now`
 * (someone waits), is asked directly; the rest goes on to `rest`. Null: another run was at it (`alone`).
 */
export const run = internalAction({
  args: { now: v.optional(v.boolean()) },
  handler: async (ctx, { now = false }): Promise<{ drafts: number; pairs: number } | null> => {
    const done = await alone(ctx, 'waiting', now, async () => {
      const { drafts, pairs }: Todo = await ctx.runQuery(internal.judge.todo, {});
      const mine = { drafts: drafts.filter((d) => now || isSoon(d)), pairs: pairs.filter((p) => now || isSoon(p)) };
      if (mine.drafts.length + mine.pairs.length < drafts.length + pairs.length) await ctx.scheduler.runAfter(0, internal.judge.rest, {});
      return judgeAll(ctx, mine, plain(ctx));
    });
    await fitPlaces(ctx, now);
    return done;
  },
});

/**
 * One-off, after a change to what the gate goes by (1.132.0: the "Weglassen" rules): every found draft that waits loses
 * its judgement and gets a new one. `npx convex run judge:regate`, then `judge:run '{"now":true}'` or the next hour.
 */
export const regate = internalMutation({
  args: {},
  handler: async (ctx) => {
    let n = 0;
    for (const e of await ctx.db.query('events').withIndex('by_review', (q) => q.eq('review', 'pending')).take(1000)) {
      const find = OWN_SOURCES.includes(e.source) ? null : await foundBy(ctx, e._id);
      if (!find?.gate) continue;
      await ctx.db.patch(find._id, { gate: undefined, category: undefined });
      n++;
    }
    return n;
  },
});

/** What can wait for a batch, one at a time: what comes up meanwhile is the next hour's. */
export const rest = patient(
  'judge:rest',
  {},
  () => 'judge',
  async (ctx, _args, job) => {
    const mine = await job.once('todo', async (): Promise<Todo> => {
      const { drafts, pairs }: Todo = await ctx.runQuery(internal.judge.todo, {});
      return { drafts: drafts.filter((d) => !isSoon(d)), pairs: pairs.filter((p) => !isSoon(p)) };
    });
    return judgeAll(ctx, mine, job);
  },
);

// --- Found places nobody was asked about yet, or that still wait for an answer ---

const PLACES_MAX = 1000; // a run; the rest is the next hour's
const AT_ONCE = 4; // asks side by side: one takes ~25 s, 650 places one after the other took 8 min (2026-12-28)
const PLACES_MS = 5 * MIN; // then it stops: an action ends after 10 min, and a Maps search plans its panels after this
/** May the model still decide about it? Not once it is ours, answered, or an admin worked on its card (`fix`, also set by `finds.askAgain`). */
const undecided = (f: Doc<'finds'>) => !!f.spot && !f.spot.closed && !f.placeId && !f.otherPlaceId && !f.quiet && !f.fix && (!f.ask || f.ask === 'new');

/** Places to look at: new ones, and all that wait once an admin decided about one or wrote a rule since. By source, with what the admins decided so far. */
export const placesTodo = internalQuery({
  args: {},
  handler: async (ctx): Promise<{ sources: { sourceId: Id<'sources'>; places: (FoundPlace & { findId: Id<'finds'> })[] }[]; decided: Decided }> => {
    const rows = await ctx.db
      .query('aiCorrections')
      .withIndex('by_task', (q) => q.eq('task', 'places'))
      .order('desc')
      .take(400);
    // shortcut: a rule that is changed or switched off counts from the next decision on; rows do not say when they changed
    const rule = await ctx.db
      .query('aiRules')
      .withIndex('by_task', (q) => q.eq('task', 'places'))
      .order('desc')
      .first();
    const since = Math.max(rows[0]?.at ?? 0, rule?._creationTime ?? 0);
    let left = PLACES_MAX;
    const sources = [];
    for (const s of (await ctx.db.query('sources').take(500)).filter((s) => (s.kind === 'maps' || s.kind === 'osm') && s.active && !s.binnedAt)) {
      // Only what the model may still decide about and has not looked at since; one it never saw has no `fit` and comes first.
      const finds = await ctx.db
        .query('finds')
        .withIndex('by_open', (q) => q.eq('sourceId', s._id).eq('placeId', undefined).eq('quiet', undefined).lte('fit.at', since))
        .take(5000);
      const mine = finds.filter(undecided).slice(0, left);
      left -= mine.length;
      if (mine.length > 0) sources.push({ sourceId: s._id, places: mine.map(({ _id, spot }) => ({ findId: _id, name: spot!.name, kind: spot!.category, address: spot!.address, website: spot!.website, rating: spot!.rating, ratings: spot!.ratings })) });
    }
    return { sources, decided: decidedOf(rows) };
  },
});

export const keepPlaces = internalMutation({
  args: { places: v.array(v.object({ findId: v.id('finds'), name: v.string(), out: v.boolean(), fit: fitV })) },
  handler: async (ctx, { places }) => {
    // Read again here: an admin may have answered it, or the source renamed it, while the answer was out.
    for (const { findId, name, out, fit } of places) {
      const f = await ctx.db.get(findId);
      if (f && undecided(f) && f.spot!.name === name) await ctx.db.patch(findId, { fit, ...(out && { quiet: true, outAt: fit.at, ask: undefined, askedAt: undefined }) });
    }
  },
});

/**
 * Which found places the admins need not be asked about, going by what they refused before, and what the others are
 * called without the town (`finds.fit`). After every Google Maps search and hourly (`run`). Never throws: off, over the
 * cap or not answering, every place is asked about as it is.
 */
export async function fitPlaces(ctx: ActionCtx, now = false) {
  try {
    await alone(ctx, 'places', now, () => fitAll(ctx));
  } catch (e) {
    if (!isPaused(e)) console.warn('judge: found places not sorted', e);
  }
}
async function fitAll(ctx: ActionCtx) {
  const at = Date.now(); // before the reading: a decision made meanwhile has them looked at again
  const { sources, decided }: FunctionReturnType<typeof internal.judge.placesTodo> = await ctx.runQuery(internal.judge.placesTodo, {});
  for (const { sourceId, places } of sources) {
    const batches = chunks(places, BATCH);
    const one = async (some: typeof places) => {
      const read = (a: unknown) => readPlaces(a, some.map((p) => p.name));
      const said = await ask(ctx, 'places', PLACES_PROMPT, placesInput(some, decided), PLACES_SCHEMA, { sourceId, ok: (a) => read(a).every(Boolean) }).catch(orNone);
      const got = await withRules(ctx, 'places', read(said));
      await ctx.runMutation(internal.judge.keepPlaces, {
        places: some.map((p, n) => {
          const { out = false, ...fit } = got[n] ?? {};
          return { findId: p.findId, name: p.name, out, fit: { ...fit, at } };
        }),
      });
    };
    for (let i = 0; i < batches.length && Date.now() - at < PLACES_MS; i += AT_ONCE) await Promise.all(batches.slice(i, i + AT_ONCE).map(one));
  }
}

/**
 * What the model did here on its own and nobody decided about yet, each with why (a source's page): places it left out,
 * names it shortened, events it holds back. Answered, a thing is the admins' and leaves the list.
 */
export const changes = query({
  args: { sourceId: v.id('sources') },
  handler: async (ctx, { sourceId }) => {
    await requireAdmin(ctx);
    const get = cached(ctx);
    const finds = () => ctx.db.query('finds');
    const [out, renamed, doubted] = await Promise.all([
      finds().withIndex('by_out', (q) => q.eq('sourceId', sourceId).gt('outAt', 0)).order('desc').take(500),
      finds().withIndex('by_renamed', (q) => q.eq('sourceId', sourceId).gt('fit.name', '')).take(500),
      finds().withIndex('by_doubt', (q) => q.eq('sourceId', sourceId).gt('gate.doubt', '')).take(200),
    ]);
    const held = new Map<string, { _id: Id<'events'>; title: string; startsAt: number; dates: number; doubt: string; why: string | null; rule: string | null }>();
    for (const f of doubted) {
      const e = f.eventId ? await ctx.db.get(f.eventId) : null;
      if (!e || e.review !== 'pending' || e.binnedAt || e.startsAt < Date.now()) continue;
      const key = e.dates ?? e._id; // the dates of one event are one card in the inbox too
      const first = held.get(key);
      const said = await verdictOut(get, f.gate);
      const row = first && first.startsAt <= e.startsAt ? first : { _id: e._id, title: e.title, startsAt: e.startsAt, doubt: f.gate!.doubt!, why: said?.why ?? null, rule: said?.rule ? (skipOf(said.rule.text) ?? said.rule.text) : null };
      held.set(key, { ...row, dates: (first?.dates ?? 0) + 1 });
    }
    return {
      // One that is ours by now (added by hand) is no longer left out.
      left: out.filter((f) => !f.placeId).map((f) => ({ _id: f._id, name: f.spot?.name ?? '', address: f.spot?.address ?? null, why: f.fit?.why || null })),
      names: renamed.filter(undecided).map((f) => ({ _id: f._id, name: f.fit!.name!, was: f.spot!.name, why: f.fit!.nameWhy ?? null })),
      held: [...held.values()].sort((a, b) => a.startsAt - b.startsAt),
    };
  },
});

// --- What the inbox shows ---

/** A judgement as its card says it: null when there is none (yet). `rule`: the editors' rule it went by, with where that came from. */
export async function verdictOut(get: Get, x: { sure?: string; why?: string; rule?: Id<'aiRules'> } | undefined) {
  if (!x?.sure) return null;
  const rule = await get(x.rule);
  return {
    sure: x.sure as 'sure' | 'fairly' | 'unsure',
    why: x.why || null,
    rule: rule && !rule.deleted ? { _id: rule._id, text: rule.text, from: rule.from.length, by: rule.by ? ((await get(rule.by))?.name ?? null) : null } : null,
  };
}

/** Its category is still the machine's: the question stands until a person picks, confirms or edits it anywhere. */
const guessOut = (f: Doc<'finds'>, e: Doc<'events'>) => (f.category && !['admin', 'venue'].includes(e.origins?.categories ?? '') ? { findId: f._id, ...f.category } : null);

/** For a waiting found event's card: the gate's word on it, and the category question. */
export async function judgedOf(ctx: QueryCtx, get: Get, e: Doc<'events'>) {
  const f = OWN_SOURCES.includes(e.source) ? null : await foundBy(ctx, e._id);
  const verdict = await verdictOut(get, f?.gate);
  return { gate: verdict && { ...verdict, doubt: f?.gate?.doubt ?? null }, guess: f && guessOut(f, e) };
}

const CARDS = 5; // at once: a guess about a live event is worth a tap, never a full inbox
/** The category questions about live events: the soonest first, the dates of one event once. */
export async function openGuesses(ctx: QueryCtx) {
  const now = Date.now();
  // shortcut: an answered one stays in the index until its event is over; read further when 200 are not enough
  const rows = await ctx.db
    .query('finds')
    .withIndex('by_unsorted', (q) => q.gt('unsortedAt', now))
    .take(200);
  const cards: { guess: NonNullable<ReturnType<typeof guessOut>>; askedAt: number; event: Doc<'events'> }[] = [];
  const seen = new Set<string>(); // its first date speaks for all: answered there is answered
  for (const f of rows) {
    const event = f.eventId ? await ctx.db.get(f.eventId) : null;
    if (event?.status !== 'published' || event.startsAt < now || seen.has(event.dates ?? event._id)) continue;
    seen.add(event.dates ?? event._id);
    const guess = guessOut(f, event);
    if (guess) cards.push({ guess, askedAt: f.autoAt ?? f._creationTime, event });
    if (cards.length === CARDS) break;
  }
  return cards;
}

/** "Kategorie": what a source published on its own, its category a guess. One that waits for review has the question on its own card (`judgedOf`). */
export const unsorted = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const get = cached(ctx);
    return Promise.all((await openGuesses(ctx)).map(async ({ guess, askedAt, event }) => ({ guess, askedAt, event: await eventOut(ctx, get, event) })));
  },
});

/** Every upcoming date of an event (lib/dates.ts), itself included. */
const datesOf = async (ctx: QueryCtx, e: Doc<'events'>) =>
  e.dates
    ? await ctx.db
        .query('events')
        .withIndex('by_dates', (q) => q.eq('dates', e.dates).gte('startsAt', Math.min(e.startsAt, Date.now())))
        .take(200)
    : [e];

/**
 * One tap on "Was ist es?": `category` in place of the two guesses, on every date of the event. Returns what stood there
 * before, for `unsort`.
 */
export const sort = mutation({
  args: { findId: v.id('finds'), category: v.string() },
  handler: async (ctx, { findId, category }) => {
    const user = await requireAdmin(ctx);
    const f = await ctx.db.get(findId);
    const e = f?.eventId ? await ctx.db.get(f.eventId) : null;
    if (!f || !e || !guessOut(f, e)) throw new ConvexError('not pending');
    if (!(EVENT_CATEGORIES as readonly string[]).includes(category)) throw new ConvexError('bad categories');
    const { first, second } = f.category!;
    const before = { categories: e.categories, origin: e.origins?.categories };
    for (const d of await datesOf(ctx, e)) {
      const others = d.categories.filter((c) => c !== category && c !== first && c !== second);
      await ctx.db.patch(d._id, { categories: [category, ...others], origins: marked(d.origins, ['categories'], 'admin') });
    }
    await noteEdit(ctx, e);
    await note(ctx, { task: 'categories', by: user._id, title: e.title, target: e.dates ?? e._id, fields: [{ field: 'categories', was: first, now: category }], sourceId: f.sourceId, placeId: e.placeId });
    await audit(ctx, { user }, 'admin.event.sort', { target: e._id, detail: `${before.categories.join(', ')} → ${category}` });
    return before;
  },
});

/** "Zurück" after `sort`: the categories as they were, and the question is open again. */
export const unsort = mutation({
  args: { findId: v.id('finds'), categories: v.array(v.string()), origin: v.optional(v.string()) },
  handler: async (ctx, { findId, categories, origin }) => {
    const user = await requireAdmin(ctx);
    const f = await ctx.db.get(findId);
    const e = f?.eventId ? await ctx.db.get(f.eventId) : null;
    if (!f?.category || !e) throw new ConvexError('not found');
    if (categories.some((c) => !(EVENT_CATEGORIES as readonly string[]).includes(c))) throw new ConvexError('bad categories');
    for (const d of await datesOf(ctx, e)) {
      const { categories: _, ...origins } = d.origins ?? {};
      await ctx.db.patch(d._id, { categories, origins: { ...origins, ...(origin && { categories: origin }) } });
    }
    // Taken back, so it is no lesson: the next answer counts from the model's guess again.
    await note(ctx, { task: 'categories', by: user._id, title: e.title, target: e.dates ?? e._id, fields: [{ field: 'categories', was: f.category.first, now: f.category.first }], sourceId: f.sourceId, placeId: e.placeId });
    await audit(ctx, { user }, 'admin.event.unsort', { target: e._id });
  },
});
