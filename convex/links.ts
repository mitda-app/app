// "Presse & Posts" (docs/tech/LINKS.md): articles and Instagram/TikTok posts on event and place pages and in the
// "Aus Chemnitz" rail of Entdecken. Venues link to their own events and places, admins to anything and to the city.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { audit, requireRole, requireUser } from './lib/access';
import { fetchableUrl } from './lib/images';
import { cleanLink, MAX_LINKS, MAX_PAGE_BYTES, MAX_TITLE, platformOf, readPreview } from './lib/links';
import { hit } from './lib/rateLimit';
import { mirrorImages, readCapped } from './mirror';

const DAY = 86_400_000;
const RAIL_MAX = 10;
const RAIL_DAYS = 60; // older city links leave the rail by themselves
const ADMIN_ROWS = 200;

type Link = Doc<'links'>;
type About = { kind: 'event' | 'place'; _id: string; name: string } | null;

/** The event or place a link is about, if guests can see it; `undefined` = about the city. */
async function aboutOf(ctx: QueryCtx, link: Pick<Link, 'eventId' | 'placeId'>): Promise<About | undefined> {
  if (link.eventId) {
    const e = await ctx.db.get(link.eventId);
    return e && (e.status === 'published' || e.status === 'cancelled') ? { kind: 'event', _id: e._id, name: e.title } : null;
  }
  if (link.placeId) {
    const p = await ctx.db.get(link.placeId);
    return p?.status === 'published' ? { kind: 'place', _id: p._id, name: p.name } : null;
  }
  return undefined;
}

/** What clients get. Never `imageUrl`: only our copy (privacy, as with every picture: docs/tech/DATA_MODEL.md#images). */
async function cardOf(ctx: QueryCtx, link: Link) {
  return {
    _id: link._id,
    url: link.url,
    platform: link.platform,
    title: link.customTitle ?? link.title ?? null, // null: the client names the kind ("Post", "Video", "Artikel")
    source: link.source,
    image: !link.imageHidden && link.imageCopyId ? await ctx.storage.getUrl(link.imageCopyId) : null,
  };
}

/**
 * May the caller edit links on this target? Admins always; venue managers only on their own event or place.
 * Links about the city are admins' only. Returns who, for the audit log.
 */
async function editorOf(ctx: QueryCtx, target: { eventId?: Id<'events'>; placeId?: Id<'places'> }) {
  const doc = target.eventId ? await ctx.db.get(target.eventId) : target.placeId ? await ctx.db.get(target.placeId) : null;
  if (doc?.organizerId) {
    const access = await requireRole(ctx, doc.organizerId, 'manager'); // admins pass as owner
    return { user: access.user, asAdmin: access.asAdmin, organizerId: doc.organizerId, cityId: doc.cityId };
  }
  const user = await requireUser(ctx);
  if (!user.isAdmin) throw new ConvexError('forbidden');
  return { user, asAdmin: true, organizerId: undefined, cityId: doc?.cityId };
}

/** One of eventId / placeId (strings from the client), or neither = the city. */
function targetOf(ctx: QueryCtx, args: { eventId?: string; placeId?: string }) {
  if (args.eventId && args.placeId) throw new ConvexError('bad target');
  const eventId = args.eventId ? (ctx.db.normalizeId('events', args.eventId) ?? undefined) : undefined;
  const placeId = args.placeId ? (ctx.db.normalizeId('places', args.placeId) ?? undefined) : undefined;
  if ((args.eventId && !eventId) || (args.placeId && !placeId)) throw new ConvexError('not found');
  return { eventId, placeId };
}

function linksOf(ctx: QueryCtx, t: { eventId?: Id<'events'>; placeId?: Id<'places'> }) {
  return t.eventId
    ? ctx.db.query('links').withIndex('by_event', (q) => q.eq('eventId', t.eventId)).order('desc').take(MAX_LINKS)
    : ctx.db.query('links').withIndex('by_place', (q) => q.eq('placeId', t.placeId)).order('desc').take(MAX_LINKS);
}

async function cityBySlug(ctx: QueryCtx, citySlug: string) {
  return ctx.db.query('cities').withIndex('by_slug', (q) => q.eq('slug', citySlug)).unique();
}

// --- Guests ---

/** "Presse & Posts" on an event or place page, newest first. Previews still being read are left out. */
export const forItem = query({
  args: { eventId: v.optional(v.string()), placeId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const eventId = args.eventId ? ctx.db.normalizeId('events', args.eventId) : null;
    const placeId = args.placeId ? ctx.db.normalizeId('places', args.placeId) : null;
    if (!eventId && !placeId) return [];
    // A draft, hidden or taken-down item has no public page, so none of its links either (editors use `forEditor`).
    if ((await aboutOf(ctx, eventId ? { eventId } : { placeId: placeId! })) === null) return [];
    const rows = await linksOf(ctx, eventId ? { eventId } : { placeId: placeId! });
    return Promise.all(rows.filter((l) => !l.pending).map((l) => cardOf(ctx, l)));
  },
});

