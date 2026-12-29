// Lists put together from our own data (docs/tech/GUIDES.md "Suggestions"): once a week code collects what qualifies for
// which theme, the model picks a few themes and writes title and intro, and an admin prunes and takes one over as an
// ordinary draft. Nothing here is ever published. The themes, the prompt and what of an answer counts: lib/guideIdeas.ts.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { ask } from './ai';
import { patient } from './batch';
import { dealsByPlace, eventsIn } from './feed';
import { makeDraft } from './guides';
import { audit, requireAdmin } from './lib/access';
import { settle } from './lib/batch';
import { cityBySlug } from './lib/city';
import { standingDeal } from './lib/deals';
import { candidatesOf, GUIDES_PROMPT, GUIDES_SCHEMA, guidesInput, hitsOf, MAX_OPEN, readIdeas, sureOf, thinOf, type Candidate, type Spot } from './lib/guideIdeas';
import { checkGuide, GUIDE_MIN_LIVE } from './lib/guides';
import { imageFor } from './lib/images';
import { publishedItem } from './lib/items';
import { note } from './lib/note';
import { isOverEvent } from './lib/plan';
import { isLater } from './lib/reader';
import { isPaused } from './lib/sourceProblem';
import { DAY } from './lib/time';

const AHEAD = 30 * DAY; // events further away are not what someone plans with a list
const ideas = (ctx: QueryCtx, cityId: Id<'cities'>) => ctx.db.query('guideIdeas').withIndex('by_city', (q) => q.eq('cityId', cityId));
const openIdeas = (ctx: QueryCtx, cityId: Id<'cities'>) =>
  ctx.db
    .query('guideIdeas')
    .withIndex('by_city', (q) => q.eq('cityId', cityId).eq('status', 'open'))
    .take(MAX_OPEN * 2);

/** The region as the themes see it. shortcut: its published places are read whole, as convex/hype.ts does; page past 2000. */
async function factsIn(ctx: QueryCtx, cityId: Id<'cities'>, now: number) {
  const [places, deals, series, events] = await Promise.all([
    ctx.db
      .query('places')
      .withIndex('by_city_status', (q) => q.eq('cityId', cityId).eq('status', 'published'))
      .take(2000),
    dealsByPlace(ctx),
    ctx.db
      .query('eventSeries')
      .withIndex('by_status', (q) => q.eq('status', 'active'))
      .take(1000),
    eventsIn(ctx, cityId, now, now + AHEAD, { long: false }),
  ]);
  const spots = places.map((p): Spot => ({ ...p, deal: standingDeal(deals.get(p._id) ?? [])?.title, series: series.find((s) => s.placeId === p._id && !s.review) }));
  // Several dates of one thing are one entry: its next one.
  const once = [...new Map([...events].reverse().map((e) => [e.seriesId ?? e.dates ?? e._id, e])).values()].reverse();
  return { spots, events: once, hits: hitsOf(spots, once) };
}

// --- Once a week ---

/**
 * What waits is looked at again first: an entry whose fact no longer holds goes, one that holds gets today's words, and a
 * suggestion with too little left goes too (its theme may come back).
 */
export const refresh = internalMutation({
  args: { cityId: v.id('cities') },
  handler: async (ctx, { cityId }) => {
    const { hits } = await factsIn(ctx, cityId, Date.now());
    for (const idea of await openIdeas(ctx, cityId)) {
      const now = hits.find((h) => h.key === idea.key)?.entries ?? [];
      const items = idea.items.flatMap((i) => {
        const e = now.find((x) => x.kind === i.kind && x.id === i.id);
        return e ? [{ kind: i.kind, id: i.id, fact: e.fact, from: e.from, out: i.out }] : [];
      });
      if (items.filter((i) => !i.out).length < GUIDE_MIN_LIVE) await ctx.db.delete(idea._id);
      else await ctx.db.patch(idea._id, { items });
    }
  },
});

export const material = internalQuery({
  args: { cityId: v.id('cities'), now: v.number() },
  handler: async (ctx, { cityId, now }) => {
    const decided = await ideas(ctx, cityId).take(500);
    const { spots, events, hits } = await factsIn(ctx, cityId, now);
    const guides = await ctx.db
      .query('guides')
      .withIndex('by_city_status', (q) => q.eq('cityId', cityId))
      .filter((q) => q.eq(q.field('binnedAt'), undefined))
      .take(200);
    return {
      room: MAX_OPEN - decided.filter((i) => i.status === 'open').length,
      themes: candidatesOf(hits, decided.map((i) => i.key)),
      ours: [...guides.map((g) => g.title), ...decided.map((i) => i.title)],
      known: [...spots.map((p) => p.name), ...events.map((e) => e.title)],
    };
  },
});

