// Announcements (docs/tech/ANNOUNCEMENTS.md): admin editor, the push at the start, the public query. Rules: lib/announce.ts.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, mutation, query, type QueryCtx } from './_generated/server';
import { ask, askLater, nextDay } from './ai';
import { audit, authUserId, requireAdmin } from './lib/access';
import { binItem } from './lib/bin';
import { byRank, checkAnnouncement, checkEn, fitsAccount, fitsVersion, inLang, isLive, pushCopy, sourceOf, targetOf, TRANSLATE_PROMPT, TRANSLATE_SCHEMA, VENUE_ROOT } from './lib/announce';
import { cityBySlug, requireCity } from './lib/city';
import { textFixes } from './lib/memory';
import { note } from './lib/note';
import { pushTo } from './lib/notify';
import { pushTooYoung } from './lib/social';

const PUSH_BATCH = 500; // accounts (for venues: seats in a team) read per mutation of the fan-out
const LIST_CAP = 100;
const COUNT_CAP = 1000;

const audience = v.union(v.literal('guests'), v.literal('venues'));
const texts = { title: v.string(), body: v.optional(v.string()), button: v.optional(v.string()), url: v.optional(v.string()) };
const countdown = v.object({ to: v.number(), style: v.union(v.literal('number'), v.literal('sticker')), after: v.optional(v.object(texts)) });

// What the editor sends, for `save` and for the test push.
const fieldArgs = {
  audience,
  art: v.string(),
  minVersion: v.optional(v.string()),
  belowVersion: v.optional(v.string()),
  account: v.optional(v.union(v.literal('yes'), v.literal('no'))),
  ...texts,
  countdown: v.optional(countdown),
  startsAt: v.number(),
  endsAt: v.number(),
  closable: v.boolean(),
  push: v.boolean(),
};
const said = { title: v.string(), body: v.optional(v.string()), button: v.optional(v.string()) };

/** The event, place or list a link leads to, by name, for the editor; `gone` when it is no longer there to open. */
async function targetAt(ctx: QueryCtx, url: string | undefined) {
  const t = targetOf(url);
  if (!t) return null;
  if (t.kind === 'guide') {
    const g = await ctx.db.query('guides').withIndex('by_slug', (q) => q.eq('slug', t.id)).first();
    return { kind: t.kind, name: g?.title ?? null, startsAt: null, gone: g?.status !== 'published' };
  }
  const id = ctx.db.normalizeId(t.kind === 'event' ? 'events' : 'places', t.id);
  const doc = id ? await ctx.db.get(id) : null;
  if (!doc) return { kind: t.kind, name: null, startsAt: null, gone: true };
  return 'title' in doc ? { kind: t.kind, name: doc.title, startsAt: doc.startsAt as number | null, gone: doc.status !== 'published' } : { kind: t.kind, name: doc.name, startsAt: null, gone: doc.status !== 'published' };
}

/** Where a push leads: only paths inside the app (src/utils/push.ts); a web link or a venue's own page opens where the card is. */
const pushUrl = (a: { audience: string; url?: string }) => (a.url?.startsWith('/') && !a.url.startsWith(VENUE_ROOT) ? a.url : a.audience === 'venues' ? '/manage' : '/');

const isMember = async (ctx: QueryCtx, userId: Id<'users'>) => !!(await ctx.db.query('memberships').withIndex('by_user', (q) => q.eq('userId', userId)).first());

/**
 * Whether an account is in the announcement's audience: its region (one without a stored region counts for the first,
 * as for the Drop), and for guests not known to be under 16 (docs/tech/AGE.md rule 8). For venues only their members
 * are asked about (`membersOf`).
 */
const reaches = (a: Pick<Doc<'announcements'>, 'audience' | 'cityId'>, user: Doc<'users'>, first: Id<'cities'> | undefined, now: number) =>
  (!a.cityId || (user.cityId ?? first) === a.cityId) && (a.audience === 'venues' || !pushTooYoung(user, now));

/** The accounts behind these seats, each once over all batches: a seat stands for its account only when it is that account's first. */
async function membersOf(ctx: QueryCtx, seats: Doc<'memberships'>[]) {
  const users = await Promise.all(
    seats.map(async (seat) => {
      const first = await ctx.db.query('memberships').withIndex('by_user', (q) => q.eq('userId', seat.userId)).first();
      return first?._id === seat._id ? ctx.db.get(seat.userId) : null;
    }),
  );
  return users.filter((u) => u !== null);
}

// --- Admin ---

