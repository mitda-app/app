// The model's bill, its switches, its memory and its rules (docs/tech/AI.md): what every ask goes through, the weekly
// rules, and what the admin page "KI" reads and sets. Prices and the cap are in lib/aiCost.ts, what goes along with an
// ask in lib/memory.ts, writing corrections in lib/note.ts, asks that wait for a batch in batch.ts.
import type { FunctionReturnType } from 'convex/server';
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, internalQuery, mutation, query, type ActionCtx, type MutationCtx, type QueryCtx } from './_generated/server';
import { patient, plain, type Job } from './batch';
import { audit, requireAdmin } from './lib/access';
import { binItem } from './lib/bin';
import { costOf, DEFAULTS, DOLLAR, OPT_IN, stopOf, withOptIn, type Settings } from './lib/aiCost';
import { settle } from './lib/batch';
import { cached } from './lib/cache';
import { CATEGORY_KEYS } from './lib/categories';
import { imageFor } from './lib/images';
import { text } from './lib/manage';
import { changedIn, cutsOf, groupsOf, JUDGED, LEARNS, mayTell, memoryFor, newRules, notesToRules, PROFILE, READS, RULE_MAX, RULES_PROMPT, RULES_SCHEMA, rulesInput, skipOf, skipRule, skipsAt, TALLIED, TITLED, type Memory, type Topic } from './lib/memory';
import { creatorOf } from './lib/note';
import { claude, isLater, ROUTES, type Asked, type Meter, type Task } from './lib/reader';
import { fold } from './lib/search';
import { isPaused } from './lib/sourceProblem';
import { CITY_TZ, fromWallClock, localDate, wallClock } from './lib/time';

// --- Every ask ---

const today = () => localDate(Date.now(), CITY_TZ);
const SHARDS = 4; // rows a day's count of one task and model is spread over: reads side by side would else wait for one row

export async function settingsOf(ctx: QueryCtx): Promise<Settings> {
  const row = await ctx.db.query('aiSettings').first();
  return withOptIn(row ? { on: row.on, cap: row.cap, off: row.off, optIn: row.optIn } : DEFAULTS);
}
const daysOf = (ctx: QueryCtx, from: string, to: string) =>
  ctx.db
    .query('aiDays')
    .withIndex('by_day', (q) => q.gte('day', from).lte('day', to))
    .take(10_000);
const sum = (rows: Doc<'aiDays'>[], key: 'asks' | 'up' | 'cost') => rows.reduce((n, r) => n + r[key], 0);

/**
 * Why an ask of `task` may not go out on `day` (an argument: a query that read the clock would stay cached past midnight).
 * What is out in batches counts as spent, by a guess; `held`: what this job is about to send.
 */
export const stop = internalQuery({
  args: { task: v.string(), day: v.string(), held: v.optional(v.number()) },
  handler: async (ctx, { task, day, held = 0 }) => {
    const out = (await ctx.db.query('aiJobs').take(1000)).reduce((n, j) => n + j.hold, held);
    return stopOf(await settingsOf(ctx), sum(await daysOf(ctx, day, day), 'cost') + out, task);
  },
});

/** One ask onto today's count. */
export async function bill(ctx: MutationCtx, { task, model, up, batch, outcome, ...tokens }: Omit<Asked, 'task'> & { task: string }) {
  const key = { day: today(), task, model, shard: Math.floor(Math.random() * SHARDS) };
  const row = await ctx.db
    .query('aiDays')
    .withIndex('by_day', (q) => q.eq('day', key.day).eq('task', task).eq('model', model).eq('shard', key.shard))
    .unique();
  const old = row ?? { asks: 0, up: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0, outcomes: {} as Record<string, number> };
  const doc = {
    ...{ asks: old.asks + 1, up: old.up + Number(up), cost: old.cost + costOf(model, tokens, batch), outcomes: { ...old.outcomes, [outcome]: (old.outcomes[outcome] ?? 0) + 1 } },
    ...{ input: old.input + tokens.input, output: old.output + tokens.output, cacheRead: old.cacheRead + tokens.cacheRead, cacheWrite: old.cacheWrite + tokens.cacheWrite },
  };
  if (row) await ctx.db.patch(row._id, doc);
  else await ctx.db.insert('aiDays', { ...key, ...doc });
}
export const log = internalMutation({
  args: { task: v.string(), model: v.string(), up: v.boolean(), outcome: v.string(), input: v.number(), output: v.number(), cacheRead: v.number(), cacheWrite: v.number() },
  handler: bill,
});