export const keep = internalMutation({
  args: { cityId: v.id('cities'), ideas: v.array(v.object({ key: v.string(), title: v.string(), intro: v.string(), reason: v.string(), items: v.array(v.any()) })) },
  handler: async (ctx, { cityId, ideas: made }) => {
    for (const idea of made) await ctx.db.insert('guideIdeas', { cityId, ...idea, status: 'open' });
  },
});

/** Mondays (convex/crons.ts), or by hand: `npx convex run guideIdeas:suggest '{"now":true}'`. Fills up to MAX_OPEN waiting ones. */
export const suggest = patient(
  'guideIdeas:suggest',
  {},
  () => 'guides',
  async (ctx, _args, job): Promise<string[]> => {
    const cityIds: Id<'cities'>[] = await job.once('cities', () => ctx.runQuery(internal.guideIdeas.cityIds, {}));
    // Every city's answer first, then the writing: a run that has to wait again must not have written one already.
    const answers = await settle(
      cityIds.map(async (cityId) => {
        const { room, themes, ours, known } = await job.once(`material:${cityId}`, async (): Promise<{ room: number; themes: Candidate[]; ours: string[]; known: string[] }> => {
          await ctx.runMutation(internal.guideIdeas.refresh, { cityId });
          return ctx.runQuery(internal.guideIdeas.material, { cityId, now: Date.now() });
        });
        if (room <= 0 || themes.length === 0) return [];
        const read = (said: unknown) => readIdeas(said, themes, known, room);
        try {
          // None picked is an answer; some picked and none of them usable is not.
          return read(await ask<{ guides?: unknown[] }>(ctx, 'guides', GUIDES_PROMPT, guidesInput(themes, ours, room), GUIDES_SCHEMA, { job, ok: (a) => a.guides?.length === 0 || read(a).length > 0 }));
        } catch (e) {
          if (isLater(e)) throw e;
          if (!isPaused(e)) console.warn('guideIdeas: none this week', e);
          return [];
        }
      }),
    );
    for (const [i, cityId] of cityIds.entries())
      if (answers[i].length > 0) await ctx.runMutation(internal.guideIdeas.keep, { cityId, ideas: answers[i].map(({ entries, ...idea }) => ({ ...idea, items: entries.map(({ kind, id, fact, from }) => ({ kind, id, fact, from })) })) });
    return answers.flat().map((g) => g.title);
  },
);

export const cityIds = internalQuery({ args: {}, handler: async (ctx) => (await ctx.db.query('cities').take(100)).map((c) => c._id) });

// --- Admin: "Vorschläge" on the page "Listen" ---

/** The entries one can still go to, those taken out too. */
async function entries(ctx: QueryCtx, idea: Doc<'guideIdeas'>, now: number) {
  const rows = await Promise.all(
    idea.items.map(async (i) => {
      const r = await publishedItem(ctx, i);
      return r && !(r.kind === 'event' && isOverEvent(r.event, now)) ? { ...i, r } : null;
    }),
  );
  return rows.filter((x) => x !== null);
}

/** What waits for a yes or no, and the themes we know too little for. */
export const list = query({
  args: { citySlug: v.string(), now: v.number() },
  handler: async (ctx, { citySlug, now }) => {
    await requireAdmin(ctx);
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return { ideas: [], thin: [] };
    const [open, all, { spots, hits }] = await Promise.all([openIdeas(ctx, city._id), ideas(ctx, city._id).take(500), factsIn(ctx, city._id, now)]);
    return {
      ideas: await Promise.all(
        open.map(async (idea) => {
          const items = (await entries(ctx, idea, now)).filter((i) => !i.out);
          return { _id: idea._id, title: idea.title, places: items.filter((i) => i.kind === 'place').length, events: items.filter((i) => i.kind === 'event').length };
        }),
      ),
      thin: thinOf(spots, hits, all.map((i) => i.key)).map(({ missing, ...t }) => ({
        ...t,
        // Whom to ask: by name, each opens that fact's own editor.
        missing: spots
          .filter((p) => missing.includes(p._id))
          .sort((a, b) => a.name.localeCompare(b.name, 'de'))
          .map((p) => ({ _id: p._id as Id<'places'>, name: p.name, categories: p.categories })),
      })),
    };
  },
});

