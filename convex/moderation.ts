// Moderation (docs/tech/AI.md "Moderation"): the model looks at public texts and pictures and flags what a person should
// look at. It never publishes, removes, declines or blocks anything: an invitation waits for an admin with or without its
// word, and a Place's live text or picture stays live until an admin decides. Off until an admin turns it on (`OPT_IN` in
// lib/aiCost.ts): the privacy text on the website must name it first. What may be sent is lib/moderation.ts `Parts`.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, mutation, type ActionCtx, type MutationCtx, type QueryCtx } from './_generated/server';
import { ask, metered, settingsOf } from './ai';
import { orNone, verdictOut, withRules } from './judge';
import { audit, requireAdmin } from './lib/access';
import { stopOf } from './lib/aiCost';
import type { cached } from './lib/cache';
import { claimKey, clearClaim } from './lib/inbox';
import { imagePart } from './lib/instagram';
import { checkReason } from './lib/manage';
import { dealParts, eventParts, invitationParts, LOOK_SCHEMA, lookInput, PICTURE_PROMPT, placeParts, readLook, takeContacts, TEXT_PROMPT, together, type Look, type Parts, type Subject } from './lib/moderation';
import { note } from './lib/note';
import { claude, sha } from './lib/reader';
import { isPaused } from './lib/sourceProblem';
import { post, threadFor } from './lib/thread';
import { imageDoc } from './manage';
import { look as lookV } from './schema';
import { forgetWorth, settleWorth, worthSoon } from './worth';

const TABLES = { gathering: 'gatherings', event: 'events', series: 'eventSeries', deal: 'deals', place: 'places' } as const;
type Part = 'text' | 'picture';
type Thing = { [K in Subject]: { kind: K; doc: Doc<(typeof TABLES)[K]> } }[Subject];

async function thingOf(ctx: QueryCtx, kind: Subject, targetId: string): Promise<Thing | null> {
  const id = ctx.db.normalizeId(TABLES[kind], targetId);
  const doc = id && (await ctx.db.get(id));
  return doc && ({ kind, doc } as Thing);
}

/** Public, or on its way there: an invitation that asked, a Place's item that is live or waits for review. Nothing else is ever looked at. */
function isOut({ kind, doc }: Thing, now: number) {
  if (kind === 'gathering') return doc.publish === 'asked' && doc.status === 'open' && doc.startsAt > now;
  if (doc.binnedAt) return false; // in the bin (convex/bin.ts): off every surface
  if (kind === 'place') return doc.status === 'published' || !!doc.pendingChange;
  if (doc.review) return doc.review === 'pending';
  if (kind === 'event') return doc.status === 'published' && (doc.endsAt ?? doc.startsAt) > now;
  return doc.status === 'active' || (kind === 'deal' && doc.status === 'paused');
}

function partsOf({ kind, doc }: Thing): Parts | null {
  if (kind === 'gathering') return invitationParts(doc);
  if (kind === 'place') return placeParts(doc);
  return kind === 'deal' ? dealParts(doc) : eventParts(doc);
}
/** Its own picture (never a source's or a stock photo's); `id` once we hold the file. */
function pictureOf({ kind, doc }: Thing) {
  if ((kind !== 'event' && kind !== 'place') || doc.imageHidden || doc.imageCredit) return null;
  const key = doc.imageId ?? doc.imageUrl;
  return key ? { key: String(key), id: doc.imageId ?? doc.imageCopyId } : null;
}
/** What `moderations.of` holds: which version of the text or picture this is; null without one. */
async function versionOf(x: Thing, part: Part) {
  const parts = part === 'text' ? partsOf(x) : null;
  return part === 'picture' ? (pictureOf(x)?.key ?? null) : parts && sha(JSON.stringify(parts));
}

