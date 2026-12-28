// Descriptions and the model (docs/tech/DESCRIPTIONS.md): the translation written after every change of a description,
// the draft the venue form asks for, and opening hours read from pasted text. Prompts and checks: lib/describe.ts.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { ask, nextDay } from './ai';
import { patient } from './batch';
import { action, internalMutation, internalQuery, type MutationCtx, type QueryCtx } from './_generated/server';
import { requireUser, roleCovers } from './lib/access';
import { DRAFT_PROMPT, DRAFT_SCHEMA, draftInput, draftText, eventsOnlyFromText, HOURS_PROMPT, HOURS_SCHEMA, hoursFromText, TRANSLATE_PROMPT, TRANSLATE_SCHEMA, translation } from './lib/describe';
import { EVENTS_ONLY } from './lib/hours';
import { osmHoursOf } from './lib/maps';
import { hoursText } from './lib/memory';
import { wrote } from './lib/note';
import { hit } from './lib/rateLimit';
import { isLater } from './lib/reader';
import { isPaused } from './lib/sourceProblem';
import { HOUR } from './lib/time';
import { setting } from './schema';

const table = v.union(v.literal('events'), v.literal('places'), v.literal('eventSeries'));
type Table = 'events' | 'places' | 'eventSeries';
const lang = v.union(v.literal('de'), v.literal('en'));
const DRAFTS_PER_HOUR = 20;
const SERIES_DATES = 200; // as admin.hideItem: far more than the 8 weeks of dates a series has

async function load(ctx: QueryCtx, t: Table, id: string) {
  const docId = ctx.db.normalizeId(t, id);
  return docId ? ctx.db.get(docId) : null;
}

/** After a save that changed a description: write its translation again (the save already dropped the old one). */
export const translateLater = (ctx: MutationCtx, t: Table, id: string) => ctx.scheduler.runAfter(0, internal.descriptions.translate, { table: t, id, now: true });

export const text = internalQuery({
  args: { table, id: v.string() },
  handler: async (ctx, { table: t, id }) => (await load(ctx, t, id))?.description ?? null,
});

/** Stores the translation only while the description is still the text it was made from (a later save makes its own). */
export const store = internalMutation({
  args: { table, id: v.string(), text: v.string(), alt: v.object({ lang, text: v.string() }) },
  handler: async (ctx, { table: t, id, text, alt }) => {
    const doc = await load(ctx, t, id);
    if (!doc || doc.description !== text) return;
    await ctx.db.patch(doc._id, { descriptionAlt: alt });
    if (t !== 'eventSeries') return;
    // The dates a series writes (series.syncEvents) carry its text: one translation for all of them. Detached dates have their own.
    const dates = await ctx.db
      .query('events')
      .withIndex('by_series_occurrence', (q) => q.eq('seriesId', doc._id as Id<'eventSeries'>))
      .order('desc')
      .take(SERIES_DATES);
    await Promise.all(dates.filter((e) => !e.detached && e.description === text).map((e) => ctx.db.patch(e._id, { descriptionAlt: alt })));
  },
});

export const translate = patient(
  'descriptions:translate',
  { table, id: v.string() },
  ({ table: t, id }) => `translate:${t}:${id}`,
  async (ctx, { table: t, id }, job): Promise<void> => {
    const original: string | null = await job.once('text', () => ctx.runQuery(internal.descriptions.text, { table: t, id }));
    if (!original) return;
    let said: unknown;
    try {
      said = await ask(ctx, 'translate', TRANSLATE_PROMPT, original, TRANSLATE_SCHEMA, { job });
    } catch (e) {
      if (isLater(e)) throw e;
      // No key (dev, self-hosted without the model): no translation, the original shows. The cap or a switch: tomorrow.
      // Else: logged, the next save tries again.
      if (isPaused(e)) await ctx.scheduler.runAt(nextDay(), internal.descriptions.translate, { table: t, id });
      else if ((e as Error).message !== 'no key') console.warn('translate failed', t, id, (e as Error).message);
      return;
    }
    const alt = translation(said, original);
    if (alt) await ctx.runMutation(internal.descriptions.store, { table: t, id, text: original, alt });
  },
);

/**
 * Managers of any active venue and admins; each counts against the hourly drafts (admins don't). `placeId`: the Place the
 * text is for; back comes its id when this account runs it, so its own words and corrections go along with no one else's.
 */