/** The switches, the cap and the bill, for an ask that goes to `claude` directly (pictures, a listing). */
export const metered = (ctx: ActionCtx, held = () => 0): Meter => ({
  may: async (task) => {
    const code: string | null = await ctx.runQuery(internal.ai.stop, { task, day: today(), held: held() });
    if (code) throw new Error(code);
  },
  // The answer is paid for: a bill that cannot be written must not lose it.
  log: async (asked) => {
    await ctx.runMutation(internal.ai.log, asked).catch((e) => console.error('ai: ask not logged', asked, e));
  },
});

const scopeArgs = { sourceId: v.optional(v.id('sources')), placeId: v.optional(v.id('places')) };
type Scope = { sourceId?: Id<'sources'>; placeId?: Id<'places'> };
const NEAR = 30; // corrections read per source, Place and topic; the closest few of them go along (`memoryFor`)

/** What goes along with an ask of `task`. `eventId`: a found event, for its source and Place. */
export const recall = internalQuery({
  args: { task: v.string(), eventId: v.optional(v.id('events')), ...scopeArgs },
  handler: async (ctx, { task, eventId, ...scope }): Promise<Memory> => {
    const topics: readonly string[] = READS[task as Task] ?? [];
    if (topics.length === 0) return { rules: '', seen: '', key: '' };
    const at: Scope = eventId ? { sourceId: (await creatorOf(ctx, eventId))?.source._id, placeId: (await ctx.db.get(eventId))?.placeId } : scope;
    const titled = TITLED.includes(task);
    const changed = () => ctx.db.query('aiCorrections');
    const [rules, bySource, byPlace, ...byTopic] = await Promise.all([
      Promise.all([allRules(ctx), at.placeId && topics.includes(PROFILE) ? linesOfPlace(ctx, at.placeId) : []]).then((x) => x.flat()),
      at.sourceId ? changed().withIndex('by_source', (q) => q.eq('sourceId', at.sourceId).eq('changed', true)).order('desc').take(NEAR) : [],
      at.placeId ? changed().withIndex('by_place', (q) => q.eq('placeId', at.placeId).eq('changed', true)).order('desc').take(NEAR) : [],
      ...[...new Set([...topics, ...(titled ? TITLED : [])])].map((t) => changed().withIndex('by_changed', (q) => q.eq('task', t).eq('changed', true)).order('desc').take(NEAR)),
    ]);
    const all = [...bySource, ...byPlace, ...byTopic.flat()];
    // Of the other task that reads titles only the titles.
    const titles = titled ? all.filter((c) => TITLED.includes(c.task)).map((c) => ({ ...c, fields: c.fields.filter((f) => f.field === 'title') })) : [];
    const seen = new Map([...titles, ...all.filter((c) => topics.includes(c.task) && mayTell(c, at))].map((c) => [c._id, c]));
    // The gate hears what this source is to leave out: only the reader leaves out, and a calendar or a cinema's feed has none.
    const told = [...rules.filter((r) => r.on && !r.deleted && topics.includes(r.task)), ...(task === 'gate' ? skipsAt(rules, at) : [])];
    // What this source leaves out goes to the reader as a list of its own, so it is not said twice.
    const skips = task === 'listing' ? skipsAt(rules, at) : [];
    return { ...memoryFor(at, told.filter((r) => !skips.includes(r)), [...seen.values()]), skip: skips.map((r) => skipOf(r.text)!), ...(titled && { cuts: cutsOf(titles) }) };
  },
});

