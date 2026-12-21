// A Place's link page, mitda.de/@handle (docs/tech/PLACE_LINK.md): the page a Place puts in its Instagram bio. Its
// events, deal and hours are the Place's own (places.ts `placeView`); the Place adds a handle, a colour, a logo, a
// sentence and its links. Those are live at once and looked at afterwards (the inbox's `look` lane, kind 'page').
// Counts only: nothing about who looked or tapped.
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { audit, gateManager, membershipOf, optionalUser, requireAdmin } from './lib/access';
import { claimKey, clearClaim } from './lib/inbox';
import { checkReason } from './lib/manage';
import { checkColor, checkHandle, checkLine, checkLinks, hitOnceKey, isHitKind, LEADS, pageChanges, parseHandle, suggestHandle, sumHits, type Lead, type PageLink } from './lib/placePage';
import { dayOf } from './lib/pulse';
import { tryHit } from './lib/rateLimit';
import { post, threadFor } from './lib/thread';
import { DAY, MIN } from './lib/time';
import { imageDoc } from './manage';
import { placeView } from './places';

/** The outer limit per IP, over all pages: a script does not get far. */
const HITS_PER_10_MIN = 120;

const byHandle = (ctx: QueryCtx, handle: string) =>
  ctx.db
    .query('places')
    .withIndex('by_handle', (q) => q.eq('handle', handle))
    .unique();

/** The venue's own place behind an id from a URL, with the access it was reached by; a malformed or foreign id is null. */
async function ownPlace(ctx: QueryCtx, organizerId: string, placeId: string) {
  const access = await gateManager(ctx, organizerId);
  const id = ctx.db.normalizeId('places', placeId);
  const place = id ? await ctx.db.get(id) : null;
  return place?.organizerId === access.organizer._id ? { access, place } : null;
}

/** Before a Place is live its page is its team's (and an admin's) to look at; to everyone else it does not exist. */
async function mayPreview(ctx: QueryCtx, organizerId: Doc<'places'>['organizerId']) {
  const user = await optionalUser(ctx);
  if (!user) return false;
  return user.isAdmin || (!!organizerId && !!(await membershipOf(ctx, user._id, organizerId)));
}

const leadOf = (place: Doc<'places'>): Lead => LEADS.find((l) => l === place.pageLead) ?? 'event';

/** What only the link page has of a Place, for the page itself, the form's preview and our look at it. */
export async function pageOf(ctx: QueryCtx, place: Doc<'places'>) {
  return {
    color: place.pageColor ?? null,
    line: place.pageLine ?? null,
    lead: leadOf(place),
    logo: place.pageLogoId ? await ctx.storage.getUrl(place.pageLogoId) : null,
    links: (place.pageLinks ?? []) as PageLink[],
    bookingUrl: place.bookingUrl ?? null,
    phone: place.phone ?? null,
  };
}

/**
 * mitda.de/@handle: the Place as its public page shows it, plus what only the link page has. Null: no such page.
 * `preview`: the Place is not live yet and the viewer is on its team; the page goes public with the Place.
 */
export const get = query({
  args: { segment: v.string(), now: v.number() },
  handler: async (ctx, { segment, now }) => {
    const handle = parseHandle(segment.slice(0, 120));
    const place = handle ? await byHandle(ctx, handle) : null;
    if (!handle || !place) return null;
    const preview = place.status !== 'published';
    if (preview && !(await mayPreview(ctx, place.organizerId))) return null;
    return { ...(await placeView(ctx, place, now)), handle, preview, ...(await pageOf(ctx, place)) };
  },
});