export const get = query({
  args: { ideaId: v.string(), now: v.number() },
  handler: async (ctx, { ideaId, now }) => {
    await requireAdmin(ctx);
    const id = ctx.db.normalizeId('guideIdeas', ideaId);
    const idea = id && (await ctx.db.get(id));
    if (!idea || idea.status !== 'open') return null;
    const items = await entries(ctx, idea, now);
    return {
      ...{ _id: idea._id, title: idea.title, intro: idea.intro, reason: idea.reason, sure: sureOf(items.filter((i) => !i.out)) },
      items: await Promise.all(
        items.map(async ({ r, kind, id, fact, from, out }) => {
          const doc = r.kind === 'place' ? r.place : r.event;
          const { image } = await imageFor(ctx, doc, r.kind === 'event' ? r.place : null);
          return { kind, id, fact: fact ?? null, from, out: !!out, name: r.kind === 'place' ? r.place.name : r.event.title, categories: doc.categories, startsAt: r.kind === 'event' ? r.event.startsAt : null, image };
        }),
      ),
    };
  },
});

async function open(ctx: MutationCtx, ideaId: Id<'guideIdeas'>, status: Doc<'guideIdeas'>['status'] = 'open') {
  const user = await requireAdmin(ctx);
  const idea = await ctx.db.get(ideaId);
  if (idea?.status !== status) throw new ConvexError('not found');
  return { user, idea };
}

/** The × on an entry, and "Zurück". It becomes a lesson with "Entwurf übernehmen". */
export const setOut = mutation({
  args: { ideaId: v.id('guideIdeas'), id: v.string(), out: v.boolean() },
  handler: async (ctx, { ideaId, id, out }) => {
    const { idea } = await open(ctx, ideaId);
    await ctx.db.patch(ideaId, { items: idea.items.map((i) => (i.id === id ? { ...i, out: out || undefined } : i)) });
  },
});

/** "Entwurf übernehmen": an ordinary draft, each entry with its fact as the sentence why. Returns it, for the editor. */
export const take = mutation({
  args: { ideaId: v.id('guideIdeas') },
  handler: async (ctx, { ideaId }): Promise<Id<'guides'>> => {
    const { user, idea } = await open(ctx, ideaId);
    const all = await entries(ctx, idea, Date.now());
    const kept = all.filter((i) => !i.out);
    const guideId = await makeDraft(ctx, user, idea.cityId, checkGuide({ title: idea.title, intro: idea.intro, items: kept.map(({ kind, id, fact }) => ({ kind, id, why: fact })) }));
    await ctx.db.patch(ideaId, { status: 'taken', guideId });
    // What was taken out is the lesson; none = left as it was.
    const out = all.filter((i) => i.out).map(({ r }) => (r.kind === 'place' ? r.place.name : r.event.title));
    await note(ctx, { task: 'guides', by: user._id, title: idea.title, target: ideaId, fields: out.length ? [{ field: 'entries', was: out.join(', '), now: '' }] : [] });
    return guideId;
  },
});

/** "Verwerfen": this theme is not proposed again. */
export const dismiss = mutation({
  args: { ideaId: v.id('guideIdeas') },
  handler: async (ctx, { ideaId }) => {
    const { user, idea } = await open(ctx, ideaId);
    await ctx.db.patch(ideaId, { status: 'dismissed' });
    await note(ctx, { task: 'guides', by: user._id, title: idea.title, target: ideaId, fields: [{ field: 'list', was: idea.title, now: '' }] });
    await audit(ctx, { user }, 'guide.idea.dismiss', { target: ideaId, detail: idea.title });
  },
});

/** "Zurück" after it: it waits again, and the no was no lesson. */
export const reopen = mutation({
  args: { ideaId: v.id('guideIdeas') },
  handler: async (ctx, { ideaId }) => {
    const { user, idea } = await open(ctx, ideaId, 'dismissed');
    await ctx.db.patch(ideaId, { status: 'open' });
    const said = await ctx.db
      .query('aiCorrections')
      .withIndex('by_target', (q) => q.eq('target', ideaId).eq('task', 'guides'))
      .first();
    if (said) await ctx.db.delete(said._id);
    await audit(ctx, { user }, 'guide.idea.reopen', { target: ideaId, detail: idea.title });
  },
});
