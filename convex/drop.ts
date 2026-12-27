// Wochenend-Drop (docs/tech/MANAGE.md "Wochenend-Drop", PRODUCT.md P4): admin editor, publish cron, public query.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, mutation, query, type MutationCtx } from './_generated/server';
import { ask, nextDay } from './ai';
import { activeDeals, eventCard, eventsIn, placeRow } from './feed';
import { firstItems } from './relations';
import { audit, requireAdmin } from './lib/access';
import { binItem } from './lib/bin';
import { cityBySlug, requireCity } from './lib/city';
import { activeDeal } from './lib/deals';
import { DROP_TRANSLATE_PROMPT, DROP_TRANSLATE_SCHEMA, DROP_TTL_MS, checkDrop, checkDropEn, dropIn, dropInput, dropSource, eventOver, mergeDropEn, nextSlot as nextSlotAt } from './lib/drop';
import { itemDoc, publishedItem } from './lib/items';
import { pushTo } from './lib/notify';
import { textFixes } from './lib/memory';
import { note } from './lib/note';
import { isPaused } from './lib/sourceProblem';
import { pushTooYoung } from './lib/social';

const PUSH_BATCH = 500; // opted-in accounts read per mutation of the fan-out
const LIST_CAP = 200;
const COUNT_CAP = 1000;
const enValidator = v.object({ title: v.string(), intro: v.optional(v.string()), blurbs: v.array(v.string()) });
// What the editor sends: only the English fields the admin changed (lib/drop.ts DropEnEdits).
const enEditsValidator = v.object({ title: v.optional(v.string()), intro: v.optional(v.string()), blurbs: v.optional(v.array(v.union(v.string(), v.null()))) });
/** The English of today's German, or null while there is none. */
const englishOf = (drop: Doc<'drops'>) => (drop.en?.of === dropSource(drop) ? { title: drop.en.title, intro: drop.en.intro ?? null, blurbs: drop.en.blurbs } : null);
/** What the editor shows: that English, else what an admin wrote and the translation has not caught up with yet. */
function editorEnglish(drop: Doc<'drops'>) {
  const own = drop.enOwn?.of === dropSource(drop) ? drop.enOwn : undefined;
  return englishOf(drop) ?? (own ? { title: own.title ?? '', intro: own.intro ?? null, blurbs: drop.items.map((_, n) => own.blurbs?.[n] ?? '') } : null);
}

const itemValidator = v.object({ kind: v.union(v.literal('event'), v.literal('place')), id: v.string(), blurb: v.string() });

/** The model's English of a drop as a decision (lib/note.ts): sent out as it was written, unless `fields` say otherwise. */
const englishKept = (drop: Doc<'drops'>, user: Doc<'users'>) => ({ task: 'translate' as const, by: user._id, title: drop.title, target: drop._id });

/** A drop that may still change. Published is final: going back would send the push a second time. Binned: back only through the bin. */
async function editableDrop(ctx: MutationCtx, dropId: Id<'drops'>) {
  const drop = await ctx.db.get(dropId);
  if (!drop || drop.binnedAt) throw new ConvexError('not found');
  if (drop.status === 'published') throw new ConvexError('bad status');
  return drop;
}

// --- Admin ---

export const adminList = query({
  args: { citySlug: v.optional(v.string()) },
  handler: async (ctx, { citySlug }) => {
    await requireAdmin(ctx);
    const city = citySlug ? await cityBySlug(ctx, citySlug) : null;
    if (citySlug && !city) return [];
    // shortcut: reads the latest 200 drops and sorts in memory; one drop a week per city keeps that small for years
    const all = (await ctx.db.query('drops').order('desc').take(LIST_CAP)).filter((d) => !d.binnedAt);
    return Promise.all(
      all
        .filter((d) => !city || d.cityId === city._id)
        .sort((a, b) => b.publishAt - a.publishAt)
        .slice(0, 50)
        .map(async (d) => ({ _id: d._id, title: d.title, status: d.status, publishAt: d.publishAt, itemCount: d.items.length, first: await firstItems(ctx, d.items) })),
    );
  },
});

