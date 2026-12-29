// Curated lists ("Listen"), who writes them, and the tip line on a place or event (docs/tech/GUIDES.md, PRODUCT.md P4).
// Public queries for the app and the web pages (/lists, /lists/<slug>, /by/<slug>), then the admin editor.
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { eventCard, placeRow } from './feed';
import { firstItems } from './relations';
import { audit, HOUSE_NAME, requireAdmin } from './lib/access';
import { binItem } from './lib/bin';
import { cached } from './lib/cache';
import { cityBySlug, requireCity } from './lib/city';
import { activeDeal } from './lib/deals';
import { checkAuthor, checkGuide, checkTip, GUIDE_MIN_LIVE, slugify } from './lib/guides';
import { imageFor } from './lib/images';
import { itemDoc, publishedItem, type ItemRef } from './lib/items';
import { note } from './lib/note';
import { isOverEvent } from './lib/plan';
import { firstName } from './lib/social';

// shortcut: a region's published lists are read whole (cards, "Steht auf", the sitemap) and filtered in memory;
// past CAP lists in one region, index what a list holds (a guideItems table) and page the index page.
const CAP = 60;
const kind = v.union(v.literal('event'), v.literal('place'));
const itemValidator = v.object({ kind, id: v.string(), why: v.optional(v.string()) });
type Get = ReturnType<typeof cached>;

/** Who wrote it, as cards and bylines show it. `first`: the first name (the house keeps its whole name). */
async function byline(ctx: QueryCtx, author: Doc<'authors'>) {
  return {
    slug: author.slug,
    name: author.name,
    first: author.house ? author.name : firstName(author.name),
    role: author.role,
    house: !!author.house,
    image: author.imageId ? await ctx.storage.getUrl(author.imageId) : null,
  };
}

/** The entries one can still go to: published, and an event not over yet. In the author's order. */
async function live(ctx: QueryCtx, guide: Doc<'guides'>, now: number, get: Get) {
  const rows = await Promise.all(
    guide.items.map(async (item) => {
      const r = await publishedItem(ctx, item, get);
      return r && !(r.kind === 'event' && isOverEvent(r.event, now)) ? { why: item.why ?? null, r } : null;
    }),
  );
  return rows.filter((x) => x !== null);
}

/** A list as a card: its first three pictures, how many entries, who wrote it. Null while it has too few live entries. */
async function card(ctx: QueryCtx, guide: Doc<'guides'>, now: number, get: Get) {
  const [rows, author] = await Promise.all([live(ctx, guide, now, get), get(guide.authorId)]);
  if (rows.length < GUIDE_MIN_LIVE || !author) return null;
  const pictures = await Promise.all(
    rows.slice(0, 3).map(async ({ r }) => {
      const doc = r.kind === 'place' ? r.place : r.event;
      const { image, credit } = await imageFor(ctx, doc, r.kind === 'event' ? r.place : null);
      // A picture that needs its credit shown (stock, a source's) has no room for one in the fan: brand art instead.
      return { kind: r.kind, categories: doc.categories, image: credit ? null : image };
    }),
  );
  const events = rows.filter(({ r }) => r.kind === 'event').length; // 0: the card may say "Places"
  return { slug: guide.slug, title: guide.title, count: rows.length, events, pictures, checkedAt: guide.checkedAt, author: await byline(ctx, author) };
}

const publishedIn = (ctx: QueryCtx, cityId: Id<'cities'>) =>
  ctx.db
    .query('guides')
    .withIndex('by_city_status', (q) => q.eq('cityId', cityId).eq('status', 'published'))
    .take(CAP);

async function cards(ctx: QueryCtx, guides: Doc<'guides'>[], now: number) {
  const get = cached(ctx);
  return (await Promise.all(guides.map((g) => card(ctx, g, now, get)))).filter((c) => c !== null);
}

// --- Public ---

/** The region's lists: the house's (Entdecken's rail) and the locals' ("Alle Listen", the start page). Newest check first. */
export const list = query({
  args: { citySlug: v.string(), now: v.number() },
  handler: async (ctx, { citySlug, now }) => {
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return { house: [], people: [] };
    const all = (await cards(ctx, await publishedIn(ctx, city._id), now)).sort((a, b) => b.checkedAt - a.checkedAt);
    return { house: all.filter((c) => c.author.house), people: all.filter((c) => !c.author.house) };
  },
});