const rowsOf = (ctx: QueryCtx, targetId: string, part?: Part) =>
  ctx.db
    .query('moderations')
    .withIndex('by_target', (q) => (part ? q.eq('targetId', targetId).eq('part', part) : q.eq('targetId', targetId)))
    .take(10);

/** Its verdicts go with it, at once: an invitation taken back or called off, an account deleted. `run` sweeps up the rest within the hour. */
export async function forget(ctx: MutationCtx, targetId: string) {
  for (const r of await rowsOf(ctx, targetId)) await ctx.db.delete(r._id);
  await forgetWorth(ctx, targetId);
}

const TITLE = { gathering: 'Einladung', text: 'Text von einem Place', picture: 'Bild von einem Place' };
/**
 * A person has decided (`kept`: it may stay as it is): the row goes, and what is learned is the kind of problem alone.
 * Never the text, its title or the admin's reason: a guest's words must not outlive the invitation or be told with
 * another person's ask. A clean one that is turned down says nothing: the no may have been about anything.
 */
async function close(ctx: MutationCtx, r: Doc<'moderations'>, kept: boolean, by: Id<'users'>) {
  await ctx.db.delete(r._id);
  await clearClaim(ctx, claimKey('review', r._id));
  if (!r.look?.sure || (r.look.kinds.length === 0 && !kept)) return;
  const was = r.look.kinds[0] ?? 'none';
  const x = await thingOf(ctx, r.kind, r.targetId);
  const placeId = x?.kind === 'place' ? x.doc._id : x && x.kind !== 'gathering' ? x.doc.placeId : undefined;
  await note(ctx, { task: 'moderation', by, title: r.kind === 'gathering' ? TITLE.gathering : TITLE[r.part], fields: [{ field: 'flag', was, now: kept ? 'none' : was }], placeId });
}
/** For the decisions made elsewhere (admin.ts `decide`, `hideItem`; gatherings `reviewPublish`): what they mean for the text's verdict. */
export async function settle(ctx: MutationCtx, targetId: string, kept: boolean, by: Id<'users'>) {
  for (const r of await rowsOf(ctx, targetId, 'text')) await close(ctx, r, kept, by);
  await settleWorth(ctx, targetId, kept, by); // and "Lohnt sich das?" (convex/worth.ts)
}

/**
 * Call after a save of a Place's thing, `before` as it was (null: new). A new text or picture of a venue's is looked at
 * right away; an admin's is not, and settles what was flagged. Nothing is queued while the task is off.
 */
export async function lookAt(ctx: MutationCtx, by: { asAdmin: false } | { asAdmin: boolean; userId: Id<'users'> }, kind: Exclude<Subject, 'gathering'>, before: Doc<'events' | 'eventSeries' | 'deals' | 'places'> | null, targetId: string) {
  const now = Date.now();
  const after = await thingOf(ctx, kind, targetId);
  const old = before && ({ kind, doc: before } as Thing);
  const was = old && isOut(old, now) ? old : null;
  const is = after && isOut(after, now) ? after : null;
  const off = stopOf(await settingsOf(ctx), 0, 'moderation') === 'ai off'; // the switch alone: `ai.stop` also reads the day's bill, which every ask writes
  let news = false;
  for (const part of ['text', 'picture'] as const) {
    const [a, b] = [was && (await versionOf(was, part)), is && (await versionOf(is, part))];
    if (a === b) continue;
    for (const r of await rowsOf(ctx, targetId, part)) await (by.asAdmin && 'userId' in by ? close(ctx, r, false, by.userId) : ctx.db.delete(r._id));
    if (!b || by.asAdmin || off) continue;
    await ctx.db.insert('moderations', { kind, targetId, part, of: b, waiting: true });
    news = true;
  }
  if (news) await ctx.scheduler.runAfter(0, internal.moderation.run, { kind, targetId });
  // What waits for our yes also gets "Lohnt sich das?", whatever the moderation does.
  if (kind !== 'place' && is && 'review' in is.doc && is.doc.review === 'pending') await worthSoon(ctx, kind, targetId);
}
/** An invitation now instead of at the next hour. It needs no more than this: `todo` goes by its state. */
export const lookSoon = async (ctx: MutationCtx, targetId: Id<'gatherings'>) => {
  await ctx.scheduler.runAfter(0, internal.moderation.run, { kind: 'gathering', targetId });
  await worthSoon(ctx, 'gathering', targetId);
};