/** The "Aus Chemnitz" rail: what admins put in the feed during the last RAIL_DAYS, newest first, with what it is about. */
export const feed = query({
  args: { citySlug: v.string(), now: v.number() },
  handler: async (ctx, { citySlug, now }) => {
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return [];
    const rows = await ctx.db
      .query('links')
      .withIndex('by_city_feed', (q) => q.eq('cityId', city._id).eq('inFeed', true).gte('_creationTime', now - RAIL_DAYS * DAY))
      .order('desc')
      .take(RAIL_MAX * 2);
    const out = [];
    for (const l of rows) {
      if (l.pending) continue;
      const about = await aboutOf(ctx, l);
      if (about === null) continue; // about something guests can't see
      out.push({ ...(await cardOf(ctx, l)), about: about ?? null });
      if (out.length === RAIL_MAX) break;
    }
    return out;
  },
});

// --- Editors (venues on their own items, admins on all) ---

/** The links of one event or place (or of the city: neither id) as its editor sees them, previews being read included. */
export const forEditor = query({
  args: { eventId: v.optional(v.string()), placeId: v.optional(v.string()), citySlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const target = targetOf(ctx, args);
    const editor = await editorOf(ctx, target);
    let rows: Link[];
    if (target.eventId || target.placeId) rows = await linksOf(ctx, target);
    else {
      const city = args.citySlug ? await cityBySlug(ctx, args.citySlug) : null;
      if (!city) throw new ConvexError('no city');
      rows = (await ctx.db.query('links').withIndex('by_city_feed', (q) => q.eq('cityId', city._id)).order('desc').take(ADMIN_ROWS)).filter(
        (l) => !l.eventId && !l.placeId,
      );
    }
    return {
      asAdmin: editor.user.isAdmin === true,
      links: await Promise.all(
        rows.map(async (l) => ({ ...(await cardOf(ctx, l)), pending: !!l.pending, customTitle: l.customTitle ?? null, imageHidden: !!l.imageHidden, inFeed: !!l.inFeed })),
      ),
    };
  },
});

/** Admins: every link in the city (newest first) for the "Presse & Posts" screen, with what it is about. */
export const adminList = query({
  args: { citySlug: v.string() },
  handler: async (ctx, { citySlug }) => {
    const user = await requireUser(ctx);
    if (!user.isAdmin) throw new ConvexError('forbidden');
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return [];
    const rows = await ctx.db.query('links').withIndex('by_city_feed', (q) => q.eq('cityId', city._id)).order('desc').take(ADMIN_ROWS);
    return Promise.all(
      rows.map(async (l) => ({ ...(await cardOf(ctx, l)), pending: !!l.pending, inFeed: !!l.inFeed, imageHidden: !!l.imageHidden, about: (await aboutOf(ctx, l)) ?? null })),
    );
  },
});

/**
 * Adds a link and reads its preview in the background. Errors: 'bad link' (not an https page we may fetch),
 * 'duplicate', 'too many' (MAX_LINKS on one item), 'rate limited', 'forbidden'.
 */
export const add = mutation({
  args: { url: v.string(), eventId: v.optional(v.string()), placeId: v.optional(v.string()), citySlug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const target = targetOf(ctx, args);
    const editor = await editorOf(ctx, target);
    const url = cleanLink(args.url);
    if (!url) throw new ConvexError('bad link');
    const cityId = editor.cityId ?? (args.citySlug ? (await cityBySlug(ctx, args.citySlug))?._id : undefined);
    if (!cityId) throw new ConvexError('no city');
    if (!editor.asAdmin) await hit(ctx, 'link:' + editor.user._id, 30, 3600_000);
    if (target.eventId || target.placeId) {
      const existing = await linksOf(ctx, target);
      if (existing.some((l) => l.url === url)) throw new ConvexError('duplicate');
      if (existing.length >= MAX_LINKS) throw new ConvexError('too many');
    }
    const id = await ctx.db.insert('links', {
      cityId,
      url,
      platform: platformOf(url),
      pending: true,
      source: new URL(url).hostname.replace(/^www\./, ''),
      ...target,
      inFeed: !target.eventId && !target.placeId ? true : undefined, // a city link exists for the rail
    });
    await ctx.scheduler.runAfter(0, internal.links.preview, { id });
    await audit(ctx, editor, 'link.add', { organizerId: editor.organizerId, target: target.eventId ?? target.placeId ?? id, detail: url });
    return id;
  },
});

async function editable(ctx: MutationCtx, id: string) {
  const linkId = ctx.db.normalizeId('links', id);
  const link = linkId ? await ctx.db.get(linkId) : null;
  if (!link) throw new ConvexError('not found');
  return { link, editor: await editorOf(ctx, link) };
}