/** One list's page. Rows have the shape of `feed.list` / `feed.placePage`, so the feed's cards render them. Null: no such published list. */
export const get = query({
  args: { slug: v.string(), now: v.number() },
  handler: async (ctx, { slug, now }) => {
    const guide = await ctx.db
      .query('guides')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique();
    if (!guide || guide.status !== 'published') return null;
    const [author, city] = await Promise.all([ctx.db.get(guide.authorId), ctx.db.get(guide.cityId)]);
    if (!author || !city) return null;
    const rows = await Promise.all(
      (await live(ctx, guide, now, cached(ctx))).map(async ({ why, r }) =>
        r.kind === 'place'
          ? { kind: 'place' as const, why, place: await placeRow(ctx, r.place, await activeDeal(ctx, r.place._id)) }
          : { kind: 'event' as const, why, event: await eventCard(ctx, r.event, r.place, city.timezone) },
      ),
    );
    return {
      slug: guide.slug,
      title: guide.title,
      intro: guide.intro ?? null,
      checkedAt: guide.checkedAt,
      city: { slug: city.slug, name: city.name, timezone: city.timezone },
      author: { ...(await byline(ctx, author)), bio: author.bio ?? null },
      rows,
    };
  },
});

/** An author's profile (/by/<slug>, the sheet in the app) with their published lists. Null: nobody by that slug. */
export const author = query({
  args: { slug: v.string(), now: v.number() },
  handler: async (ctx, { slug, now }) => {
    const author = await ctx.db
      .query('authors')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique();
    if (!author || author.binnedAt) return null;
    const [mine, city] = await Promise.all([ctx.db.query('guides').withIndex('by_author', (q) => q.eq('authorId', author._id)).take(CAP), ctx.db.get(author.cityId)]);
    const guides = await cards(ctx, mine.filter((g) => g.status === 'published'), now);
    return { ...(await byline(ctx, author)), bio: author.bio ?? null, link: author.link ?? null, city: city ? { slug: city.slug, name: city.name } : null, guides: guides.sort((a, b) => b.checkedAt - a.checkedAt) };
  },
});

/** "Steht auf": the lists that hold this place or event. */
export const forItem = query({
  args: { kind, id: v.string(), now: v.number() },
  handler: async (ctx, { now, ...item }) => {
    const r = await itemDoc(ctx, item);
    if (!r) return [];
    const all = await publishedIn(ctx, (r.kind === 'event' ? r.event : r.place).cityId);
    return cards(ctx, all.filter((g) => g.items.some((i) => i.kind === item.kind && i.id === item.id)), now);
  },
});

// --- Admin ---

/** The first free slug from `base`: "bei-regen", then "bei-regen-2". `self` keeps its own. */
async function freeSlug(ctx: QueryCtx, table: 'guides' | 'authors', base: string, self?: string) {
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const taken = await ctx.db
      .query(table)
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .first();
    if (!taken || taken._id === self) return slug;
  }
}

/** The region's house author ("mitda Redaktion"), made on first use: a list saved without an author is the house's. */
async function houseAuthor(ctx: MutationCtx, cityId: Id<'cities'>) {
  const authors = await ctx.db.query('authors').withIndex('by_city', (q) => q.eq('cityId', cityId)).take(CAP * 4);
  return authors.find((a) => a.house)?._id ?? (await ctx.db.insert('authors', { cityId, slug: await freeSlug(ctx, 'authors', 'redaktion'), name: HOUSE_NAME, role: '', house: true }));
}

/** Every author and every list of the region, drafts too. */
export const adminList = query({
  args: { citySlug: v.string() },
  handler: async (ctx, { citySlug }) => {
    await requireAdmin(ctx);
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return { authors: [], guides: [] };
    const [authors, drafts, published] = await Promise.all([
      ctx.db.query('authors').withIndex('by_city', (q) => q.eq('cityId', city._id)).take(CAP * 4).then((all) => all.filter((a) => !a.binnedAt)),
      ctx.db.query('guides').withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'draft')).take(CAP),
      publishedIn(ctx, city._id),
    ]);
    const guides = [...drafts, ...published].filter((g) => !g.binnedAt).sort((a, b) => b.checkedAt - a.checkedAt);
    const name = new Map(authors.map((a) => [a._id, a.name]));
    return {
      authors: await Promise.all(
        authors.map(async (a) => ({ _id: a._id, ...(await byline(ctx, a)), bio: a.bio ?? null, link: a.link ?? null, guideCount: guides.filter((g) => g.authorId === a._id).length })),
      ),
      guides: await Promise.all(
        guides.map(async (g) => ({ _id: g._id, slug: g.slug, title: g.title, status: g.status, authorId: g.authorId, authorName: name.get(g.authorId) ?? '', itemCount: g.items.length, checkedAt: g.checkedAt, first: await firstItems(ctx, g.items) })),
      ),
    };
  },
});

