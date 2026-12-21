// What the model judges before a person looks (docs/tech/AI.md "Judgements"): the gate for found events, the "Doppelt?"
// judge, and the category it is not sure of. It only ever advises or holds back: nothing here publishes what waits,
// discards or merges. The prompts and what of an answer counts are lib/judge.ts.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, mutation, query, type ActionCtx, type QueryCtx } from './_generated/server';
import { eventOut } from './admin';
import { ask, metered } from './ai';
import { OWN_SOURCES } from './finds';
import { audit, requireAdmin } from './lib/access';
import { cached } from './lib/cache';
import { EVENT_CATEGORIES } from './lib/categories';
import type { Fact } from './lib/extract';
import { marked } from './lib/facts';
import { noteEdit } from './lib/findStats';
import { GATE_PROMPT, GATE_SCHEMA, gateInput, gateItems, obvious, readGate, readTwins, ruleNamed, TWINS_PROMPT, TWINS_SCHEMA, twinsInput, type Gate, type GateItem, type Pair, type Side } from './lib/judge';
import { note } from './lib/note';
import { errorParts, isPaused } from './lib/sourceProblem';
import { CITY_TZ, localDate } from './lib/time';
import { metersBetween } from '../src/utils/near';
import { gate as gateV, guess as guessV, twin as twinV } from './schema';

type Get = ReturnType<typeof cached>;
type Scope = { sourceId?: Id<'sources'>; placeId?: Id<'places'> };
type Judged = { key: string; gate: NonNullable<Doc<'finds'>['gate']>; category?: { first: string; second: string; why: string } };

// Paid for and still no answer: asked again it would be no better, so the thing goes without a judgement.
const USELESS = ['ai refusal', 'ai max_tokens', 'ai unreadable'];
const orNone = (e: unknown) => {
  if (USELESS.includes(errorParts(e).code)) return null;
  throw e;
};

/** The rules the answers named, as ids. */
export const rulesNamed = internalQuery({
  args: { task: v.string(), named: v.array(v.string()) },
  handler: async (ctx, { task, named }) => {
    // shortcut: all rules, as convex/ai.ts reads them; fine for some hundred short rows
    const rules = (await ctx.db.query('aiRules').take(2000)).filter((r) => r.on && !r.deleted && (r.task === task || r.task === 'categories'));
    return named.map((n) => ruleNamed(n, rules)?._id ?? null);
  },
});
async function withRules<T extends { rule?: string }>(ctx: ActionCtx, task: string, rows: (T | undefined)[]) {
  const named = rows.map((r) => r?.rule ?? '');
  const ids: (Id<'aiRules'> | null)[] = named.some(Boolean) ? await ctx.runQuery(internal.judge.rulesNamed, { task, named }) : [];
  return rows.map((r, i) => r && { ...r, rule: ids[i] ?? undefined });
}

// --- The gate ---

const BATCH = 40; // events in one ask: a read's new ones are one ask, a source's first read a few

