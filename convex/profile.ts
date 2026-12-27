// "So kennen wir dich" on the Place tab (docs/tech/MANAGE.md): the few things our suggestions go by. Code reads what the
// programme and the counts say (lib/profile.ts); what its people taught us is kept in the model's memory (`aiRules`, task
// 'profile', docs/tech/AI.md), so it goes along with every text written for this Place and with no other's. Its people see
// and change only their own Place's lines; the admins' rules never show here.
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { linesOfPlace } from './ai';
import { audit, gateManager } from './lib/access';
import { text } from './lib/manage';
import { PROFILE, RULE_MAX } from './lib/memory';
import { linesOf, LINES_MIN, quietDay, QUIET_WEEKS, sentenceOf, weekly, wordOf, type Counted, type Kept, type Line } from './lib/profile';
import { activated, counted } from './lib/redeem';
import { CITY_TZ, DAY, nightOf } from './lib/time';

/** A Place for its own people: manager and up of its venue (admins act as them), else 'forbidden'. */
export async function gatePlace(ctx: QueryCtx, placeId: string) {
  const id = ctx.db.normalizeId('places', placeId);
  const place = id && (await ctx.db.get(id));
  if (!place?.organizerId) throw new ConvexError('forbidden');
  return { ...(await gateManager(ctx, place.organizerId)), place };
}

const keptOf = async (ctx: QueryCtx, placeId: Id<'places'>): Promise<(Kept & { _id: Id<'aiRules'> })[]> =>
  (await linesOfPlace(ctx, placeId)).flatMap((r) => (r.key ? [{ _id: r._id, key: r.key, text: r.text, own: !!r.by, deleted: !!r.deleted }] : []));
/** What is stored about a Place, for the tips and the texts. */
export const keptLines = keptOf;

const kindOf = (key: string) => (/^(voice|address|size):/.exec(key)?.[1] ?? key);
const COUNTS = 5000;

/**
 * What comes through mitda per night at a Place, for the last eight weeks: groups that redeemed, scans of its sign, views
 * of its link page. Day counts without anyone in them (NUMBERS.md). Groups count only while a deal runs every open day:
 * with a deal on Thursdays alone, every other day would look quiet.
 */
export async function countsOf(ctx: QueryCtx, place: Doc<'places'>, now: number) {
  const today = nightOf(now, CITY_TZ);
  const from = nightOf(now - QUIET_WEEKS * 7 * DAY, CITY_TZ);
  const [groups, scans, hits, deals, firstScan, firstHit] = await Promise.all([
    ctx.db.query('redemptions').withIndex('by_organizer', (q) => q.eq('organizerId', place.organizerId!).gt('_creationTime', now - (QUIET_WEEKS * 7 + 1) * DAY)).take(COUNTS),
    ctx.db.query('signScans').withIndex('by_place_day', (q) => q.eq('placeId', place._id).gte('day', from)).take(COUNTS),
    ctx.db.query('pageHits').withIndex('by_place_day', (q) => q.eq('placeId', place._id).gte('day', from)).take(COUNTS),
    ctx.db.query('deals').withIndex('by_place_status', (q) => q.eq('placeId', place._id)).take(50),
    ctx.db.query('signScans').withIndex('by_place_day', (q) => q.eq('placeId', place._id)).first(),
    ctx.db.query('pageHits').withIndex('by_place_day', (q) => q.eq('placeId', place._id)).first(),
  ]);
  const mine = groups.filter((r) => r.placeId === place._id && counted(r));
  const always = deals.some((d) => d.validWeekdays.length === 0 && d._creationTime < now - QUIET_WEEKS * 7 * DAY && d.status === 'active');
  const rows: Counted[] = [...(always ? mine.map((r) => ({ day: r.day, count: 1 })) : []), ...scans, ...hits.filter((h) => h.what === 'view')];
  const firstDeal = always ? deals.map((d) => nightOf(d._creationTime, CITY_TZ)).sort()[0] : undefined;
  const since = [firstScan?.day, firstHit?.day, firstDeal].filter((d) => d !== undefined).sort()[0] ?? null;
  const open = place.hours && !place.hours.unset?.length ? place.hours.week.map((d) => d.length > 0) : [];
  return { quiet: quietDay(rows, open, since, today), deals, groups: mine.filter(activated), always };
}

/** What code reads about a Place right now. */
async function foundOf(ctx: QueryCtx, place: Doc<'places'>, now: number): Promise<Line[]> {
  const [{ quiet }, events] = await Promise.all([
    countsOf(ctx, place, now),
    ctx.db
      .query('events')
      .withIndex('by_place_start', (q) => q.eq('placeId', place._id).gte('startsAt', now - 200 * DAY).lt('startsAt', now))
      .order('desc')
      .take(300),
  ]);
  const shown = events.filter((e) => e.status === 'published' && !e.review);
  return [...weekly(shown, now, CITY_TZ).slice(0, 2), ...(quiet ? [{ key: `quiet:${quiet.weekday}` }] : [])];
}