/** An ask with its memory, its bill and its switches: what the backend uses instead of `claude`. `job`: one that may wait (batch.ts). */
export async function ask<T = unknown>(ctx: ActionCtx, task: Task, system: string, input: string, schema: object, { ok, job = plain(ctx), ...scope }: Scope & { eventId?: Id<'events'>; ok?: (answer: T) => boolean; job?: Job } = {}): Promise<T> {
  const m: Memory = await job.once(`memory:${task}:${Object.values(scope).join()}`, () => ctx.runQuery(internal.ai.recall, { task, ...scope }));
  return claude<T>(task, [system, m.rules].filter(Boolean).join('\n\n'), m.seen ? `${m.seen}\n\nINPUT:\n${input}` : input, schema, { ok, meter: job.meter });
}

/** When an ask that met the cap or a switch is worth another try: in the first hour of the city's next day, spread out. */
export function nextDay() {
  const w = wallClock(Date.now(), CITY_TZ);
  return fromWallClock(w.y, w.m, w.d + 1, 0, CITY_TZ, 5 + Math.floor(Math.random() * 55));
}

/**
 * For a text nobody waits for (`translate` in descriptions, drop and announcements): the answer, or null. No key (dev,
 * self-hosted without the model): nothing, the original shows. The cap or a switch: `again` sets the same job for
 * `nextDay()`. Else: logged, the next save tries again.
 */
export async function askLater(what: string, again: () => Promise<unknown>, asked: Promise<unknown>) {
  try {
    return await asked;
  } catch (e) {
    if (isLater(e)) throw e; // its batch is on the way (batch.ts)
    if (isPaused(e)) await again();
    else if ((e as Error).message !== 'no key') console.warn(`${what} failed`, (e as Error).message);
    return null;
  }
}

// --- The rules ---

// shortcut: every read loads all rules, the deleted ones too; fine for some hundred short rows, index by task past that
// Without the Places' own lines (task 'profile', convex/profile.ts): those are theirs, and `recall` adds the one Place's.
const allRules = async (ctx: QueryCtx) => {
  const rules = () => ctx.db.query('aiRules');
  const [before, after] = await Promise.all([rules().withIndex('by_task', (q) => q.lt('task', PROFILE)).take(2000), rules().withIndex('by_task', (q) => q.gt('task', PROFILE)).take(2000)]);
  return [...before, ...after];
};
/** What we know about one Place, the thrown out lines too: they are what keeps a line from being learned again. */
export const linesOfPlace = async (ctx: QueryCtx, placeId: Id<'places'>) =>
  (await ctx.db.query('aiRules').withIndex('by_place', (q) => q.eq('placeId', placeId)).take(500)).filter((r) => r.task === PROFILE);
export const rulesOfSource = (ctx: QueryCtx, sourceId: Id<'sources'>) =>
  ctx.db
    .query('aiRules')
    .withIndex('by_source', (q) => q.eq('sourceId', sourceId))
    .take(500);

/** "Ähnliche weglassen" at a found event: a source's rule that keeps its like out, or the one there is switched on again. */
export async function leaveOut(ctx: MutationCtx, sourceId: Id<'sources'>, word: string, by: Id<'users'>) {
  const text = skipRule(word);
  const old = (await rulesOfSource(ctx, sourceId)).find((r) => fold(r.text) === fold(text));
  // One in the bin comes back as a new decision: out of the bin, so the daily job does not throw it out again.
  if (old?.binnedAt) for (const row of await ctx.db.query('bin').withIndex('by_item', (q) => q.eq('itemId', old._id)).take(5)) await ctx.db.delete(row._id);
  if (old) await ctx.db.patch(old._id, { on: true, deleted: undefined, binnedAt: undefined, by });
  else await ctx.db.insert('aiRules', { task: 'listing', text, on: true, sourceId, field: 'event', from: [], by });
}

/**
 * Once, after the deploy that brings the rules (docs/tech/AI.md "Rules"): each source's free notes and its list of what
 * to leave out become rules of that source. Safe to run again: what has moved is gone from the source.
 */
