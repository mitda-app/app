// "Text zum Posten" (docs/tech/MANAGE.md "A text to post"): an event as a post, a story sentence and a WhatsApp line in the
// Place's own voice. The model gets the event's facts and what we know about the Place, nothing else; code checks every
// number, time and day against the event (lib/post.ts) and words the price itself. For the Place's people only.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { action, internalMutation, internalQuery, mutation, query, type QueryCtx } from './_generated/server';
import { ask } from './ai';
import { gateManager, membershipOf, optionalUser, roleCovers } from './lib/access';
import { dealAgeMin } from './lib/age';
import { dealAt, publicDeal } from './lib/deals';
import { imageFor } from './lib/images';
import { note } from './lib/note';
import { POST_KINDS, POST_PROMPT, POST_SCHEMA, postFacts, postTexts, priceLine, STYLE_PROMPT, STYLE_SCHEMA, swapWord, type PostTexts, type Style } from './lib/post';
import { learnWord, wordKey } from './lib/profile';
import { hit } from './lib/rateLimit';
import { sha } from './lib/reader';
import { errorParts, isPaused } from './lib/sourceProblem';
import { CITY_TZ, HOUR } from './lib/time';
import { keptLines, learnLine } from './profile';

const PER_HOUR = 30;
const kind = v.union(v.literal('post'), v.literal('story'), v.literal('whatsapp'));
const style = v.union(v.literal(''), v.literal('k'), v.literal('l'), v.literal('kl'));

/** An event with what its texts are made of, for its venue's people: manager and up, else 'forbidden'. */
async function load(ctx: QueryCtx, eventId: string) {
  const id = ctx.db.normalizeId('events', eventId);
  const event = id && (await ctx.db.get(id));
  if (!event?.organizerId) throw new ConvexError('forbidden');
  const access = await gateManager(ctx, event.organizerId);
  const place = event.placeId ? await ctx.db.get(event.placeId) : null;
  const own = place?.organizerId === event.organizerId ? place : null; // another Place's words are never told
  const at = place ? await dealAt(ctx, place._id, event.startsAt, CITY_TZ) : null;
  const deal = at && !at.brand ? publicDeal(at).tiers[0] : undefined;
  const ageMin = at ? dealAgeMin(at) : undefined; // a post is for everyone: alcohol says its age (docs/tech/AGE.md)
  return { ...access, event, place, own, deal: deal ? { minGroupSize: deal.minGroupSize, perk: ageMin === undefined ? deal.perk : `${deal.perk} (ab ${ageMin})` } : null };
}

const rowOf = (ctx: QueryCtx, eventId: Id<'events'>) =>
  ctx.db
    .query('postTexts')
    .withIndex('by_event', (q) => q.eq('eventId', eventId))
    .first();

/** Whether this viewer may post for an event, and what the sheet shows around the texts. Null for everyone else: the page asks it for each. */
export const forEvent = query({
  args: { eventId: v.string() },
  handler: async (ctx, { eventId }) => {
    const user = await optionalUser(ctx);
    const id = ctx.db.normalizeId('events', eventId);
    const e = id && (await ctx.db.get(id));
    if (!user || !e?.organizerId || e.status !== 'published') return null;
    const m = await membershipOf(ctx, user._id, e.organizerId);
    if (!user.isAdmin && !(m && roleCovers(m.role, 'manager'))) return null;
    const place = e.placeId ? await ctx.db.get(e.placeId) : null;
    const own = place?.organizerId === e.organizerId ? place : null;
    const [kept, { image }, deal] = await Promise.all([own ? keptLines(ctx, own._id) : [], imageFor(ctx, e, place), place ? dealAt(ctx, place._id, e.startsAt, CITY_TZ) : null]);
    const tier = deal && publicDeal(deal).tiers[0];
    return {
      ...{ eventId: e._id, title: e.title, startsAt: e.startsAt, categories: e.categories, placeId: own?._id ?? null, placeName: place?.name ?? null, image },
      deal: tier ? { minGroupSize: tier.minGroupSize, perk: tier.perk } : null,
      price: priceLine({ isFree: e.isFree, priceMin: e.priceMin, priceMax: e.priceMax }),
      // Asked once: a line its people threw out is an answer too.
      askVoice: !!own && !kept.some((k) => k.key.startsWith('voice:')),
      known: kept.filter((k) => !k.deleted).map((k) => ({ key: k.key, text: k.own ? k.text : null })),
    };
  },
});

export const toWrite = internalQuery({
  args: { eventId: v.string(), now: v.number() },
  handler: async (ctx, { eventId, now }) => {
    const { event: e, place, own, deal, asAdmin, user } = await load(ctx, eventId);
    const row = await rowOf(ctx, e._id);
    const facts = postFacts({ ...e, program: e.program ?? [], place: place?.name, deal }, now);
    return { eventId: e._id, placeId: own?._id, facts, row: row && { hash: row.hash, texts: row.texts }, limit: asAdmin ? null : user._id };
  },
});

export const allow = internalMutation({ args: { userId: v.id('users') }, handler: async (ctx, { userId }) => hit(ctx, 'post:' + userId, PER_HOUR, HOUR) });

const said = v.object({ post: v.string(), story: v.string(), whatsapp: v.string() });
export const keep = internalMutation({
  args: { eventId: v.id('events'), placeId: v.optional(v.id('places')), hash: v.string(), texts: v.record(v.string(), said) },
  handler: async (ctx, { eventId, placeId, hash, texts }) => {
    const row = await rowOf(ctx, eventId);
    if (row) await ctx.db.patch(row._id, { hash, placeId, texts: { ...(row.hash === hash ? row.texts : {}), ...texts } });
    else await ctx.db.insert('postTexts', { eventId, placeId, hash, texts });
  },
});