/** The block's lines, each with what the picture of a quiet day needs. Empty below three, until its people touched one. */
export const lines = query({
  args: { placeId: v.string(), now: v.number() },
  handler: async (ctx, { placeId, now }) => {
    const { place } = await gatePlace(ctx, placeId);
    const [found, kept, { quiet }] = [await foundOf(ctx, place, now), await keptOf(ctx, place._id), await countsOf(ctx, place, now)];
    const all = linesOf(found, kept);
    return { bars: quiet?.bars ?? null, lines: all.length >= LINES_MIN || kept.some((k) => k.own || k.deleted) ? all : [] };
  },
});

/** Something learned: replaces what was learned about the same thing, never what its people wrote or threw out. */
export async function learnLine(ctx: MutationCtx, placeId: Id<'places'>, key: string) {
  const same = (await keptOf(ctx, placeId)).filter((k) => kindOf(k.key) === kindOf(key));
  if (same.some((k) => k.own || k.deleted || k.key === key)) return;
  const row = { key, text: sentenceOf(key) };
  if (same[0]) await ctx.db.patch(same[0]._id, row);
  else await ctx.db.insert('aiRules', { ...row, task: PROFILE, on: true, placeId, from: [] });
}

/** A word thrown out: the edits it was learned from must not go on teaching it (lib/memory.ts `memoryFor`). */
async function forgetWord(ctx: MutationCtx, placeId: Id<'places'>, key: string) {
  const word = wordOf(key);
  if (!word) return;
  const edits = await ctx.db
    .query('aiCorrections')
    .withIndex('by_place', (q) => q.eq('placeId', placeId).eq('changed', true))
    .take(500);
  for (const e of edits) if (e.task === 'post' && e.fields.some((f) => f.was.includes(word[0]) && f.now.includes(word[1]))) await ctx.db.patch(e._id, { changed: false });
}

/** Texts written before a line changed no longer fit it. */
export async function dropTexts(ctx: MutationCtx, placeId: Id<'places'>) {
  const rows = await ctx.db
    .query('postTexts')
    .withIndex('by_place', (q) => q.eq('placeId', placeId))
    .take(200);
  await Promise.all(rows.map((r) => ctx.db.patch(r._id, { texts: {} })));
}

/** "Wie klingst du?", asked once before the first text. */
export const setVoice = mutation({
  args: { placeId: v.string(), voice: v.union(v.literal('knapp'), v.literal('herzlich'), v.literal('frech')) },
  handler: async (ctx, { placeId, voice }) => {
    const { place } = await gatePlace(ctx, placeId);
    await learnLine(ctx, place._id, `voice:${voice}`);
    await dropTexts(ctx, place._id);
  },
});

/** "So ist es wirklich" (`text`), "Vergessen" (null), or back to what we thought (`undo`). Only a line about this Place. */
export const save = mutation({
  args: { placeId: v.string(), key: v.string(), text: v.union(v.string(), v.null()), undo: v.optional(v.boolean()) },
  handler: async (ctx, { placeId, key, text: raw, undo }) => {
    const access = await gatePlace(ctx, placeId);
    const { user, place } = access;
    if (!/^(voice|address|short|week|quiet|word|size)(:.{1,80})?$/u.test(key)) throw new ConvexError('not found');
    const old = (await keptOf(ctx, place._id)).find((k) => k.key === key);
    const words = raw === null ? sentenceOf(key) : text(raw, 3, RULE_MAX - 40, 'bad line');
    const learned = !!sentenceOf(key); // code finds the others again by itself, so taking one back needs no row
    if (undo && !learned) {
      if (old) await ctx.db.delete(old._id);
    } else {
      const row = undo ? { text: sentenceOf(key), by: undefined, deleted: undefined, binnedAt: undefined } : { text: words, by: user._id, deleted: raw === null || undefined };
      // Taking a line back revives a rule an admin put in the bin: it leaves the bin, or the purge marks it deleted again.
      if (undo && old) for (const b of await ctx.db.query('bin').withIndex('by_item', (q) => q.eq('itemId', old._id)).take(5)) await ctx.db.delete(b._id);
      if (old) await ctx.db.patch(old._id, row);
      else await ctx.db.insert('aiRules', { ...row, key, task: PROFILE, on: true, placeId: place._id, from: [] });
    }
    if (raw === null && !undo) await forgetWord(ctx, place._id, key);
    await dropTexts(ctx, place._id);
    await audit(ctx, access, 'place.profile', { organizerId: place.organizerId, target: place._id, detail: raw === null ? `- ${key}` : words });
  },
});