// --- Looking ---

const MAX = 200;
type Todo = { kind: Subject; targetId: string; part: Part; of: string; placeId?: Id<'places'>; parts?: Parts; home?: string; file?: Id<'_storage'> };

type Waiting = { kind: Subject; targetId: string; part: Part };
/** Everything that may wait for a look. */
async function waiting(ctx: QueryCtx, now: number): Promise<Waiting[]> {
  const asked = await ctx.db
    .query('gatherings')
    .withIndex('by_publish', (q) => q.eq('publish', 'asked').gt('startsAt', now))
    .take(MAX);
  const queue = await ctx.db
    .query('moderations')
    .withIndex('by_waiting', (q) => q.eq('waiting', true))
    .take(MAX);
  return [...asked.map((g) => ({ kind: 'gathering' as const, targetId: g._id, part: 'text' as const })), ...queue];
}

/** What nobody looked at yet: invitations that wait for us, and Places' things in the queue (only the one thing with `kind` and `targetId`). */
export const todo = internalQuery({
  args: { kind: v.optional(v.string()), targetId: v.optional(v.string()), now: v.number() },
  handler: async (ctx, { kind: only, targetId, now }): Promise<Todo[]> => {
    const one = async (id: string): Promise<Waiting[]> => (only === 'gathering' ? [{ kind: only, targetId: id, part: 'text' }] : (await rowsOf(ctx, id)).filter((r) => r.waiting));
    const out: Todo[] = [];
    for (const { kind, targetId: id, part } of only && targetId ? await one(targetId) : await waiting(ctx, now)) {
      const x = await thingOf(ctx, kind, id);
      const of = x && isOut(x, now) ? await versionOf(x, part) : null;
      if (!x || !of || (kind === 'gathering' && (await rowsOf(ctx, id, part)).some((r) => r.of === of))) continue;
      if (part === 'picture') {
        const file = pictureOf(x)?.id; // a link is looked at once we hold its copy (convex/mirror.ts)
        if (file) out.push({ kind, targetId: id, part, of, file, placeId: placeIdOf(x) });
      } else {
        const home = x.kind === 'gathering' && x.doc.where.kind === 'home' ? (x.doc.where.address ?? '') : undefined;
        out.push({ kind, targetId: id, part, of, parts: partsOf(x)!, home, placeId: placeIdOf(x) });
      }
    }
    return out;
  },
});
const placeIdOf = (x: Thing) => (x.kind === 'gathering' ? undefined : x.kind === 'place' ? x.doc._id : x.doc.placeId);

/** One thing, one ask: nobody's words go along with another's. */
async function judge(ctx: ActionCtx, x: Todo): Promise<Look> {
  const at = { placeId: x.placeId };
  if (x.part === 'picture') {
    const file = await ctx.storage.get(x.file!);
    const image = file ? imagePart(new Uint8Array(await file.arrayBuffer()), file.type) : [];
    if (image.length === 0) throw new Error('no picture');
    const { rules } = await ctx.runQuery(internal.ai.recall, { task: 'moderation', ...at });
    const said = await claude('moderation', [PICTURE_PROMPT, rules].filter(Boolean).join('\n\n'), image, LOOK_SCHEMA, { meter: metered(ctx), ok: (a) => !!readLook(a, {}) }).catch(orNone);
    return readLook(said, {}) ?? { kinds: [], marks: [] };
  }
  // A guest's number is code's to find, and is not sent. A Place's own is its business.
  const { parts, found } = x.kind === 'gathering' ? takeContacts(x.parts!, x.home) : { parts: x.parts!, found: [] };
  const said = await ask(ctx, 'moderation', TEXT_PROMPT, lookInput(x.kind, parts), LOOK_SCHEMA, { ...at, ok: (a) => !!readLook(a, parts) }).catch(orNone);
  return together(found, readLook(said, parts));
}