export const adminGet = query({
  args: { dropId: v.id('drops') },
  handler: async (ctx, { dropId }) => {
    await requireAdmin(ctx);
    const drop = await ctx.db.get(dropId);
    if (!drop || drop.binnedAt) return null;
    const city = await ctx.db.get(drop.cityId);
    const items = await Promise.all(
      drop.items.map(async (item) => {
        const r = await itemDoc(ctx, item);
        if (r?.kind === 'event') {
          const place = r.event.placeId ? await ctx.db.get(r.event.placeId) : null;
          return {
            ...item,
            title: r.event.title,
            startsAt: r.event.startsAt,
            placeName: place?.name ?? null,
            missing: r.event.status !== 'published' || eventOver(r.event, drop.publishAt),
          };
        }
        if (r?.kind === 'place') {
          return { ...item, title: r.place.name, startsAt: null, placeName: null, missing: r.place.status !== 'published' };
        }
        return { ...item, title: null, startsAt: null, placeName: null, missing: true };
      }),
    );
    return {
      _id: drop._id,
      citySlug: city?.slug ?? null,
      title: drop.title,
      intro: drop.intro ?? null,
      en: editorEnglish(drop),
      status: drop.status,
      publishAt: drop.publishAt,
      items,
    };
  },
});

export const save = mutation({
  args: {
    dropId: v.optional(v.id('drops')),
    citySlug: v.string(),
    title: v.string(),
    intro: v.optional(v.string()),
    items: v.array(itemValidator),
    publishAt: v.number(),
    // The English fields the admin changed, laid over what is there. Left out: what is there stays while the German is
    // unchanged, else the model translates again (and an edit sent with a changed German waits for that translation).
    en: v.optional(enEditsValidator),
  },
  handler: async (ctx, { dropId, citySlug, en: said, ...input }) => {
    const user = await requireAdmin(ctx);
    const city = await requireCity(ctx, citySlug);
    const fields = checkDrop(input);
    for (const item of fields.items) {
      const r = await itemDoc(ctx, item);
      const cityId = r?.kind === 'event' ? r.event.cityId : r?.place.cityId;
      if (cityId !== city._id) throw new ConvexError('unknown item');
    }
    const drop = dropId ? await ctx.db.get(dropId) : null;
    if (dropId && (!drop || drop.binnedAt)) throw new ConvexError('not found');
    if (drop && drop.cityId !== city._id) throw new ConvexError('mixed cities');
    // The English that still stands: that of exactly this German.
    const of = dropSource(fields);
    const base = drop?.en?.of === of ? drop.en : undefined;
    const merged = said ? mergeDropEn(base, said, fields) : base;
    // No English to lay the edits over yet, and not a whole one: they wait for the translation. With a base, a merge that fails is the admin's text.
    const waits = said && !merged && !base;
    if (said && !merged && (base || (said.blurbs && said.blurbs.length !== fields.items.length))) throw new ConvexError('bad english');
    const english = { en: merged ?? undefined, enOwn: waits ? { ...said, of } : undefined };
    if (!drop) {
      const id = await ctx.db.insert('drops', { cityId: city._id, status: 'draft', ...fields, ...english });
      if (!merged) await ctx.scheduler.runAfter(0, internal.drop.translate, { dropId: id });
      await audit(ctx, { user }, 'drop.create', { target: id, detail: fields.title });
      return id;
    }
    if (said && merged && base?.ai) await note(ctx, { ...englishKept(drop, user), fields: textFixes(base, merged) });
    // A published drop keeps its date (it decides how long the app shows it) and is not sent again.
    await ctx.db.patch(drop._id, { ...fields, ...english, ...(drop.status === 'published' && { publishAt: drop.publishAt }) });
    if (!merged) await ctx.scheduler.runAfter(0, internal.drop.translate, { dropId: drop._id });
    await audit(ctx, { user }, 'drop.update', { target: drop._id, detail: fields.title });
    return drop._id;
  },
});

export const setStatus = mutation({
  args: { dropId: v.id('drops'), status: v.union(v.literal('draft'), v.literal('scheduled')) },
  handler: async (ctx, { dropId, status }) => {
    const user = await requireAdmin(ctx);
    const drop = await editableDrop(ctx, dropId);
    await ctx.db.patch(dropId, { status });
    if (status === 'scheduled' && englishOf(drop) && drop.en?.ai) await note(ctx, englishKept(drop, user));
    await audit(ctx, { user }, 'drop.status', { target: dropId, detail: status });
  },
});

export const publishNow = mutation({
  args: { dropId: v.id('drops') },
  handler: async (ctx, { dropId }) => {
    const user = await requireAdmin(ctx);
    const drop = await editableDrop(ctx, dropId);
    await publish(ctx, { ...drop, publishAt: Date.now() });
    if (englishOf(drop) && drop.en?.ai) await note(ctx, englishKept(drop, user));
    // shortcut: counted from one read of up to COUNT_CAP opted-in accounts, apart from the batches that send; an admin's toast only. Count in `fanOut` once more opt in.
    const [first, optedIn] = await Promise.all([ctx.db.query('cities').first(), ctx.db.query('users').withIndex('by_drop', (q) => q.eq('dropOptIn', true)).take(COUNT_CAP)]);
    const now = Date.now();
    const sentTo = optedIn.filter((u) => (u.cityId ?? first?._id) === drop.cityId && !pushTooYoung(u, now)).length;
    await audit(ctx, { user }, 'drop.publish', { target: dropId, detail: `push: ${sentTo}` });
    return { sentTo };
  },
});