export const adminList = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    // shortcut: the newest 100, sorted in memory; a few a month keeps that small for years
    const all = (await ctx.db.query('announcements').order('desc').take(LIST_CAP)).filter((a) => !a.binnedAt);
    return all
      .sort((a, b) => b.startsAt - a.startsAt)
      .map(({ _id, title, art, audience, status, startsAt, endsAt, push, pushedAt }) => ({ _id, title, art, audience, status, startsAt, endsAt, push, pushedAt: pushedAt ?? null }));
  },
});

export const adminGet = query({
  args: { id: v.id('announcements') },
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    const a = await ctx.db.get(id);
    if (!a || a.binnedAt) return null;
    const { cityId, en, ...rest } = a;
    const [target, afterTarget] = await Promise.all([targetAt(ctx, a.url), targetAt(ctx, a.countdown?.after?.url)]);
    return { ...rest, citySlug: cityId ? ((await ctx.db.get(cityId))?.slug ?? null) : null, en: en?.of === sourceOf(a) ? en : null, target, afterTarget };
  },
});

/** How many accounts the push would go to now (who has the kind switched off or no phone is not known here). An admin's line only. */
export const reach = query({
  args: { audience, citySlug: v.optional(v.string()), now: v.number() },
  handler: async (ctx, { citySlug, now, ...a }) => {
    await requireAdmin(ctx);
    const [first, city] = await Promise.all([ctx.db.query('cities').first(), citySlug ? cityBySlug(ctx, citySlug) : null]);
    // shortcut: one read of up to COUNT_CAP accounts or seats; count in the fan-out's batches once there are more
    const users = a.audience === 'venues' ? await membersOf(ctx, await ctx.db.query('memberships').take(COUNT_CAP)) : await ctx.db.query('users').take(COUNT_CAP);
    return users.filter((u) => reaches({ ...a, cityId: city?._id }, u, first?._id, now)).length;
  },
});

export const save = mutation({
  args: {
    id: v.optional(v.id('announcements')),
    citySlug: v.optional(v.string()), // none: every region
    ...fieldArgs,
    status: v.union(v.literal('draft'), v.literal('published')),
    // The English as the admin wrote it, whole (every text the German has). Left out: what is there stays while the German is unchanged, else the model translates.
    en: v.optional(v.object({ ...said, after: v.optional(v.object(said)) })),
  },
  handler: async (ctx, { id, citySlug, status, en: own, ...input }) => {
    const user = await requireAdmin(ctx);
    const fields = checkAnnouncement(input);
    if (typeof fields === 'string') throw new ConvexError(fields);
    const cityId = citySlug ? (await requireCity(ctx, citySlug))._id : undefined;
    const old = id ? await ctx.db.get(id) : null;
    if (id && (!old || old.binnedAt)) throw new ConvexError('not found'); // binned: back only through the bin
    // The English stands while the German is the text it was made from; else the model writes it again.
    const written = own ? checkEn(own, fields) : undefined;
    if (written === null) throw new ConvexError('bad english');
    const en = written ?? (old?.en?.of === sourceOf(fields) ? old.en : undefined);
    // `replace`: a field cleared in the editor (no body, no countdown) must go, which `patch` would keep.
    const doc = { ...fields, cityId, status, en, pushedAt: old?.pushedAt };
    const savedId = old ? (await ctx.db.replace(old._id, doc), old._id) : await ctx.db.insert('announcements', doc);
    if (!en) await ctx.scheduler.runAfter(0, internal.announcements.translate, { id: savedId });
    // The model's English changed, or gone out as it was.
    if (en && old?.en?.ai && old.en.of === en.of && (written || status === 'published')) await note(ctx, { task: 'translate', by: user._id, title: fields.title, target: savedId, fields: textFixes(old.en, en) });
    // The push waits for the start. A start moved later leaves the old job to find nothing due; one moved earlier sends first and the old one finds it sent.
    if (status === 'published' && fields.push && !doc.pushedAt) await ctx.scheduler.runAt(Math.max(fields.startsAt, Date.now()), internal.announcements.send, { id: savedId, cursor: null });
    await audit(ctx, { user }, old ? 'announcement.update' : 'announcement.create', { target: savedId, detail: `${status}: ${fields.title}` });
    return savedId;
  },
});

/** "An mich": the push of what is in the editor, to the admin's own phones only, whatever their switches say. Stores nothing. */
export const test = mutation({
  args: fieldArgs,
  handler: async (ctx, input) => {
    const user = await requireAdmin(ctx);
    const fields = checkAnnouncement(input);
    if (typeof fields === 'string') throw new ConvexError(fields);
    const copy = pushCopy(fields, Date.now(), 'de');
    await pushTo(ctx, [user._id], 'news.out', copy, pushUrl(fields), { kind: 'default', mail: false });
  },
});