export const keep = internalMutation({
  args: { kind: v.string(), targetId: v.string(), part: v.union(v.literal('text'), v.literal('picture')), of: v.string(), look: lookV },
  handler: async (ctx, { kind, targetId, part, of, look }) => {
    // Read again here: it may have been changed, decided or taken back while the model was looking.
    const x = await thingOf(ctx, kind as Subject, targetId);
    if (!x || !isOut(x, Date.now()) || (await versionOf(x, part)) !== of) return;
    const rows = await rowsOf(ctx, targetId, part);
    if (x.kind !== 'gathering' && !rows.some((r) => r.waiting)) return;
    for (const r of rows) await ctx.db.delete(r._id);
    // An invitation's card shows a clean word too, and the row says it was looked at. A Place's clean thing needs none.
    if (x.kind === 'gathering' || look.kinds.length > 0) await ctx.db.insert('moderations', { kind: x.kind, targetId, part, of, look });
  },
});

/** Rows whose thing is gone, over, taken back or no longer out: nobody has to decide about them any more. */
export const sweep = internalMutation({
  args: {},
  handler: async (ctx) => {
    // shortcut: the table holds only what waits for a person or the model, so it stays small; page it past 500
    for (const r of await ctx.db.query('moderations').take(500)) {
      const x = await thingOf(ctx, r.kind, r.targetId);
      if (!x || !isOut(x, Date.now()) || (await versionOf(x, r.part)) !== r.of) await ctx.db.delete(r._id);
    }
  },
});

/** After a save (`kind` and `targetId`), and hourly for what the cap or a busy model left (convex/crons.ts). Off, over the cap or failing: everything goes on as without it. */
export const run = internalAction({
  args: { kind: v.optional(v.string()), targetId: v.optional(v.string()) },
  handler: async (ctx, { kind, targetId }): Promise<number> => {
    if (!targetId) await ctx.runMutation(internal.moderation.sweep, {});
    let done = 0;
    try {
      await metered(ctx).may('moderation'); // switched off is off, for code's part too
      for (const x of await ctx.runQuery(internal.moderation.todo, { kind, targetId, now: Date.now() })) {
        try {
          const { rule, ...said } = await judge(ctx, x);
          const [ruled] = await withRules(ctx, 'moderation', [{ rule }]);
          await ctx.runMutation(internal.moderation.keep, { kind: x.kind, targetId: x.targetId, part: x.part, of: x.of, look: { ...said, rule: ruled?.rule, at: Date.now() } });
          done++;
        } catch (e) {
          if (isPaused(e)) throw e;
          console.warn(`moderation: ${x.kind} not looked at this hour`, e); // never its words
        }
      }
    } catch (e) {
      if (!isPaused(e)) throw e;
    }
    return done;
  },
});

// --- What the inbox shows (convex/inbox.ts) ---

type Get = ReturnType<typeof cached>;
export async function lookOut(get: Get, r: Doc<'moderations'>) {
  const verdict = await verdictOut(get, r.look);
  return verdict && { ...verdict, kinds: r.look!.kinds, marks: r.look!.marks };
}
/** The word on an invitation that waits, if it is about the words that stand there now. */
export async function lookOfGathering(ctx: QueryCtx, get: Get, g: Doc<'gatherings'>) {
  const of = await versionOf({ kind: 'gathering', doc: g }, 'text');
  const r = (await rowsOf(ctx, g._id, 'text')).find((x) => x.of === of);
  return r ? lookOut(get, r) : null;
}