export const moveNotes = internalMutation({
  args: {},
  handler: async (ctx) => {
    let [sources, moved] = [0, 0];
    for (const s of await ctx.db.query('sources').take(500)) {
      const skip = [...(s.skip ?? [])].reverse().map((x) => ({ text: skipRule(x), field: 'event' })); // the newest was first
      const rules = [...notesToRules(s.notes ?? '').map((text) => ({ text, field: undefined })), ...skip];
      const have = new Set((await rulesOfSource(ctx, s._id)).filter((r) => !r.deleted).map((r) => fold(r.text)));
      const fresh = rules.filter((r) => !have.has(fold(r.text)));
      for (const r of fresh) await ctx.db.insert('aiRules', { task: 'listing', ...r, on: true, sourceId: s._id, from: [] });
      if (s.notes !== undefined || s.skip) await ctx.db.patch(s._id, { notes: undefined, skip: undefined });
      sources += Number(fresh.length > 0);
      moved += fresh.length;
    }
    return { sources, rules: moved };
  },
});

/** The corrections worth a rule, in groups (lib/memory.ts `groupsOf`), each with the rules there are for it. */
export const toLearn = internalQuery({
  args: {},
  handler: async (ctx) => {
    const rules = await allRules(ctx);
    const out = [];
    for (const task of LEARNS) {
      const rows = await ctx.db
        .query('aiCorrections')
        .withIndex('by_changed', (q) => q.eq('task', task).eq('changed', true))
        .order('desc')
        .take(500);
      const fresh = rows.filter((r) => !r.learned).map((r) => ({ ...r, fields: r.fields.filter((f) => !TALLIED.includes(f.field)) }));
      for (const g of groupsOf(fresh.filter((r) => changedIn(r.fields)))) {
        const [source, place] = [g.sourceId && (await ctx.db.get(g.sourceId)), g.placeId && (await ctx.db.get(g.placeId))];
        const known = rules.filter((r) => r.task === task && (!r.sourceId || r.sourceId === g.sourceId) && (!r.placeId || r.placeId === g.placeId));
        out.push({
          ...{ task: task as string, sourceId: g.sourceId, placeId: g.placeId },
          where: source ? `the source "${source.name}"` : place ? `the Place "${place.name}"` : 'several sources',
          rows: g.rows.map(({ _id, title, fields, note }) => ({ _id, title, fields, note })),
          known: known.map((r) => ({ _id: r._id, text: r.text, own: !!r.by || !r.on || r.from.length === 0, deleted: !!r.deleted })),
        });
      }
    }
    return out;
  },
});

export const keepRules = internalMutation({
  args: {
    task: v.string(),
    ...scopeArgs,
    seen: v.array(v.id('aiCorrections')),
    rules: v.array(v.object({ text: v.string(), from: v.array(v.id('aiCorrections')), everywhere: v.boolean(), replaces: v.optional(v.id('aiRules')) })),
  },
  handler: async (ctx, { task, sourceId, placeId, seen, rules }) => {
    const rows = (await Promise.all(seen.map((id) => ctx.db.get(id)))).filter((c) => c !== null);
    for (const c of rows) await ctx.db.patch(c._id, { learned: true });
    for (const { text, from, everywhere, replaces } of rules) {
      const fields = rows.filter((c) => from.includes(c._id)).flatMap((c) => c.fields.filter((f) => f.was !== f.now).map((f) => f.field));
      const field = [...Map.groupBy(fields, (f) => f).values()].sort((a, b) => b.length - a.length)[0]?.[0];
      const old = replaces && (await ctx.db.get(replaces));
      // Read again here: an admin may have touched it while the model was writing. Then the new one stands beside it.
      if (old && !old.by && old.on && !old.deleted && old.from.length > 0) await ctx.db.patch(old._id, { text, field: field ?? old.field, from: [...new Set([...old.from, ...from])] });
      else await ctx.db.insert('aiRules', { task, text, on: true, field, from, ...(!everywhere && { sourceId, placeId }) });
    }
  },
});