/** Into the bin (convex/bin.ts): a draft until it comes back (scheduled again, if it was) or goes for good. */
export const remove = mutation({
  args: { dropId: v.id('drops') },
  handler: async (ctx, { dropId }) => {
    const user = await requireAdmin(ctx);
    const drop = await editableDrop(ctx, dropId);
    return binItem(ctx, { user, asAdmin: true }, 'drop', drop);
  },
});

/** Picker rows: published events on in [from, to) (a festival still running too) and published places; `search` matches title and place name. */
export const candidates = query({
  args: { citySlug: v.string(), from: v.number(), to: v.number(), search: v.optional(v.string()) },
  handler: async (ctx, { citySlug, from, to, search }) => {
    await requireAdmin(ctx);
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return [];
    const needle = search?.trim().toLowerCase();
    const hit = (...texts: (string | undefined)[]) => !needle || texts.some((t) => t?.toLowerCase().includes(needle));

    // shortcut: reads up to 200 places and the window's events (eventsIn's cap) and filters in memory, fine for one city; add a search index past that
    const [places, deals, events] = await Promise.all([
      ctx.db
        .query('places')
        .withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'published'))
        .take(LIST_CAP),
      activeDeals(ctx),
      eventsIn(ctx, city._id, from, to),
    ]);
    const byId = new Map(places.map((p) => [p._id, p]));

    return [
      ...events
        .map((e) => ({ e, place: e.placeId ? byId.get(e.placeId) : undefined }))
        .filter(({ e, place }) => hit(e.title, place?.name))
        .map(({ e, place }) => ({
          kind: 'event' as const,
          id: e._id as string,
          title: e.title,
          startsAt: e.startsAt as number | null,
          placeName: place?.name ?? null,
          hasDeal: !!(e.placeId && deals.has(e.placeId)),
        })),
      ...places
        .filter((p) => hit(p.name))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((p) => ({
          kind: 'place' as const,
          id: p._id as string,
          title: p.name,
          startsAt: null as number | null,
          placeName: null as string | null,
          hasDeal: deals.has(p._id),
        })),
    ];
  },
});

/** The next Thursday 17:00 city-local time (epoch ms): the editor's default for `publishAt`. */
export const nextSlot = query({
  args: { now: v.number(), citySlug: v.optional(v.string()) },
  handler: async (ctx, { now, citySlug }) => {
    await requireAdmin(ctx);
    if (!citySlug) throw new ConvexError('no city');
    const city = await requireCity(ctx, citySlug);
    return nextSlotAt(now, city.timezone);
  },
});

// --- English ---

export const texts = internalQuery({
  args: { dropId: v.id('drops') },
  handler: async (ctx, { dropId }) => {
    const drop = await ctx.db.get(dropId);
    return drop && !englishOf(drop) ? { title: drop.title, intro: drop.intro, items: drop.items.map((i) => ({ blurb: i.blurb })) } : null;
  },
});

/** Stores the model's English only while the German is still the text it was made from and no one wrote one since. */
export const storeEn = internalMutation({
  args: { dropId: v.id('drops'), en: v.object({ ...enValidator.fields, of: v.string() }) },
  returns: v.null(),
  handler: async (ctx, { dropId, en }) => {
    const drop = await ctx.db.get(dropId);
    if (!drop || englishOf(drop) || dropSource(drop) !== en.of) return null;
    // What an admin wrote while this was on its way stays on top; if that can't stand, the translation alone does.
    const own = drop.enOwn?.of === en.of ? drop.enOwn : undefined;
    await ctx.db.patch(dropId, { en: (own && mergeDropEn(en, own, drop)) || { ...en, ai: true }, enOwn: undefined });
    return null;
  },
});