/** The same for the host's own data export (convex/myData.ts), while it is kept. */
export async function lookFor(ctx: QueryCtx, gatheringId: Id<'gatherings'>) {
  const look = (await rowsOf(ctx, gatheringId, 'text'))[0]?.look;
  return look && { Art: look.kinds, Stellen: look.marks, Grund: look.why };
}

/**
 * The Places' flagged things. `waits`: its thing waits for review anyway and the flag is about its text, so it is shown
 * on that card; the others are cards of their own.
 */
export async function flagged(ctx: QueryCtx, now: number) {
  const rows = await ctx.db
    .query('moderations')
    .withIndex('by_waiting', (q) => q.eq('waiting', undefined))
    .take(MAX);
  const out = [];
  for (const r of rows) {
    if (r.kind === 'gathering' || !r.look?.kinds.length) continue;
    const x = await thingOf(ctx, r.kind, r.targetId);
    if (!x || x.kind === 'gathering' || !isOut(x, now)) continue;
    const pending = x.kind === 'place' ? x.doc.pendingChange?.description !== undefined : x.doc.review === 'pending';
    const file = r.part === 'picture' ? pictureOf(x)?.id : undefined;
    const placeId = placeIdOf(x);
    const place = x.kind === 'place' ? x.doc : placeId ? await ctx.db.get(placeId) : null;
    out.push({
      ...{ row: r, waits: pending && r.part === 'text', live: !pending, organizerId: x.kind === 'deal' ? place?.organizerId : x.doc.organizerId },
      ...{ title: x.kind === 'place' ? x.doc.name : x.doc.title, placeName: place?.name ?? null, startsAt: x.kind === 'event' ? x.doc.startsAt : null },
      ...{ parts: r.part === 'text' ? partsOf(x) : null, image: file ? await ctx.storage.getUrl(file) : null },
    });
  }
  return out;
}

async function open(ctx: MutationCtx, id: Id<'moderations'>) {
  const r = await ctx.db.get(id);
  if (!r?.look || r.kind === 'gathering') throw new ConvexError('not pending'); // an invitation is decided by `reviewPublish`
  return r;
}

/** "Freigeben" on a flagged thing of a Place: it stays as it is. Its text out: `inbox.pull`. */
export const pass = mutation({
  args: { id: v.id('moderations') },
  handler: async (ctx, { id }) => {
    const user = await requireAdmin(ctx);
    const r = await open(ctx, id);
    await close(ctx, r, true, user._id);
    await audit(ctx, { user }, 'admin.moderation.pass', { target: r.targetId, detail: `${r.part}: ${r.look!.kinds.join(', ')}` });
  },
});

/** "Rausnehmen" on a picture: only the picture goes, the Place hears why, and keeps its level (it is rarely bad will). */
export const dropPicture = mutation({
  args: { id: v.id('moderations'), reason: v.string() },
  handler: async (ctx, { id, reason }) => {
    const user = await requireAdmin(ctx);
    const body = checkReason(reason);
    if (!body) throw new ConvexError('bad reason');
    const r = await open(ctx, id);
    const x = await thingOf(ctx, r.kind, r.targetId);
    if (r.part !== 'picture' || !x || (x.kind !== 'event' && x.kind !== 'place') || (await versionOf(x, 'picture')) !== r.of) throw new ConvexError('not pending');
    await ctx.db.patch(x.doc._id, await imageDoc(ctx, {}, x.doc));
    await close(ctx, r, false, user._id);
    const title = x.kind === 'place' ? x.doc.name : x.doc.title;
    const { organizerId } = x.doc;
    if (organizerId) await post(ctx, await threadFor(ctx, { organizerId }), { from: 'admin', userId: user._id, body, about: { kind: x.kind, id: r.targetId, title } });
    await audit(ctx, { user }, `admin.${x.kind}.dropPicture`, { organizerId, target: r.targetId, detail: body });
  },
});