/** Weekly (convex/crons.ts): new corrections become a few rules, active at once. A group that fails is tried again next week. */
export const learn = patient(
  'ai:learn',
  {},
  () => 'learn',
  async (ctx, _args, job): Promise<{ groups: number; rules: number }> => {
    const groups: FunctionReturnType<typeof internal.ai.toLearn> = await job.once('groups', () => ctx.runQuery(internal.ai.toLearn, {}));
    // Every answer first, then the writing: a run that has to wait again must not have written a rule already.
    const said = await settle(
      groups.map(({ task, where, rows, known }) =>
        claude('rules', RULES_PROMPT, rulesInput(task, where, rows, known), RULES_SCHEMA, { meter: job.meter }).catch((e) => {
          if (isLater(e)) throw e;
          if (!isPaused(e)) console.warn(`ai: no rules for ${task}, ${where}`, e);
          return null;
        }),
      ),
    );
    let made = 0;
    for (const [i, { task, sourceId, placeId, rows, known }] of groups.entries()) {
      if (!said[i]) continue;
      const rules = newRules(said[i], rows.length, known).map((r) => ({ ...r, from: r.from.map((n) => rows[n]._id), replaces: r.replaces === undefined ? undefined : known[r.replaces]._id }));
      await ctx.runMutation(internal.ai.keepRules, { task, sourceId, placeId, seen: rows.map((r) => r._id), rules });
      made += rules.length;
    }
    return { groups: groups.length, rules: made };
  },
);

// --- Admin: the page "KI" (docs/design/mockups/ai-admin.html) ---

const isTask = (task: string): task is Task => Object.hasOwn(ROUTES, task);
const TOPICS: readonly Topic[] = [...(Object.keys(ROUTES) as Task[]), ...JUDGED];
const checkTopic = (task: string) => {
  if (!(TOPICS as readonly string[]).includes(task)) throw new ConvexError('bad task');
};
const spent = (rows: Doc<'aiDays'>[]) => ({ calls: sum(rows, 'asks') - sum(rows, 'up'), up: sum(rows, 'up'), cost: sum(rows, 'cost') });
type Get = ReturnType<typeof cached>;

/** A source or Place as a row's lead: its name and picture (a source's is its Place's). */
async function whereOf(ctx: QueryCtx, get: Get, { sourceId, placeId }: Scope) {
  const source = await get(sourceId);
  const place = await get(source ? source.placeId : placeId);
  const image = place ? (await imageFor(ctx, place)).image : null;
  return {
    source: source && { _id: source._id, name: source.name, image },
    place: !source && place ? { _id: place._id, name: place.name, image } : null,
  };
}
const whoOf = async (get: Get, id: Id<'users'> | undefined, me: Id<'users'>) => (id ? { name: (await get(id))?.name ?? null, me: id === me } : null);

async function ruleOut(ctx: QueryCtx, get: Get, r: Doc<'aiRules'>, me: Id<'users'>) {
  return {
    ...{ _id: r._id, at: r._creationTime, task: r.task, text: r.text, on: r.on, field: r.field ?? null, category: r.category ?? null },
    learnedFrom: r.from.length, // 0: a person wrote it
    by: await whoOf(get, r.by, me), // who wrote it, or last changed a learned one; null: as it was learned, or moved from a source's old notes
    ...(await whereOf(ctx, get, r)),
  };
}

async function correctionOut(ctx: QueryCtx, get: Get, c: Doc<'aiCorrections'>, me: Id<'users'>) {
  return {
    ...{ _id: c._id, at: c.at, task: c.task, title: c.title, note: c.note ?? null },
    fields: c.fields.filter((f) => f.was !== f.now),
    by: await whoOf(get, c.by, me),
    ...(await whereOf(ctx, get, c)),
  };
}

/**
 * The page's list. Money is in micro-dollars (`currency`), never converted. Per task: `on` null = nothing to switch, no
 * ask is behind it yet; `last`: its last ten decisions, oldest first, true = left as the machine had it.
 */