/** Scheduled by `save` when the German changed: title, intro and blurbs in English, as descriptions get theirs. */
export const translate = internalAction({
  args: { dropId: v.id('drops') },
  returns: v.null(),
  handler: async (ctx, { dropId }) => {
    const drop = await ctx.runQuery(internal.drop.texts, { dropId });
    if (!drop) return null;
    let said: unknown;
    try {
      said = await ask(ctx, 'translate', DROP_TRANSLATE_PROMPT, dropInput(drop), DROP_TRANSLATE_SCHEMA);
    } catch (e) {
      // No key (dev, self-hosted without the model): no translation, the German shows. The cap or a switch: tomorrow.
      // Else: logged, the next save tries again.
      if (isPaused(e)) await ctx.scheduler.runAt(nextDay(), internal.drop.translate, { dropId });
      else if ((e as Error).message !== 'no key') console.warn('drop translate failed', dropId, (e as Error).message);
      return null;
    }
    const en = checkDropEn(said, drop);
    if (en) await ctx.runMutation(internal.drop.storeEn, { dropId, en });
    return null;
  },
});

// --- Publishing ---

/** Marks the drop published and starts its push (`fanOut`), in one transaction, so the push goes out exactly once. */
async function publish(ctx: MutationCtx, drop: Doc<'drops'>) {
  await ctx.db.patch(drop._id, { status: 'published', publishAt: drop.publishAt });
  await ctx.scheduler.runAfter(0, internal.drop.fanOut, { dropId: drop._id, cursor: null });
}

/**
 * One batch of the Drop's push: the region's people who opted in, read a page at a time so no transaction grows with
 * the number of accounts. An account without a stored region (a build from before, or one that never opened the app
 * signed in) counts for the first region. Nobody known to be under 16 (docs/tech/AGE.md rule 8).
 */
async function sendBatch(ctx: MutationCtx, drop: Doc<'drops'>, cursor: string | null) {
  const now = Date.now();
  const first = (await ctx.db.query('cities').first())?._id;
  const page = await ctx.db
    .query('users')
    .withIndex('by_drop', (q) => q.eq('dropOptIn', true))
    .paginate({ cursor, numItems: PUSH_BATCH });
  const userIds = page.page.filter((u) => (u.cityId ?? first) === drop.cityId && !pushTooYoung(u, now)).map((u) => u._id);
  // Each account gets the title in its language (lib/notify.ts 'drop.out').
  await pushTo(ctx, userIds, 'drop.out', { title: drop.title, titleEn: englishOf(drop)?.title }, '/drop');
  if (!page.isDone) await ctx.scheduler.runAfter(0, internal.drop.fanOut, { dropId: drop._id, cursor: page.continueCursor });
}

/** One batch per run (a mutation may page once), each scheduling the next until every opted-in account was read. */
export const fanOut = internalMutation({
  args: { dropId: v.id('drops'), cursor: v.union(v.string(), v.null()) },
  returns: v.null(),
  handler: async (ctx, { dropId, cursor }) => {
    const drop = await ctx.db.get(dropId);
    if (drop?.status === 'published') await sendBatch(ctx, drop, cursor);
    return null;
  },
});

/** Cron, every 10 minutes: every scheduled drop that is due goes live. Safe to rerun: a published drop is skipped. */
export const publishDue = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    let published = 0;
    for (const city of await ctx.db.query('cities').collect()) {
      const due = await ctx.db
        .query('drops')
        .withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'scheduled').lte('publishAt', now))
        .collect();
      for (const drop of due) {
        await publish(ctx, drop);
        published++;
      }
    }
    return published;
  },
});

// --- Public ---

/** The city's newest drop published in the last 7 days, or null. Rows have the shape of `feed.list` / `feed.places`. */
export const current = query({
  // Client passes its clock; queries can't use Date.now() without losing caching. `lang`: the app's language; 'en' gets
  // the English of title, intro and blurbs where there is one (builds from before send none and read German).
  args: { citySlug: v.string(), now: v.number(), lang: v.optional(v.string()) },
  handler: async (ctx, { citySlug, now, lang }) => {
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return null;
    const drop = await ctx.db
      .query('drops')
      .withIndex('by_city_status', (q) =>
        q.eq('cityId', city._id).eq('status', 'published').gte('publishAt', now - DROP_TTL_MS),
      )
      .order('desc')
      .first();
    if (!drop) return null;

    const said = dropIn(drop, lang);
    const items = await Promise.all(
      drop.items.map(async ({ kind, id }, n) => {
        const blurb = said.blurbs[n];
        const r = await publishedItem(ctx, { kind, id });
        if (r?.kind === 'event') {
          if (eventOver(r.event, now)) return null;
          return { kind: 'event' as const, blurb, event: await eventCard(ctx, r.event, r.place, city.timezone) };
        }
        return r && { kind: 'place' as const, blurb, place: await placeRow(ctx, r.place, await activeDeal(ctx, r.place._id)) };
      }),
    );
    return {
      _id: drop._id,
      title: said.title,
      intro: said.intro,
      publishAt: drop.publishAt,
      items: items.filter((i) => i !== null),
    };
  },
});