export const allowDraft = internalMutation({
  args: { placeId: v.optional(v.string()) },
  handler: async (ctx, { placeId }): Promise<Id<'places'> | undefined> => {
    const user = await requireUser(ctx, true);
    const id = placeId ? ctx.db.normalizeId('places', placeId) : null;
    const place = id ? ((await ctx.db.get(id)) ?? undefined) : undefined;
    if (user.isAdmin) return place?._id;
    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .take(50);
    const organizers = await Promise.all(memberships.filter((m) => roleCovers(m.role, 'manager')).map((m) => ctx.db.get(m.organizerId)));
    if (!organizers.some((o) => o?.status === 'active')) throw new ConvexError('forbidden');
    await hit(ctx, 'draft:' + user._id, DRAFTS_PER_HOUR, HOUR);
    return place && memberships.some((m) => m.organizerId === place.organizerId && roleCovers(m.role, 'manager')) ? place._id : undefined;
  },
});

/** What the model just wrote into a form, until the form is saved (lib/note.ts). */
export const keepWritten = internalMutation({
  args: { task: v.union(v.literal('draft'), v.literal('hours')), title: v.string(), text: v.string(), of: v.optional(v.string()) },
  handler: async (ctx, { task, title, text, of }) => wrote(ctx, (await requireUser(ctx, true))._id, task, title, text, of),
});

// Someone waits for the answer: the cap or a switch says so in its own words, everything else is `code`.
function failed(e: unknown, what: string, code: string): ConvexError<string> {
  if (isPaused(e)) return new ConvexError((e as Error).message);
  if ((e as Error).message !== 'no key') console.warn(`${what} failed`, (e as Error).message);
  return new ConvexError(code);
}

/** "Entwurf schreiben" in the event and place forms: a short text from the form's facts, never more than they say. */
export const draft = action({
  args: {
    kind: v.union(v.literal('event'), v.literal('place')),
    title: v.string(),
    categories: v.array(v.string()),
    placeName: v.optional(v.string()),
    startsAt: v.optional(v.number()),
    program: v.optional(v.array(v.string())),
    isFree: v.optional(v.boolean()),
    priceMin: v.optional(v.number()),
    priceMax: v.optional(v.number()),
    ageMin: v.optional(v.number()),
    setting: v.optional(setting),
    current: v.optional(v.string()),
    // "Text anpassen": how to rewrite `current`, and what the author wants the model to know.
    change: v.optional(v.union(v.literal('shorter'), v.literal('longer'), v.literal('precise'), v.literal('reword'))),
    note: v.optional(v.string()),
    placeId: v.optional(v.string()), // whose text it is: its own words go along (docs/tech/MANAGE.md "So kennen wir dich")
    lang,
  },
  handler: async (ctx, { placeId, ...args }): Promise<{ text: string }> => {
    const own = await ctx.runMutation(internal.descriptions.allowDraft, { placeId });
    const said = await ask(ctx, 'draft', DRAFT_PROMPT, draftInput(args), DRAFT_SCHEMA, { placeId: own ?? undefined }).catch((e) => Promise.reject(failed(e, 'draft', 'no draft')));
    const text = draftText(said);
    if (!text) throw new ConvexError('no draft');
    await ctx.runMutation(internal.descriptions.keepWritten, { task: 'draft', title: args.title, text });
    return { text };
  },
});

/** "Aus Text übernehmen" in the hours editor: the week read from pasted text (or that it opens for events only), for the form to fill in (nothing is saved here). */
export const hours = action({
  args: { text: v.string() },
  handler: async (ctx, { text }): Promise<{ week: ({ from: number; to: number }[] | null)[]; eventsOnly?: true }> => {
    const input = text.trim().slice(0, 2000);
    if (input.length < 4) throw new ConvexError('no hours');
    await ctx.runMutation(internal.descriptions.allowDraft, {});
    const said = await ask(ctx, 'hours', HOURS_PROMPT, input, HOURS_SCHEMA).catch((e) => Promise.reject(failed(e, 'hours', 'no hours')));
    if (eventsOnlyFromText(said)) {
      await ctx.runMutation(internal.descriptions.keepWritten, { task: 'hours', title: '', text: hoursText(EVENTS_ONLY), of: input.slice(0, 120) });
      return { week: EVENTS_ONLY.week.map(() => null), eventsOnly: true };
    }
    const week = hoursFromText(said);
    if (!week) throw new ConvexError('no hours');
    const unset = week.flatMap((d, i) => (d ? [] : [i]));
    await ctx.runMutation(internal.descriptions.keepWritten, { task: 'hours', title: '', text: osmHoursOf(week.map((d) => d ?? []), unset), of: input.slice(0, 120) });
    return { week };
  },
});