export const overview = query({
  args: { now: v.number() },
  handler: async (ctx, { now }) => {
    await requireAdmin(ctx);
    const day = localDate(now, CITY_TZ);
    const [settings, rows] = await Promise.all([settingsOf(ctx), daysOf(ctx, `${day.slice(0, 7)}-01`, day)]);
    const mine = rows.filter((r) => r.day === day);
    return {
      ...{ currency: 'USD' as const, on: settings.on, cap: settings.cap, today: sum(mine, 'cost'), month: sum(rows, 'cost') },
      tasks: await Promise.all(
        TOPICS.map(async (task) => {
          const last = await ctx.db
            .query('aiCorrections')
            .withIndex('by_task', (q) => q.eq('task', task))
            .order('desc')
            .take(10);
          return { task: task as string, on: isTask(task) ? !settings.off.includes(task) : null, ...spent(mine.filter((r) => r.task === task)), last: last.reverse().map((c) => !c.changed) };
        }),
      ),
    };
  },
});

const DAYS = 30;
/** One task: its rules, the newest corrections, and 30 days (oldest first) of asks and decisions. A learned rule's day is its `at`. */
export const task = query({
  args: { task: v.string(), now: v.number() },
  handler: async (ctx, { task, now }) => {
    const { _id: me } = await requireAdmin(ctx);
    checkTopic(task);
    const w = wallClock(now, CITY_TZ);
    const start = (i: number, h: number) => fromWallClock(w.y, w.m, w.d - DAYS + 1 + i, h, CITY_TZ);
    const days = Array.from({ length: DAYS }, (_, i) => localDate(start(i, 12), CITY_TZ));
    const get = cached(ctx);
    const [settings, rules, corrections, asks, decided] = await Promise.all([
      settingsOf(ctx),
      allRules(ctx),
      ctx.db
        .query('aiCorrections')
        .withIndex('by_changed', (q) => q.eq('task', task).eq('changed', true))
        .order('desc')
        .take(20),
      ctx.db
        .query('aiDays')
        .withIndex('by_task', (q) => q.eq('task', task).gte('day', days[0]))
        .take(5000),
      // shortcut: counted from the rows; keep a day counter once a task has thousands of decisions a month
      ctx.db
        .query('aiCorrections')
        .withIndex('by_task', (q) => q.eq('task', task).gte('at', start(0, 0)))
        .take(5000),
    ]);
    const onDay = Map.groupBy(decided, (c) => localDate(c.at, CITY_TZ));
    return {
      ...{ task, currency: 'USD' as const, on: isTask(task) ? !settings.off.includes(task) : null, learns: (LEARNS as readonly string[]).includes(task) }, // learns: rules go along with its asks, so one can be written
      rules: await Promise.all(rules.filter((r) => r.task === task && !r.deleted).map((r) => ruleOut(ctx, get, r, me))),
      corrections: await Promise.all(corrections.map((c) => correctionOut(ctx, get, c, me))),
      days: days.map((day) => {
        const rows = onDay.get(day) ?? [];
        const changed = rows.filter((c) => c.changed).length;
        return { day, ...spent(asks.filter((r) => r.day === day)), kept: rows.length - changed, changed };
      }),
    };
  },
});

/** "Gelernt aus": one rule with the corrections it came from (those not deleted since). Null when it is gone. */
export const rule = query({
  args: { ruleId: v.id('aiRules') },
  handler: async (ctx, { ruleId }) => {
    const { _id: me } = await requireAdmin(ctx);
    const r = await ctx.db.get(ruleId);
    if (!r || r.deleted) return null;
    const get = cached(ctx);
    const from = (await Promise.all(r.from.map((id) => ctx.db.get(id)))).filter((c) => c !== null);
    return { ...(await ruleOut(ctx, get, r, me)), from: await Promise.all(from.map((c) => correctionOut(ctx, get, c, me))) };
  },
});

/** "Was sie hier gelernt hat": a source's own rules, of every task. Those that hold everywhere are on the KI page. */
export const sourceRules = query({
  args: { sourceId: v.id('sources') },
  handler: async (ctx, { sourceId }) => {
    const { _id: me } = await requireAdmin(ctx);
    const get = cached(ctx);
    return Promise.all((await rulesOfSource(ctx, sourceId)).filter((r) => !r.deleted).map((r) => ruleOut(ctx, get, r, me)));
  },
});

