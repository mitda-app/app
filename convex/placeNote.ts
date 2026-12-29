// "Aufnehmen mit Notiz" (docs/tech/AI.md "Notes"; owner, 2026-12-29): an admin takes a found place in and says what else is
// to be done. The place goes live at once; the model turns the note into changes of its facts and into rules it keeps,
// applied as the admin's own. What it did waits over the Eingang until they saw it. The prompt and the checks: lib/placeNote.ts.
import { ConvexError, v, type Infer } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, mutation, query, type MutationCtx } from './_generated/server';
import { adminPatchPlace } from './admin';
import { ask } from './ai';
import { audit, requireAdmin } from './lib/access';
import { pageText } from './lib/extract';
import { NOTE_MAX, PLACE_FACTS } from './lib/facts';
import { pageHtml } from './lib/fetchChecked';
import { text } from './lib/manage';
import { factText } from './lib/memory';
import { NOTE_PROMPT, NOTE_SCHEMA, noteDone, noteInput, noteWhole } from './lib/placeNote';
import { fold } from './lib/search';
import { errorParts, isPaused } from './lib/sourceProblem';
import { placeNote, spotFix } from './schema';

const fresh = (said: string, by: Id<'users'>): Infer<typeof placeNote> => ({ text: text(said, 2, NOTE_MAX, 'bad place note'), by, at: Date.now(), state: 'running', did: [], undone: [], rules: [] });

/** Called by "Aufnehmen" (convex/finds.ts `decide`), once the place is there. */
export async function startNote(ctx: MutationCtx, findId: Id<'finds'>, said: string, by: Id<'users'>) {
  const note = fresh(said, by);
  await ctx.db.patch(findId, { note });
  await ctx.scheduler.runAfter(0, internal.placeNote.run, { findId, at: note.at });
}

/** `at`: the note this run is for; one written again meanwhile is another run's. */
const mine = (f: Doc<'finds'> | null, at: number) => (f?.placeId && f.note?.at === at && f.note.state === 'running' ? { placeId: f.placeId, note: f.note } : null);

export const load = internalQuery({
  args: { findId: v.id('finds'), at: v.number() },
  handler: async (ctx, { findId, at }) => {
    const m = mine(await ctx.db.get(findId), at);
    const p = m && (await ctx.db.get(m.placeId));
    if (!p) return null;
    const shown = PLACE_FACTS.filter((f) => f !== 'pin' && f !== 'picture');
    return { text: m.note.text, placeId: p._id, website: p.website ?? null, place: Object.fromEntries(shown.map((f) => [f, factText(f, p)])) };
  },
});

export const run = internalAction({
  args: { findId: v.id('finds'), at: v.number() },
  handler: async (ctx, { findId, at }): Promise<void> => {
    try {
      const got: { text: string; placeId: Id<'places'>; website: string | null; place: Record<string, string> } | null = await ctx.runQuery(internal.placeNote.load, { findId, at });
      if (!got) throw new Error('place gone');
      // Its own words, for a description. A site that does not answer: the note and what we have must do.
      const html = got.website ? (await pageHtml(got.website))?.html : null;
      const site = html ? pageText(html) : '';
      const said = await ask(ctx, 'note', NOTE_PROMPT, noteInput(got.text, got.place, site), NOTE_SCHEMA, { placeId: got.placeId, ok: (a) => noteWhole(noteDone(a, site)) });
      const done = noteDone(said, site);
      if (!done) throw new Error('ai unreadable');
      await ctx.runMutation(internal.placeNote.apply, { findId, at, ...done });
    } catch (e) {
      if (!isPaused(e)) console.warn('placeNote: not carried out', findId, e);
      await ctx.runMutation(internal.placeNote.failed, { findId, at, error: isPaused(e) ? errorParts(e).code : 'ai failed' });
    }
  },
});

/** All of it or nothing, as the admin's own change. */
export const apply = internalMutation({
  args: {
    ...{ findId: v.id('finds'), at: v.number(), patch: v.object(spotFix) },
    ...{ rules: v.array(v.object({ task: v.string(), text: v.string() })), did: v.array(v.string()), undone: v.array(v.string()), left: v.optional(v.string()) },
  },
  handler: async (ctx, { findId, at, patch, rules, did, undone, left }) => {
    const m = mine(await ctx.db.get(findId), at);
    if (!m) return;
    const user = await ctx.db.get(m.note.by);
    if (!user?.isAdmin) throw new ConvexError('forbidden');
    if (Object.keys(patch).length > 0) await adminPatchPlace(ctx, user, { placeId: m.placeId, ...patch });
    for (const { task, text: words } of rules) {
      const same = (await ctx.db.query('aiRules').withIndex('by_task', (q) => q.eq('task', task)).take(500)).some((r) => r.on && !r.deleted && !r.sourceId && !r.placeId && !r.category && fold(r.text) === fold(words));
      if (same) continue;
      const id = await ctx.db.insert('aiRules', { task, text: words, on: true, from: [], by: user._id });
      await audit(ctx, { user }, 'admin.ai.rule.create', { target: id, detail: words });
    }
    await ctx.db.patch(findId, { note: { ...m.note, state: 'done', did, undone, rules: rules.map((r) => r.text), left } });
  },
});

export const failed = internalMutation({
  args: { findId: v.id('finds'), at: v.number(), error: v.string() },
  handler: async (ctx, { findId, at, error }) => {
    const f = await ctx.db.get(findId);
    if (f?.note?.at === at) await ctx.db.patch(findId, { note: { ...f.note, state: 'failed', error } });
  },
});

/** The admin's own notes they have not put away yet, newest first. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireAdmin(ctx);
    const rows = await ctx.db
      .query('finds')
      .withIndex('by_note', (q) => q.eq('note.by', user._id))
      .order('desc')
      .take(20);
    return Promise.all(
      rows.map(async (f) => {
        const { by: _, ...note } = f.note!;
        return { _id: f._id, placeId: f.placeId ?? null, name: (f.placeId && (await ctx.db.get(f.placeId))?.name) || f.spot?.name || '', ...note };
      }),
    );
  },
});

const ownNote = async (ctx: MutationCtx, findId: Id<'finds'>) => {
  const user = await requireAdmin(ctx);
  const f = await ctx.db.get(findId);
  return f?.note?.by === user._id ? { user, note: f.note, placeId: f.placeId } : null;
};

/** Seen: it leaves the list. What it changed stays in the place's Verlauf, its rules on the page KI. */
export const seen = mutation({
  args: { findIds: v.array(v.id('finds')) },
  handler: async (ctx, { findIds }) => {
    for (const id of findIds.slice(0, 20)) if (await ownNote(ctx, id)) await ctx.db.patch(id, { note: undefined });
  },
});

/** The same note again, or a changed one: after one that failed, or did not do all of it. */
export const again = mutation({
  args: { findId: v.id('finds'), text: v.string() },
  handler: async (ctx, { findId, text: said }) => {
    const own = await ownNote(ctx, findId);
    if (!own?.placeId) throw new ConvexError('not found');
    await startNote(ctx, findId, said, own.user._id);
  },
});