/**
 * The texts of an event per chips. The first ask writes the three plain ones; the first chip has all its variants written
 * at once, so every later tap is there already. A variant that says what the event does not is left out: its chip goes.
 */
export const write = action({
  args: { eventId: v.string(), styled: v.optional(v.boolean()) },
  handler: async (ctx, { eventId, styled }): Promise<Partial<Record<Style, PostTexts>>> => {
    const job = await ctx.runQuery(internal.posts.toWrite, { eventId, now: Date.now() });
    const { facts, placeId } = job;
    const hash = await sha(facts);
    let texts: Partial<Record<Style, PostTexts>> = job.row?.hash === hash ? job.row.texts : {};
    if (texts[''] && (!styled || texts.k || texts.l || texts.kl)) return texts;
    if (job.limit) await ctx.runMutation(internal.posts.allow, { userId: job.limit });
    const failed = (e: unknown) => {
      if (isPaused(e)) return new ConvexError(errorParts(e).code);
      console.warn('posts: not written', e);
      return new ConvexError('no post');
    };
    if (!texts['']) {
      const answer = await ask(ctx, 'post', POST_PROMPT, facts, POST_SCHEMA, { placeId, ok: (a) => !!postTexts(a, facts) }).catch((e) => Promise.reject(failed(e)));
      const base = postTexts(answer, facts);
      if (!base) throw new ConvexError('no post');
      texts = { '': base };
    }
    if (styled) {
      const current = POST_KINDS.map((k) => `${k}: ${texts['']![k]}`).join('\n');
      const three = (a: { short?: unknown; loose?: unknown; both?: unknown }) => ({ k: postTexts(a?.short, facts), l: postTexts(a?.loose, facts), kl: postTexts(a?.both, facts) });
      const answer = await ask<{ short?: unknown; loose?: unknown; both?: unknown }>(ctx, 'post', STYLE_PROMPT, `${facts}\n\nCURRENT:\n${current}`, STYLE_SCHEMA, { placeId, ok: (a) => Object.values(three(a)).every(Boolean) }).catch((e) => Promise.reject(failed(e)));
      texts = { ...texts, ...Object.fromEntries(Object.entries(three(answer)).filter(([, x]) => x)) };
    }
    await ctx.runMutation(internal.posts.keep, { eventId: job.eventId, placeId, hash, texts: texts as Record<string, PostTexts> });
    return texts;
  },
});

/** "Text anpassen": their words stand from now on. One name swapped for their own is learned, and swapped in the event's other texts too. */
export const edit = mutation({
  args: { eventId: v.string(), style, kind, text: v.string() },
  handler: async (ctx, { eventId, style, kind, text }): Promise<{ texts: Partial<Record<Style, PostTexts>>; word: { was: string; now: string } | null }> => {
    const { event, own, user } = await load(ctx, eventId);
    const row = await rowOf(ctx, event._id);
    const was = row?.texts[style]?.[kind];
    const now = text.trim().slice(0, 1000);
    if (!row || was === undefined || !now) throw new ConvexError('not found');
    const word = learnWord(was, now);
    const swapped = word ? Object.fromEntries(Object.entries(row.texts).map(([k, t]) => [k, Object.fromEntries(Object.entries(t).map(([x, s]) => [x, swapWord(s, word)])) as PostTexts])) : row.texts;
    const texts = { ...swapped, [style]: { ...swapped[style], [kind]: now } };
    await ctx.db.patch(row._id, { texts });
    if (own) {
      await note(ctx, { task: 'post', by: user._id, title: event.title, target: `${event._id}:${kind}`, placeId: own._id, fields: [{ field: kind, was, now }] });
      if (word) await learnLine(ctx, own._id, wordKey(word));
    }
    return { texts, word };
  },
});

const SHORT_OF = 5; // the last texts that went out
const SHORT_MIN = 3; // of them with "Kürzer": they like it short

/** A text went out (copied or shared). `story`: the sentence for the sticker (convex/card.tsx). Three short ones teach us that. */
export const used = mutation({
  args: { eventId: v.string(), style, story: v.optional(v.string()) },
  handler: async (ctx, { eventId, style, story }) => {
    const { event, own } = await load(ctx, eventId);
    const row = await rowOf(ctx, event._id);
    if (!row) return;
    const line = story?.trim().slice(0, 140);
    await ctx.db.patch(row._id, { used: { short: style.includes('k'), at: Date.now(), ...(line ? { story: line } : row.used?.story && { story: row.used.story }) } });
    if (!own) return;
    const rows = await ctx.db
      .query('postTexts')
      .withIndex('by_place', (q) => q.eq('placeId', own._id))
      .order('desc')
      .take(200);
    const last = rows.filter((r) => r.used).sort((a, b) => b.used!.at - a.used!.at).slice(0, SHORT_OF);
    if (last.filter((r) => r.used!.short).length >= SHORT_MIN) await learnLine(ctx, own._id, 'short');
  },
});

/** The sentence the Place put on its story, for the sticker (convex/card.tsx `story`). */
export const storyLine = internalQuery({
  args: { eventId: v.string() },
  handler: async (ctx, { eventId }) => {
    const id = ctx.db.normalizeId('events', eventId);
    return (id && (await rowOf(ctx, id))?.used?.story) ?? null;
  },
});