/** Every item judged: by code where it is plain, the rest by the model. Throws what the ask throws (off, cap, busy). */
async function gate(ctx: ActionCtx, items: GateItem[], scope: Scope): Promise<Judged[]> {
  await metered(ctx).may('gate'); // switched off is off, for code's part too
  const at = Date.now();
  const byCode = new Map(items.map((i) => [i, obvious(i)]));
  const rest = items.filter((i) => !byCode.get(i));
  const batches = Array.from({ length: Math.ceil(rest.length / BATCH) }, (_, n) => rest.slice(n * BATCH, (n + 1) * BATCH));
  const answers = await Promise.all(
    batches.map(async (batch) => {
      const read = (a: unknown) => readGate(a, batch.length);
      const said = await ask(ctx, 'gate', GATE_PROMPT, gateInput(batch, localDate(at, CITY_TZ)), GATE_SCHEMA, { ...scope, ok: (a) => read(a).every(Boolean) }).catch(orNone);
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
const placeName = async (ctx: QueryCtx, id: Id<'places'> | undefined) => (id ? (await ctx.db.get(id))?.name : undefined);

/**
 * What one read found and we do not know yet, judged before it is taken in (finder.ts `read`), in one ask. `text`: the
 * page. [] when the model is off, over its cap or not answering: then everything goes on as without a gate, and what
 * waits is judged by the next `run`.
 */
export async function gateFacts(ctx: ActionCtx, s: Pick<Doc<'sources'>, '_id' | 'placeId' | 'categories' | 'name'>, facts: Fact[], text: string): Promise<Judged[]> {
  try {
    const { keys, place } = await ctx.runQuery(internal.judge.fresh, { sourceId: s._id, keys: facts.map((f) => f.key) });
    const news = facts.filter((f) => keys.includes(f.key));
    return news.length ? await gate(ctx, gateItems(news, text, { place: place ?? undefined, categories: s.categories }), { sourceId: s._id, placeId: s.placeId }) : [];
  } catch (e) {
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

/** Found drafts and open "Doppelt?" nobody judged yet, each with its source: a read while the model was off, a pair entered by hand. */
export const todo = internalQuery({
  args: {},
  handler: async (ctx) => {
    const drafts: { sourceId: Id<'sources'>; placeId?: Id<'places'>; item: GateItem }[] = [];
    const waiting = await ctx.db
      .query('events')
      .withIndex('by_review', (q) => q.eq('review', 'pending'))
      .take(MAX);
    for (const e of waiting) {
      if (OWN_SOURCES.includes(e.source) || e.startsAt < Date.now()) continue;
      const find = await foundBy(ctx, e._id);
      if (!find?.sourceId || !find.fact || find.gate) continue;
      const [item] = gateItems([{ ...find.fact, key: find._id, venue: (await placeName(ctx, e.placeId)) ?? find.fact.venue, categories: e.categories, description: e.description }], '');
      drafts.push({ sourceId: find.sourceId, placeId: e.placeId, item });
    }
    const pairs: { findId: Id<'finds'>; sourceId?: Id<'sources'>; pair: Pair }[] = [];
    const open = await ctx.db
      .query('finds')
      .withIndex('by_ask', (q) => q.eq('ask', 'duplicate'))
      .take(MAX);
    for (const f of open) {
      if (f.twin) continue;
      const source = f.sourceId ? await ctx.db.get(f.sourceId) : null;
      const from = source?.name ?? 'our editors';
      const [spot, near] = [f.placeId ? await ctx.db.get(f.placeId) : null, f.otherPlaceId ? await ctx.db.get(f.otherPlaceId) : null];
      const mine = f.spot ? { name: f.spot.name, address: f.spot.address, categories: f.spot.category ? [f.spot.category] : [], lat: f.spot.lat, lng: f.spot.lng } : spot;
      const placeSide = (p: { name: string; address?: string; categories: string[] }, who: string): Side => ({ title: p.name, from: who, address: p.address, categories: p.categories });
      const a = f.fact ? factSide(f.fact, from, await placeName(ctx, source?.placeId)) : ((await eventSide(ctx, f.eventId)) ?? (mine && placeSide(mine, from)));
      const b = (await eventSide(ctx, f.otherEventId)) ?? (near && placeSide(near, 'mitda'));
      if (a && b) pairs.push({ findId: f._id, sourceId: f.sourceId, pair: { a, b, ...(mine && near && { meters: Math.round(metersBetween(mine, near)) }) } });
    }
    return { drafts, pairs };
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
    gates: v.optional(v.array(v.object({ key: v.id('finds'), gate: gateV, category: v.optional(guessV) }))),
    twins: v.optional(v.array(v.object({ findId: v.id('finds'), twin: twinV }))),
  },
  handler: async (ctx, { gates = [], twins = [] }) => {
    // Read again here: it may have been decided, and its source gone, while the model was thinking.
    for (const { key, gate, category } of gates) if (await ctx.db.get(key)) await ctx.db.patch(key, { gate, category });
    for (const { findId, twin } of twins) if ((await ctx.db.get(findId))?.ask === 'duplicate') await ctx.db.patch(findId, { twin });
  },
});

const PAIRS = 20;

/**
 * Judges what waits without a judgement (`todo`): after every read that asked a "Doppelt?", and hourly for the rest
 * (convex/crons.ts). Costs nothing when nothing waits. A source whose ask fails waits for the next hour.
 */
export const run = internalAction({
  args: {},
  handler: async (ctx): Promise<{ drafts: number; pairs: number }> => {
    const { drafts, pairs } = await ctx.runQuery(internal.judge.todo, {});
    const bySource = <T extends { sourceId?: Id<'sources'> }>(rows: T[]) => [...Map.groupBy(rows, (r) => r.sourceId).values()];
    const done = { drafts: 0, pairs: 0 };
    const each = async <T>(groups: T[], what: (group: T) => Promise<void>) => {
      for (const g of groups) {
        try {
          await what(g);
        } catch (e) {
          if (isPaused(e)) return;
          console.warn('judge: not judged this hour', e);
        }
      }
    };
    await each(bySource(drafts), async (rows) => {
      const judged = await gate(ctx, rows.map((r) => r.item), { sourceId: rows[0].sourceId, placeId: rows[0].placeId });
      await ctx.runMutation(internal.judge.keep, { gates: judged.map(({ key, gate, category }) => ({ key: key as Id<'finds'>, gate, category })) });
      done.drafts += judged.length;
    });
    const batches = bySource(pairs).flatMap((rows) => Array.from({ length: Math.ceil(rows.length / PAIRS) }, (_, n) => rows.slice(n * PAIRS, (n + 1) * PAIRS)));
    await each(batches, async (rows) => {
      const read = (a: unknown) => readTwins(a, rows.length);
      const said = await ask(ctx, 'duplicates', TWINS_PROMPT, twinsInput(rows.map((r) => r.pair)), TWINS_SCHEMA, { sourceId: rows[0].sourceId, ok: (a) => read(a).every(Boolean) }).catch(orNone);
      const at = Date.now();
      const got = await withRules(ctx, 'duplicates', read(said));
      await ctx.runMutation(internal.judge.keep, { twins: rows.map((r, i) => ({ findId: r.findId, twin: { ...got[i], at } })) });
      done.pairs += rows.length;
    });
    return done;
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