/** One view or tap, today (UTC). Internal: the page counts via POST /hit (convex/http.ts), which sees the IP and drops bots. */
export const count = internalMutation({
  args: { handle: v.string(), what: v.string(), ipHash: v.string() },
  handler: async (ctx, { handle, what, ipHash }) => {
    const parsed = parseHandle(`@${handle}`);
    const place = parsed ? await byHandle(ctx, parsed) : null;
    if (!isHitKind(what) || place?.status !== 'published') return;
    if (!(await tryHit(ctx, `hit:${ipHash}`, HITS_PER_10_MIN, 10 * MIN))) return;
    const day = dayOf(Date.now());
    // One per visitor, kind and day: a reload must not push a Place's number up.
    // shortcut: everyone behind one IP (a dorm's Wi-Fi) counts once a day; count per device once guests send a token.
    if (!(await tryHit(ctx, hitOnceKey(day, place._id, what, ipHash), 1, DAY))) return;
    // shortcut: one row per place, kind and day, so two hits in the same instant conflict and Convex retries; fine at a bar's volume.
    const row = (await ctx.db.query('pageHits').withIndex('by_place_day', (q) => q.eq('placeId', place._id).eq('day', day)).collect()).find((r) => r.what === what);
    if (row) await ctx.db.patch(row._id, { count: row.count + 1 });
    else await ctx.db.insert('pageHits', { placeId: place._id, what, day, count: 1 });
  },
});

/**
 * "Dein Link" in Mein Place: the page's settings, a handle to start from, the Place as the page shows it (for the
 * form's live preview) and the hits of the last 30 days per kind.
 */
export const forPlace = query({
  args: { organizerId: v.string(), placeId: v.string(), now: v.number() },
  handler: async (ctx, { organizerId, placeId, now }) => {
    const own = await ownPlace(ctx, organizerId, placeId);
    if (!own) return null;
    const { place } = own;
    const since = dayOf(now - 29 * DAY);
    const rows = await ctx.db
      .query('pageHits')
      .withIndex('by_place_day', (q) => q.eq('placeId', place._id).gte('day', since))
      .collect();
    const suggested = suggestHandle(place.name);
    return {
      published: place.status === 'published',
      handle: place.handle ?? null,
      // Offered only while nobody has it.
      suggested: !place.handle && suggested && !(await byHandle(ctx, suggested)) ? suggested : null,
      view: await placeView(ctx, place, now),
      ...(await pageOf(ctx, place)),
      hits: sumHits(rows, since),
    };
  },
});

/** While the Place types its name: is it one we take, and is it free? */
export const handleState = query({
  args: { organizerId: v.string(), placeId: v.string(), handle: v.string() },
  handler: async (ctx, { organizerId, placeId, handle: raw }) => {
    const own = await ownPlace(ctx, organizerId, placeId);
    if (!own) return 'bad' as const;
    let handle: string;
    try {
      handle = checkHandle(raw.slice(0, 60));
    } catch {
      return 'bad' as const;
    }
    const holder = await byHandle(ctx, handle);
    return holder && holder._id !== own.place._id ? ('taken' as const) : ('free' as const);
  },
});

const wrap = <T>(run: () => T): T => {
  try {
    return run();
  } catch (e) {
    throw new ConvexError((e as Error).message);
  }
};

/**
 * Saves the page's settings; what is not sent stays. `null` clears colour, sentence and logo. Everything is live at
 * once, for every Place (owner, 2026-12-15); a new link, sentence or logo of a venue puts the page into our `look` lane.
 * Throws 'bad handle', 'handle taken', 'bad color', 'bad line', 'bad links', 'bad url', 'bad label', 'bad image'.
 */