/** One list for the editor. `missing`: the entry is taken down or (an event) over, so the page no longer shows it. */
export const adminGet = query({
  args: { guideId: v.id('guides'), now: v.number() },
  handler: async (ctx, { guideId, now }) => {
    await requireAdmin(ctx);
    const guide = await ctx.db.get(guideId);
    if (!guide || guide.binnedAt) return null;
    const items = await Promise.all(
      guide.items.map(async (item) => {
        const r = await itemDoc(ctx, item);
        const base = { kind: item.kind, id: item.id, why: item.why ?? '' };
        if (r?.kind === 'place') return { ...base, title: r.place.name, startsAt: null, placeName: null, missing: r.place.status !== 'published' };
        if (!r) return { ...base, title: null, startsAt: null, placeName: null, missing: true };
        const place = r.event.placeId ? await ctx.db.get(r.event.placeId) : null;
        return { ...base, title: r.event.title, startsAt: r.event.startsAt as number | null, placeName: place?.name ?? null, missing: r.event.status !== 'published' || isOverEvent(r.event, now) };
      }),
    );
    return { _id: guide._id, citySlug: (await ctx.db.get(guide.cityId))?.slug ?? null, slug: guide.slug, title: guide.title, intro: guide.intro ?? '', authorId: guide.authorId, status: guide.status, checkedAt: guide.checkedAt, items };
  },
});

/** A new draft; without `authorId` it is the house's. */
export async function makeDraft(ctx: MutationCtx, user: Doc<'users'>, cityId: Id<'cities'>, fields: ReturnType<typeof checkGuide>, authorId?: Id<'authors'>) {
  const by = authorId ?? (await houseAuthor(ctx, cityId));
  const id = await ctx.db.insert('guides', { cityId, slug: await freeSlug(ctx, 'guides', slugify(fields.title)), authorId: by, status: 'draft', checkedAt: Date.now(), ...fields });
  await audit(ctx, { user }, 'guide.create', { target: id, detail: fields.title });
  return id;
}

/** Creates a draft or changes a list. Without `authorId` it is the house's. The address is made from the first title and then stays. */
export const save = mutation({
  args: { guideId: v.optional(v.id('guides')), citySlug: v.string(), title: v.string(), intro: v.optional(v.string()), authorId: v.optional(v.id('authors')), items: v.array(itemValidator) },
  handler: async (ctx, { guideId, citySlug, authorId, ...input }) => {
    const user = await requireAdmin(ctx);
    const city = await requireCity(ctx, citySlug);
    const fields = checkGuide(input);
    for (const item of fields.items) {
      const r = await itemDoc(ctx, item);
      if ((r?.kind === 'event' ? r.event.cityId : r?.place.cityId) !== city._id) throw new ConvexError('unknown item');
    }
    const writer = authorId ? await ctx.db.get(authorId) : null;
    if (authorId && (writer?.cityId !== city._id || writer.binnedAt)) throw new ConvexError('unknown author');
    if (!guideId) return makeDraft(ctx, user, city._id, fields, writer?._id);
    const guide = await ctx.db.get(guideId);
    if (!guide || guide.cityId !== city._id || guide.binnedAt) throw new ConvexError('not found'); // binned: back only through the bin
    await ctx.db.patch(guideId, { ...fields, authorId: writer?._id ?? (await houseAuthor(ctx, city._id)) });
    // It began as a suggestion (convex/guideIdeas.ts): what a person makes of its words is a lesson too.
    const idea = await ctx.db
      .query('guideIdeas')
      .withIndex('by_guide', (q) => q.eq('guideId', guideId))
      .first();
    if (idea) await note(ctx, { task: 'guides', by: user._id, title: idea.title, target: idea._id, fields: [{ field: 'title', was: idea.title, now: fields.title }, { field: 'intro', was: idea.intro, now: fields.intro ?? '' }] });
    await audit(ctx, { user }, 'guide.update', { target: guideId, detail: fields.title });
    return guideId;
  },
});