async function setSettings(ctx: MutationCtx, patch: Partial<Settings> & { optIn?: string[] }) {
  const row = await ctx.db.query('aiSettings').first();
  if (row) await ctx.db.patch(row._id, patch);
  else await ctx.db.insert('aiSettings', { ...DEFAULTS, ...patch });
}

/** "Tagesdeckel", in micro-dollars. */
export const setCap = mutation({
  args: { cap: v.number() },
  handler: async (ctx, { cap }) => {
    const user = await requireAdmin(ctx);
    if (!Number.isInteger(cap) || cap < 0 || cap > 1000 * DOLLAR) throw new ConvexError('bad daily cap');
    await setSettings(ctx, { cap });
    await audit(ctx, { user }, 'admin.ai.cap', { target: 'ai', detail: `$${cap / DOLLAR}` });
  },
});

/** The main switch, or one task's. */
export const setOn = mutation({
  args: { on: v.boolean(), task: v.optional(v.string()) },
  handler: async (ctx, { on, task }) => {
    const user = await requireAdmin(ctx);
    if (task !== undefined && !isTask(task)) throw new ConvexError('bad task');
    if (task === undefined) await setSettings(ctx, { on });
    else {
      const off = [...(await settingsOf(ctx)).off.filter((t) => t !== task), ...(on ? [] : [task])];
      await setSettings(ctx, { off, ...(OPT_IN.includes(task) && { optIn: OPT_IN.filter((t) => !off.includes(t)) }) });
    }
    await audit(ctx, { user }, on ? 'admin.ai.on' : 'admin.ai.off', { target: task ? `ai:${task}` : 'ai' });
  },
});

/**
 * A rule written by hand (no `ruleId`), or one changed: its words and where it holds, sent whole. At most one of the
 * three scopes; none = everywhere. A learned rule an admin changed is the admin's from then on. `task`: a new rule's; a
 * rule there is keeps its own.
 */
export const saveRule = mutation({
  args: { ruleId: v.optional(v.id('aiRules')), task: v.string(), text: v.string(), ...scopeArgs, category: v.optional(v.string()) },
  handler: async (ctx, { ruleId, task, sourceId, placeId, category, ...args }) => {
    const user = await requireAdmin(ctx);
    checkTopic(task);
    const words = text(args.text, 5, RULE_MAX, 'bad ai rule');
    if ([sourceId, placeId, category].filter(Boolean).length > 1 || (category && !(CATEGORY_KEYS as readonly string[]).includes(category))) throw new ConvexError('bad scope');
    if ((sourceId && !(await ctx.db.get(sourceId))) || (placeId && !(await ctx.db.get(placeId)))) throw new ConvexError('not found');
    const doc = { text: words, sourceId, placeId, category, by: user._id };
    const old = ruleId && (await liveRule(ctx, ruleId));
    const id = old ? (await ctx.db.patch(old._id, doc), old._id) : await ctx.db.insert('aiRules', { ...doc, task, on: true, from: [] });
    await audit(ctx, { user }, old ? 'admin.ai.rule.update' : 'admin.ai.rule.create', { target: id, detail: words });
    return id;
  },
});

async function liveRule(ctx: MutationCtx, ruleId: Id<'aiRules'>) {
  const r = await ctx.db.get(ruleId);
  if (!r || r.deleted) throw new ConvexError('not found');
  return r;
}

export const setRule = mutation({
  args: { ruleId: v.id('aiRules'), on: v.boolean() },
  handler: async (ctx, { ruleId, on }) => {
    const user = await requireAdmin(ctx);
    const r = await liveRule(ctx, ruleId);
    await ctx.db.patch(ruleId, { on });
    await audit(ctx, { user }, on ? 'admin.ai.rule.on' : 'admin.ai.rule.off', { target: ruleId, detail: r.text });
  },
});

/** Into the bin (convex/bin.ts), marked deleted. Gone for good, the row stays so: it keeps the next weekly run from learning the rule again. */
export const removeRule = mutation({
  args: { ruleId: v.id('aiRules') },
  handler: async (ctx, { ruleId }) => {
    const user = await requireAdmin(ctx);
    return binItem(ctx, { user, asAdmin: true }, 'aiRule', await liveRule(ctx, ruleId));
  },
});