/** Into the bin (convex/bin.ts): a draft until it comes back or goes for good. */
export const remove = mutation({
  args: { id: v.id('announcements') },
  handler: async (ctx, { id }) => {
    const user = await requireAdmin(ctx);
    const a = await ctx.db.get(id);
    if (!a || a.binnedAt) return;
    return binItem(ctx, { user, asAdmin: true }, 'announcement', a);
  },
});

// --- English ---

export const source = internalQuery({
  args: { id: v.id('announcements') },
  handler: async (ctx, { id }) => {
    const a = await ctx.db.get(id);
    return a && a.en?.of !== sourceOf(a) ? { title: a.title, body: a.body, button: a.button, countdown: a.countdown } : null;
  },
});

/** Stores the model's English only while the German is still the text it was made from. */
export const storeEn = internalMutation({
  args: { id: v.id('announcements'), en: v.any() },
  returns: v.null(),
  handler: async (ctx, { id, en }) => {
    const a = await ctx.db.get(id);
    if (a && sourceOf(a) === en.of) await ctx.db.patch(id, { en: { ...en, ai: true } });
    return null;
  },
});

/** Scheduled by `save` when the German changed. Without a key (dev) or on a failure the German shows; the next save tries again. */
export const translate = internalAction({
  args: { id: v.id('announcements') },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const a = await ctx.runQuery(internal.announcements.source, { id });
    if (!a) return null;
    const again = () => ctx.scheduler.runAt(nextDay(), internal.announcements.translate, { id });
    const said = await askLater(`announcement translate ${id}`, again, ask(ctx, 'translate', TRANSLATE_PROMPT, sourceOf(a), TRANSLATE_SCHEMA));
    const en = checkEn(said, a);
    if (en) await ctx.runMutation(internal.announcements.storeEn, { id, en });
    return null;
  },
});

// --- Push ---

/**
 * The push, once, at the start: a batch of accounts (for venues of seats) per run, each scheduling the next (a mutation may page once).
 * `pushedAt` is set with the first batch, in the same transaction, so a second job for the same announcement stops.
 * Guests get it as the kind "Neues von mitda" (they can switch it off); venues as what has no switch.
 */
export const send = internalMutation({
  args: { id: v.id('announcements'), cursor: v.union(v.string(), v.null()) },
  returns: v.null(),
  handler: async (ctx, { id, cursor }) => {
    const now = Date.now();
    const a = await ctx.db.get(id);
    if (!a || !a.push || !isLive(a, now) || (cursor === null && a.pushedAt)) return null;
    if (cursor === null) await ctx.db.patch(id, { pushedAt: now });
    const first = (await ctx.db.query('cities').first())?._id;
    const batch = { cursor, numItems: PUSH_BATCH };
    const seats = a.audience === 'venues' ? await ctx.db.query('memberships').paginate(batch) : null;
    const guests = seats ? null : await ctx.db.query('users').paginate(batch);
    const users = seats ? await membersOf(ctx, seats.page) : guests!.page;
    const { isDone, continueCursor } = (seats ?? guests)!;
    const [de, en] = [pushCopy(a, now, 'de'), pushCopy(inLang(a, 'en'), now, 'en')];
    await pushTo(ctx, users.filter((u) => reaches(a, u, first, now)).map((u) => u._id), 'news.out', { title: de.title, body: de.body, titleEn: en.title, bodyEn: en.body }, pushUrl(a), a.audience === 'venues' ? { kind: 'default' } : {});
    if (!isDone) await ctx.scheduler.runAfter(0, internal.announcements.send, { id, cursor: continueCursor });
    return null;
  },
});

// --- Public ---

/**
 * What is on for this reader, the one to show first (lib/announce.ts `byRank`): the app shows the first one it has not
 * closed. `now`: the client's clock, rounded (queries can't use Date.now() without losing caching). Venue announcements
 * only reach accounts with a venue.
 */
export const current = query({
  args: { audience, citySlug: v.string(), version: v.optional(v.string()), now: v.number(), lang: v.optional(v.string()) },
  handler: async (ctx, { citySlug, version, now, lang, ...who }) => {
    const userId = await authUserId(ctx);
    if (who.audience === 'venues' && (!userId || !(await isMember(ctx, userId)))) return [];
    const city = await cityBySlug(ctx, citySlug);
    const on = await ctx.db
      .query('announcements')
      .withIndex('by_status', (q) => q.eq('status', 'published').gt('endsAt', now))
      .take(LIST_CAP);
    return on
      .filter((a) => a.audience === who.audience && isLive(a, now) && (!a.cityId || a.cityId === city?._id) && fitsVersion(a, version) && fitsAccount(a, !!userId))
      .sort(byRank)
      .map((a) => inLang(a, lang))
      .map(({ _id, art, title, body, button, url, countdown, closable, endsAt }) => ({ _id, art, title, body, button, url, countdown, closable, endsAt }));
  },
});