/** Publishes a list or takes it back. Publishing counts as a check. */
export const setStatus = mutation({
  args: { guideId: v.id('guides'), status: v.union(v.literal('draft'), v.literal('published')) },
  handler: async (ctx, { guideId, status }) => {
    const user = await requireAdmin(ctx);
    const guide = await ctx.db.get(guideId);
    if (!guide || guide.binnedAt) throw new ConvexError('not found'); // binned: back only through the bin
    await ctx.db.patch(guideId, { status, ...(status === 'published' && { checkedAt: Date.now() }) });
    await audit(ctx, { user }, 'guide.status', { target: guideId, detail: status });
  },
});

/** "Geprüft": someone looked and every entry still holds. Sets "Zuletzt geprüft" to now. */
export const check = mutation({
  args: { guideId: v.id('guides') },
  handler: async (ctx, { guideId }) => {
    const user = await requireAdmin(ctx);
    if (!(await ctx.db.get(guideId))) throw new ConvexError('not found');
    await ctx.db.patch(guideId, { checkedAt: Date.now() });
    await audit(ctx, { user }, 'guide.check', { target: guideId });
  },
});

/** Into the bin (convex/bin.ts): a draft until it comes back or goes for good. */
export const remove = mutation({
  args: { guideId: v.id('guides') },
  handler: async (ctx, { guideId }) => {
    const user = await requireAdmin(ctx);
    const guide = await ctx.db.get(guideId);
    if (!guide || guide.binnedAt) return;
    return binItem(ctx, { user, asAdmin: true }, 'guide', guide);
  },
});

/** Where the author form POSTs a picked portrait; the returned storage id goes to `saveAuthor` as `imageId`. */
export const uploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return ctx.storage.generateUploadUrl();
  },
});

/** Creates or changes an author. `imageId`: a new portrait; `null` takes it away; left out keeps it. The address stays once made. */
export const saveAuthor = mutation({
  args: { authorId: v.optional(v.id('authors')), citySlug: v.string(), name: v.string(), role: v.optional(v.string()), bio: v.optional(v.string()), link: v.optional(v.string()), imageId: v.optional(v.union(v.id('_storage'), v.null())) },
  handler: async (ctx, { authorId, citySlug, imageId, ...input }) => {
    const user = await requireAdmin(ctx);
    const city = await requireCity(ctx, citySlug);
    const author = authorId ? await ctx.db.get(authorId) : null;
    if (authorId && (author?.cityId !== city._id || author.binnedAt)) throw new ConvexError('not found');
    const fields = checkAuthor({ ...input, house: author?.house });
    const image = imageId === undefined ? {} : { imageId: imageId ?? undefined };
    if (author) {
      if (imageId !== undefined && author.imageId && author.imageId !== imageId) await ctx.storage.delete(author.imageId);
      await ctx.db.patch(author._id, { ...fields, ...image });
      await audit(ctx, { user }, 'author.update', { target: author._id, detail: fields.name });
      return author._id;
    }
    const id = await ctx.db.insert('authors', { cityId: city._id, slug: await freeSlug(ctx, 'authors', slugify(fields.name)), ...fields, ...image });
    await audit(ctx, { user }, 'author.create', { target: id, detail: fields.name });
    return id;
  },
});

/** Only an author without lists (binned ones too) goes into the bin (ConvexError('in use')); the house stays. */
export const removeAuthor = mutation({
  args: { authorId: v.id('authors') },
  handler: async (ctx, { authorId }) => {
    const user = await requireAdmin(ctx);
    const author = await ctx.db.get(authorId);
    if (!author || author.binnedAt) return;
    return binItem(ctx, { user, asAdmin: true }, 'author', author);
  },
});

/** The tip line of a place or event as stored, for its editor. */
export const tipOf = query({
  args: { kind, id: v.string() },
  handler: async (ctx, item: ItemRef) => {
    await requireAdmin(ctx);
    const r = await itemDoc(ctx, item);
    return (r?.kind === 'event' ? r.event.tip : r?.place.tip) ?? '';
  },
});

/** Sets or clears (empty) the tip line of a place or event. */
export const setTip = mutation({
  args: { kind, id: v.string(), tip: v.string() },
  handler: async (ctx, { tip, ...item }) => {
    const user = await requireAdmin(ctx);
    const r = await itemDoc(ctx, item);
    if (!r) throw new ConvexError('not found');
    const said = checkTip(tip);
    if (r.kind === 'event') await ctx.db.patch(r.event._id, { tip: said });
    else await ctx.db.patch(r.place._id, { tip: said });
    const doc = r.kind === 'event' ? r.event : r.place;
    await audit(ctx, { user }, 'tip.set', { target: doc._id, organizerId: doc.organizerId, detail: said ?? '' });
  },
});