export const save = mutation({
  args: {
    organizerId: v.string(),
    placeId: v.string(),
    handle: v.optional(v.string()),
    color: v.optional(v.union(v.string(), v.null())),
    line: v.optional(v.union(v.string(), v.null())),
    lead: v.optional(v.string()),
    logoId: v.optional(v.union(v.id('_storage'), v.null())),
    links: v.optional(v.array(v.object({ id: v.string(), kind: v.string(), label: v.optional(v.string()), url: v.string() }))),
  },
  handler: async (ctx, { organizerId, placeId, handle: rawHandle, color, line: rawLine, lead: rawLead, logoId, links: rawLinks }) => {
    const own = await ownPlace(ctx, organizerId, placeId);
    if (!own) throw new ConvexError('not found');
    const { place, access } = own;
    const handle = rawHandle === undefined ? undefined : wrap(() => checkHandle(rawHandle));
    if (handle) {
      const holder = await byHandle(ctx, handle);
      if (holder && holder._id !== place._id) throw new ConvexError('handle taken');
    }
    const pageColor = color ? wrap(() => checkColor(color)) : undefined;
    const pageLine = rawLine === undefined ? place.pageLine : wrap(() => checkLine(rawLine));
    const pageLinks = rawLinks === undefined ? ((place.pageLinks ?? []) as PageLink[]) : wrap(() => checkLinks(rawLinks));
    // A new logo goes through the image checks: a picture, fresh, and the old one deleted (manage.ts `imageDoc`).
    const pageLogoId = logoId === undefined ? place.pageLogoId : (await imageDoc(ctx, { imageId: logoId ?? undefined }, { imageId: place.pageLogoId })).imageId;
    const lead = rawLead === undefined ? undefined : LEADS.find((l) => l === rawLead);
    if (rawLead !== undefined && !lead) throw new ConvexError('bad lead');
    // An admin's own save is looked at already.
    const fresh = access.asAdmin ? [] : pageChanges({ links: place.pageLinks as PageLink[] | undefined, line: place.pageLine, logo: place.pageLogoId }, { links: pageLinks, line: pageLine, logo: pageLogoId });
    // What is still on the page of what waited, plus what is new now.
    const kept = (place.pageNew ?? []).filter((k) => (k === 'line' ? !!pageLine : k === 'logo' ? !!pageLogoId : pageLinks.some((l) => l.id === k)));
    const pageNew = [...new Set([...kept, ...fresh])];
    await ctx.db.patch(place._id, {
      ...(handle !== undefined && { handle }),
      ...(color !== undefined && { pageColor }),
      ...(lead && { pageLead: lead === 'event' ? undefined : lead }),
      pageLine,
      pageLinks: pageLinks.length ? pageLinks : undefined,
      pageLogoId,
      pageNew: pageNew.length ? pageNew : undefined,
      pageUnseen: pageNew.length ? true : undefined,
    });
    await audit(ctx, access, 'place.page', { organizerId: access.organizer._id, target: place._id, detail: [handle && `@${handle}`, ...fresh].filter(Boolean).join(', ') });
    return { handle: handle ?? place.handle ?? null };
  },
});

// Our look at a page (docs/tech/ADMIN.md "Inbox", lane `look`, kind 'page').

async function lookedAt(ctx: MutationCtx, id: string) {
  const user = await requireAdmin(ctx);
  const placeId = ctx.db.normalizeId('places', id);
  const place = placeId ? await ctx.db.get(placeId) : null;
  if (!place) throw new ConvexError('not found');
  return { user, place };
}

/** "Gesehen": the page leaves the `look` lane. */
export const seen = mutation({
  args: { placeId: v.string() },
  handler: async (ctx, { placeId }) => {
    const { user, place } = await lookedAt(ctx, placeId);
    await ctx.db.patch(place._id, { pageUnseen: undefined, pageNew: undefined });
    await clearClaim(ctx, claimKey('look', placeId, 'page'));
    await audit(ctx, { user }, 'admin.page.seen', { organizerId: place.organizerId, target: placeId });
  },
});

/**
 * Takes one thing off a page: a link (by its id), the sentence ('line') or the logo ('logo'). The Place gets `reason`
 * as a message. Its level stays: a link that does not fit is no reason to review its events again (owner, 2026-12-15).
 * The card stays until "Gesehen".
 */
export const take = mutation({
  args: { placeId: v.string(), item: v.string(), reason: v.string() },
  handler: async (ctx, { placeId, item, reason }) => {
    const { user, place } = await lookedAt(ctx, placeId);
    const body = checkReason(reason);
    if (!body) throw new ConvexError('bad reason');
    const links = (place.pageLinks ?? []).filter((l) => l.id !== item);
    const logo = item === 'logo' ? place.pageLogoId : undefined;
    await ctx.db.patch(place._id, {
      ...(item === 'line' ? { pageLine: undefined } : item === 'logo' ? { pageLogoId: undefined } : { pageLinks: links.length ? links : undefined }),
      pageNew: (place.pageNew ?? []).filter((k) => k !== item),
    });
    if (logo) await ctx.storage.delete(logo as Id<'_storage'>);
    if (place.organizerId) await post(ctx, await threadFor(ctx, { organizerId: place.organizerId }), { from: 'admin', userId: user._id, body, about: { kind: 'place', id: placeId, title: place.name } });
    await audit(ctx, { user }, 'admin.page.take', { organizerId: place.organizerId, target: placeId, detail: `${item}: ${body}` });
  },
});