/** Own title (empty = the page's again), picture on/off; `inFeed` is admins' only. */
export const update = mutation({
  args: { id: v.string(), customTitle: v.optional(v.string()), imageHidden: v.optional(v.boolean()), inFeed: v.optional(v.boolean()) },
  handler: async (ctx, { id, customTitle, imageHidden, inFeed }) => {
    const { link, editor } = await editable(ctx, id);
    if (inFeed !== undefined && !editor.user.isAdmin) throw new ConvexError('forbidden');
    const title = customTitle?.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE);
    await ctx.db.patch(link._id, {
      ...(customTitle !== undefined ? { customTitle: title || undefined } : {}),
      ...(imageHidden !== undefined ? { imageHidden: imageHidden || undefined } : {}),
      ...(inFeed !== undefined ? { inFeed: inFeed || undefined } : {}),
    });
    await audit(ctx, editor, 'link.update', { organizerId: editor.organizerId, target: link._id, detail: link.url });
  },
});

export const remove = mutation({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const { link, editor } = await editable(ctx, id);
    await deleteLink(ctx, link);
    await audit(ctx, editor, 'link.remove', { organizerId: editor.organizerId, target: link._id, detail: link.url });
  },
});

async function deleteLink(ctx: MutationCtx, link: Link) {
  await ctx.db.delete(link._id);
  if (link.imageCopyId) await ctx.storage.delete(link.imageCopyId);
}

/** Call when an event is deleted: its links go with it. */
export async function deleteLinksOf(ctx: MutationCtx, eventId: Id<'events'>) {
  for (const l of await ctx.db.query('links').withIndex('by_event', (q) => q.eq('eventId', eventId)).collect()) await deleteLink(ctx, l);
}

// --- Reading the preview ---

export const get = internalQuery({ args: { id: v.id('links') }, handler: (ctx, { id }) => ctx.db.get(id) });

/** Saves what the page said, if the link still exists. The preview's picture is then copied by convex/mirror.ts. */
export const savePreview = internalMutation({
  args: { id: v.id('links'), url: v.string(), title: v.optional(v.string()), source: v.optional(v.string()), imageUrl: v.optional(v.string()), resolved: v.optional(v.string()) },
  handler: async (ctx, { id, url, title, source, imageUrl, resolved }) => {
    const link = await ctx.db.get(id);
    if (!link || link.url !== url) return;
    if (link.imageCopyId) await ctx.storage.delete(link.imageCopyId); // read again: the old copy goes
    await ctx.db.patch(id, { pending: undefined, title, ...(source ? { source } : {}), ...(resolved ? { url: resolved } : {}), imageUrl, imageCopyId: undefined });
    if (imageUrl) await mirrorImages(ctx, [{ table: 'links', id }]);
  },
});

/**
 * The page's HTML head, fetched as link-preview bots do: Instagram and TikTok hand their Open Graph tags (title,
 * picture) only to those, which is what lets us skip their APIs and keys. Every redirect hop is checked like an image's.
 */
async function fetchPage(url: string) {
  let at = url;
  for (let hop = 0; hop < 5; hop++) {
    if (!fetchableUrl(at)) return null;
    const res = await fetch(at, {
      redirect: 'manual',
      headers: { 'User-Agent': 'facebookexternalhit/1.1', Accept: 'text/html', 'Accept-Language': 'de,en;q=0.8' },
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null);
    if (!res) return null;
    const next = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && next) {
      at = new URL(next, at).toString();
      continue;
    }
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('html')) return null;
    const parts = await readCapped(res, MAX_PAGE_BYTES, true).catch(() => null);
    if (!parts) return null;
    const text = new TextDecoder(); // no Buffer in the Convex runtime
    return { html: parts.map((p) => text.decode(p, { stream: true })).join('') + text.decode(), finalUrl: at };
  }
  return null;
}

/** Scheduled by `add`. A page we can't read still becomes a card: its host as the source, no picture. */
export const preview = internalAction({
  args: { id: v.id('links') },
  handler: async (ctx, { id }) => {
    const link = await ctx.runQuery(internal.links.get, { id });
    if (!link) return;
    const page = await fetchPage(link.url);
    // vm.tiktok.com short links resolve to /@handle/video/…: read the handle from where we ended up.
    const preview = page ? readPreview(page.html, page.finalUrl) : null;
    if (!page) console.warn(`link preview failed: ${id}`);
    // Short links (vm.tiktok.com/…, instagram.com/share/…) become the post's own address: that is what the app claims.
    const resolved = page && link.platform !== 'web' && page.finalUrl !== link.url ? cleanLink(page.finalUrl) : undefined;
    await ctx.runMutation(internal.links.savePreview, { id, url: link.url, title: preview?.title, source: preview?.source, imageUrl: preview?.image, resolved });
  },
});
