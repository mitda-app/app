// "Join mitda" and "Das ist mein Place" requests, venue side (docs/tech/MANAGE.md). Admin side: convex/admin.ts.
import { ConvexError, v } from 'convex/values';

import { components } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { authUserId, claimable, membershipOf, requireUser } from './lib/access';
import { emailValue, isBanned } from './lib/bans';
import { cityBySlug, requireCity } from './lib/city';
import { isDisposable } from './lib/disposable';
import { env } from './lib/env';
import { isEmail, normalEmail } from './lib/loginCode';
import { hasLink } from './lib/description';
import { imageFor } from './lib/images';
import { checkCoords, text } from './lib/manage';
import { placeGaps } from './lib/placeGaps';
import { addNote, firstEvent, followUpOpen, guestGaps } from './lib/requests';
import { MIN_QUERY, ranked, type Fields } from './lib/search';
import { caller, hit } from './lib/rateLimit';
import { requestReceivedMail } from './lib/mail';
import { langOf } from './lib/notify';
import { mailTo } from './lib/send';
import { DAY, HOUR } from './lib/time';
import { worthSoon } from './worth';

const MAX_PENDING = 3;

/** Where the picked address suggestion is (join only): both or neither, and real coordinates. */
function spotOf(a: { lat?: number; lng?: number }) {
  if ((a.lat === undefined) !== (a.lng === undefined)) throw new ConvexError('bad coordinates');
  checkCoords(a.lat, a.lng);
  return a.lat === undefined ? {} : { lat: a.lat, lng: a.lng! };
}

const spotArgs = { lat: v.optional(v.number()), lng: v.optional(v.number()) };

function contactFields(args: { contactName: string; contact: string; message?: string }) {
  // The message keeps its line breaks, so it skips text()'s whitespace collapse.
  const message = args.message?.trim();
  if (message && message.length > 500) throw new ConvexError('bad message');
  return {
    contactName: text(args.contactName, 2, 80, 'bad contact name'),
    contact: text(args.contact, 3, 120, 'bad contact'),
    message: message || undefined,
  };
}

/** The kind of place (bar, club, …) from the join forms: a short label, or nothing ("something else"). */
function kindOf(category: string | undefined) {
  return category?.trim() ? { category: text(category, 1, 40, 'bad categories') } : {};
}

function pendingOf(ctx: QueryCtx, userId: Id<'users'>) {
  return ctx.db
    .query('requests')
    .withIndex('by_user_status', (q) => q.eq('userId', userId).eq('status', 'pending'))
    .take(MAX_PENDING);
}

/**
 * The door of every public form without an account (also convex/enquiries.ts): a real, not disposable address, the
 * honeypot `website`, the limits per caller and per address (counted under `form`) and bans. Returns the address, or
 * null for a bot or a banned address: the form then answers as if it had worked.
 */
export async function publicSender(ctx: MutationCtx, form: 'apply' | 'enquiry', args: { email: string; website?: string }) {
  const email = normalEmail(args.email);
  if (!isEmail(email)) throw new ConvexError('bad email');
  if (isDisposable(email)) throw new ConvexError('disposable email');
  if (args.website) return null;
  const who = await caller(ctx);
  await hit(ctx, `${form}:${who.key}`, who.user ? 10 : 5, HOUR);
  const value = await emailValue(email);
  await hit(ctx, `${form}-mail:${value}`, 3, DAY);
  return (await isBanned(ctx, value)) ? null : email;
}

/** What the partner forms ask beside the address: who writes, a phone number, and the answers as lines of text. All optional. */
export const detailArgs = { contactName: v.optional(v.string()), phone: v.optional(v.string()), note: v.optional(v.string()) };
export function detailsOf(args: { contactName?: string; phone?: string; note?: string }) {
  const note = args.note?.trim() ?? '';
  if (note.length > 1500) throw new ConvexError('bad message');
  return { name: text(args.contactName ?? '', 0, 80, 'bad contact name'), phone: text(args.phone ?? '', 0, 40, 'bad phone'), note };
}

export const submitJoin = mutation({
  args: {
    cityId: v.optional(v.id('cities')),
    citySlug: v.optional(v.string()),
    venueName: v.string(),
    address: v.string(),
    contactName: v.string(),
    contact: v.string(),
    message: v.optional(v.string()),
    category: v.optional(v.string()),
    ...spotArgs,
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await hit(ctx, `join:${user._id}`, 20, DAY); // taking one back and sending it again must not be free
    const fields = {
      venueName: text(args.venueName, 2, 80, 'bad venue name'),
      address: text(args.address, 5, 200, 'bad address'),
      ...contactFields(args),
      ...kindOf(args.category),
      ...spotOf(args),
    };
    const { cityId, citySlug } = args;
    const city = cityId ? await ctx.db.get(cityId) : citySlug ? await requireCity(ctx, citySlug) : null;
    if (!city) throw new ConvexError('no city');
    if ((await pendingOf(ctx, user._id)).length >= MAX_PENDING) throw new ConvexError('too many requests');
    const id = await ctx.db.insert('requests', { kind: 'join', userId: user._id, cityId: city._id, status: 'pending', ...fields });
    await worthSoon(ctx, id);
    return id;
  },
});

/**
 * The join form on /for-places: no account needed (docs/tech/MANAGE.md "Public join form"). The owner account comes on
 * approval, through an invite link mailed to `email`. Signed in, the request is tied to the account as with submitJoin.
 * `website` is a honeypot: a field people never see, so a filled one is a bot, answered as if it worked.
 */
export const apply = mutation({
  args: {
    venueName: v.string(),
    address: v.string(),
    contactName: v.string(),
    email: v.string(),
    phone: v.optional(v.string()),
    message: v.optional(v.string()),
    website: v.optional(v.string()),
    citySlug: v.optional(v.string()),
    category: v.optional(v.string()),
    ...spotArgs,
  },
  handler: async (ctx, args): Promise<'sent'> => {
    const email = await publicSender(ctx, 'apply', args);
    if (!email) return 'sent';
    const phone = text(args.phone ?? '', 0, 40, 'bad phone');
    const fields = {
      venueName: text(args.venueName, 2, 80, 'bad venue name'),
      address: text(args.address, 5, 200, 'bad address'),
      ...contactFields({ contactName: args.contactName, contact: phone ? `${email} · ${phone}` : email, message: args.message }),
      ...kindOf(args.category),
      ...spotOf(args),
    };
    if (!args.citySlug) throw new ConvexError('no city');
    const city = await requireCity(ctx, args.citySlug);
    const userId = await authUserId(ctx);
    if (userId && (await pendingOf(ctx, userId)).length >= MAX_PENDING) throw new ConvexError('too many requests');
    await worthSoon(ctx, await ctx.db.insert('requests', { kind: 'join', ...(userId && { userId }), email, cityId: city._id, status: 'pending', ...fields }));
    // Signed in: the account's language. Else German (the form's address has no account).
    const receipt = requestReceivedMail(hasLink(fields.venueName) ? '' : fields.venueName, env.SITE_URL, langOf(userId && (await ctx.db.get(userId))?.lang));
    await mailTo(ctx, 'request', email, receipt.subject, receipt.mail, 2000, { standIn: true });
    return 'sent';
  },
});

/** A rejected request from the public form names someone without an account: gone this long after the decision. */
export const FORGET_AFTER = 180 * DAY;

export const forget = internalMutation({
  args: { id: v.id('requests') },
  handler: async (ctx, { id }) => {
    const row = await ctx.db.get(id);
    if (row?.status === 'rejected' && !row.userId) await ctx.db.delete(id);
  },
});

export const submitClaim = mutation({
  args: { placeId: v.string(), contactName: v.string(), contact: v.string(), message: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await hit(ctx, `join:${user._id}`, 20, DAY);
    const fields = contactFields(args);
    const placeId = ctx.db.normalizeId('places', args.placeId);
    const place = placeId ? await ctx.db.get(placeId) : null;
    if (!place || place.status !== 'published') throw new ConvexError('no place');
    if (!(await claimable(ctx, place))) throw new ConvexError('already claimed');
    const pending = await pendingOf(ctx, user._id);
    if (pending.some((r) => r.placeId === place._id)) throw new ConvexError('already requested');
    if (pending.length >= MAX_PENDING) throw new ConvexError('too many requests');
    return ctx.db.insert('requests', {
      kind: 'claim',
      userId: user._id,
      cityId: place.cityId,
      placeId: place._id,
      venueName: place.name,
      address: place.address,
      status: 'pending',
      ...fields,
    });
  },
});

/** The caller's own request while it still waits for us; anything else is "no request". */
async function ownPending(ctx: MutationCtx, requestId: string) {
  const user = await requireUser(ctx);
  const id = ctx.db.normalizeId('requests', requestId);
  const row = id ? await ctx.db.get(id) : null;
  if (!row || row.userId !== user._id || row.status !== 'pending') throw new ConvexError('no request');
  return row;
}

/**
 * Change a join request that still waits (a claim is about a listed place: only its contact can change). A new picked
 * position (`lat`/`lng`) replaces the old one; a changed address without one drops it (it was the old address's).
 */
export const update = mutation({
  args: {
    requestId: v.string(),
    venueName: v.optional(v.string()),
    address: v.optional(v.string()),
    category: v.optional(v.string()),
    contactName: v.string(),
    contact: v.string(),
    message: v.optional(v.string()),
    ...spotArgs,
  },
  handler: async (ctx, args) => {
    const row = await ownPending(ctx, args.requestId);
    const spot = spotOf(args);
    // 2 like `start`'s `where` (a town is enough), or a lead could never be changed.
    const address = row.kind === 'join' ? text(args.address ?? row.address, 2, 200, 'bad address') : row.address;
    await ctx.db.patch(row._id, {
      ...contactFields(args),
      ...(row.kind === 'join' && {
        venueName: text(args.venueName ?? row.venueName, 2, 80, 'bad venue name'),
        address,
        category: kindOf(args.category).category, // unset = "something else"
        ...(spot.lat !== undefined ? spot : address !== row.address && { lat: undefined, lng: undefined }),
      }),
    });
  },
});

/** Take a waiting request back: the row is gone, nothing for us to decide. */
export const cancel = mutation({
  args: { requestId: v.string() },
  handler: async (ctx, { requestId }) => ctx.db.delete((await ownPending(ctx, requestId))._id),
});

/** How long a request waits before its sender may ask for an answer, and between two asks. */
export const NUDGE_AFTER = DAY;

/** "Antwort anfordern": puts the request back on top of our queue. */
export const nudge = mutation({
  args: { requestId: v.string() },
  handler: async (ctx, { requestId }) => {
    const row = await ownPending(ctx, requestId);
    const now = Date.now();
    if (now - (row.nudgedAt ?? row._creationTime) < NUDGE_AFTER) throw new ConvexError('too early');
    await ctx.db.patch(row._id, { nudgedAt: now });
  },
});

/** What a request's contact fields start with: the account's name and, for a magic-link account, its address (Apple and Google keep none). */
export const prefill = query({
  args: {},
  handler: async (ctx) => {
    const userId = await authUserId(ctx);
    if (!userId) return null;
    return {
      name: (await ctx.db.get(userId))?.name ?? '',
      email: (await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, { userId })) ?? '',
    };
  },
});

/** The caller's own requests, newest first. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await authUserId(ctx);
    if (!userId) return [];
    const rows = await ctx.db
      .query('requests')
      .withIndex('by_user', (q) => q.eq('userId', userId))
      .order('desc')
      .take(50);
    return rows.map((r) => ({
      _id: r._id,
      _creationTime: r._creationTime,
      kind: r.kind,
      placeId: r.placeId ?? null,
      venueName: r.venueName,
      address: r.address,
      noPlace: r.noPlace ?? false,
      status: r.status,
      rejectReason: r.rejectReason ?? null,
      invited: r.invited ?? false, // approved: the invite is in the mailbox it named
      category: r.category ?? null,
      reviewedAt: r.reviewedAt ?? null,
      // The sender's own words, so a waiting request can be changed.
      contactName: r.contactName,
      contact: r.contact,
      message: r.message ?? null,
      nudgedAt: r.nudgedAt ?? null,
    }));
  },
});

/** What the "Das ist mein Place" button on a place page shows. null = no such published place. */
export const claimState = query({
  args: { placeId: v.string() },
  handler: async (ctx, args) => {
    const placeId = ctx.db.normalizeId('places', args.placeId);
    const place = placeId ? await ctx.db.get(placeId) : null;
    if (!place || place.status !== 'published') return null;
    const userId = await authUserId(ctx);
    // A place of the house organizer counts as unowned (docs/tech/MANAGE.md "House organizer").
    if (!(await claimable(ctx, place))) {
      const member = userId && place.organizerId && (await membershipOf(ctx, userId, place.organizerId));
      return member ? ('mine' as const) : ('claimed' as const);
    }
    const pending = userId ? await pendingOf(ctx, userId) : [];
    return pending.some((r) => r.placeId === place._id) ? ('pending' as const) : ('claimable' as const);
  },
});

// The lead flow of /for-places (docs/tech/MANAGE.md "Lead flow"): find the own Place, leave an address, done.

/** A listed Place as its owner sees it before joining: what guests see, what they miss, and whether someone runs it already. */
async function listingOf(ctx: QueryCtx, place: Doc<'places'>) {
  return {
    _id: place._id,
    name: place.name,
    address: place.address,
    category: place.categories[0] ?? null,
    image: (await imageFor(ctx, place)).image,
    gaps: guestGaps(placeGaps(place)),
    taken: !(await claimable(ctx, place)),
  };
}

const LOOKUP_LIMIT = 5;

/**
 * The city's published Places by name (the address counts too), best first, one typo allowed only when nothing fits as
 * typed. Also the event form's "Anderer Place" (`manage.searchPlaces`).
 * shortcut: scans the city's places (up to 1000) per search like `search.find`; a search index past that.
 */
export async function placesNamed(ctx: QueryCtx, cityId: Id<'cities'>, typed: string) {
  const words = typed.trim().slice(0, 80);
  if (words.length < MIN_QUERY) return [];
  const places = await ctx.db
    .query('places')
    .withIndex('by_city_status', (q) => q.eq('cityId', cityId).eq('status', 'published'))
    .take(1000);
  const fields = (p: Doc<'places'>): Fields => ({ title: [p.name], text: [p.address] });
  const found = ranked(words, places, fields, { limit: LOOKUP_LIMIT });
  const hits = found.length ? found : ranked(words, places, fields, { limit: LOOKUP_LIMIT, typos: true });
  return hits.map((x) => x.item);
}

/** "Wie heißt Ihr Place?" Public: it only reads what the place page shows anyway. */
export const lookup = query({
  args: { citySlug: v.string(), text: v.string() },
  handler: async (ctx, args) => {
    const city = await cityBySlug(ctx, args.citySlug);
    return city ? Promise.all((await placesNamed(ctx, city._id, args.text)).map((p) => listingOf(ctx, p))) : [];
  },
});

/** One listed Place for the flow's page (a link with its id). null = no such published Place. */
export const listing = query({
  args: { placeId: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId('places', args.placeId);
    const place = id ? await ctx.db.get(id) : null;
    return place?.status === 'published' ? listingOf(ctx, place) : null;
  },
});

/**
 * The lead: a Place, an address and what the form asked (`detailArgs`). `placeId`: a listed Place (a claim on it, name and address from the
 * listing); else `venueName` and `where` (a town or street is enough) make a join request. Same limits, address checks
 * and honeypot as `apply`, counted on the same keys. Returns the request's id for `more`, null when nothing was stored.
 */
export const start = mutation({
  args: {
    citySlug: v.string(),
    email: v.string(),
    placeId: v.optional(v.string()),
    venueName: v.optional(v.string()),
    where: v.optional(v.string()),
    ...detailArgs,
    website: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<'requests'> | null> => {
    const details = detailsOf(args);
    const typed = args.placeId ? null : { venueName: text(args.venueName ?? '', 2, 80, 'bad venue name'), address: text(args.where ?? '', 2, 200, 'bad address') };
    const email = await publicSender(ctx, 'apply', args);
    if (!email) return null;
    const city = await requireCity(ctx, args.citySlug);
    const placeId = args.placeId ? ctx.db.normalizeId('places', args.placeId) : null;
    const place = placeId ? await ctx.db.get(placeId) : null;
    if (!typed && (!place || place.status !== 'published' || place.cityId !== city._id)) throw new ConvexError('no place');
    if (place && !(await claimable(ctx, place))) throw new ConvexError('already claimed');
    const message = details.note || undefined;
    return lead(ctx, city._id, email, details, typed ? { kind: 'join', ...typed, message } : { kind: 'claim', placeId: place!._id, venueName: place!.name, address: place!.address, message });
  },
});

/** Stores a lead (tied to the account when signed in) and mails its receipt. */
async function lead(ctx: MutationCtx, cityId: Id<'cities'>, email: string, { name, phone }: { name: string; phone: string }, fields: Pick<Doc<'requests'>, 'kind' | 'placeId' | 'venueName' | 'address' | 'noPlace' | 'message'>, named = true) {
  const userId = await authUserId(ctx);
  if (userId && (await pendingOf(ctx, userId)).length >= MAX_PENDING) throw new ConvexError('too many requests');
  const id = await ctx.db.insert('requests', { ...fields, ...(userId && { userId }), email, cityId, status: 'pending', contactName: name, contact: phone ? `${email} · ${phone}` : email });
  await worthSoon(ctx, id);
  // Not `named`: the stored name is only the address's first half, so the mail names nothing.
  const receipt = requestReceivedMail(named && !hasLink(fields.venueName) ? fields.venueName : '', env.SITE_URL, langOf(userId && (await ctx.db.get(userId))?.lang));
  await mailTo(ctx, 'request', email, receipt.subject, receipt.mail, 2000, { standIn: true });
  return id;
}

/**
 * The lead of /for-organizers: someone who puts on events without a Place of their own (a collective, a Fachschaft, an
 * agency). What they are called, their first event and what the form asked; without a name the event's title stands in,
 * then the address before the @. As `start`: same door, same budget, same return.
 */
export const organizer = mutation({
  args: { citySlug: v.string(), email: v.string(), event: v.optional(v.string()), organizer: v.optional(v.string()), ...detailArgs, website: v.optional(v.string()) },
  handler: async (ctx, args): Promise<Id<'requests'> | null> => {
    const event = text(args.event ?? '', 0, 80, 'bad title');
    const organizerName = text(args.organizer ?? '', 0, 80, 'bad venue name');
    const details = detailsOf(args);
    const email = await publicSender(ctx, 'apply', args);
    if (!email) return null;
    const city = await requireCity(ctx, args.citySlug);
    const name = organizerName || event;
    const message = [firstEvent(event), details.note].filter(Boolean).join('\n') || undefined;
    return lead(ctx, city._id, email, details, { kind: 'join', noPlace: true, venueName: name || email.split('@')[0].slice(0, 80), address: '', message }, !!name);
  },
});

/**
 * After `start` or `organizer`: a name, a phone number, when to call; `venueName`: what the group or company is called,
 * only for a request without a Place. Only from the address the request was sent with, while it waits, within the hour
 * (`followUpOpen`): the id alone opens nothing.
 */
export const more = mutation({
  args: { id: v.string(), email: v.string(), contactName: v.optional(v.string()), phone: v.optional(v.string()), message: v.optional(v.string()), venueName: v.optional(v.string()) },
  handler: async (ctx, args): Promise<'saved'> => {
    const who = await caller(ctx);
    await hit(ctx, `apply-more:${who.key}`, 10, HOUR);
    const id = ctx.db.normalizeId('requests', args.id);
    const row = id ? await ctx.db.get(id) : null;
    if (!row || !followUpOpen(row, normalEmail(args.email), Date.now())) throw new ConvexError('no request');
    const name = text(args.contactName ?? '', 0, 80, 'bad contact name');
    const phone = text(args.phone ?? '', 0, 40, 'bad phone');
    const message = args.message?.trim();
    if (message && message.length > 500) throw new ConvexError('bad message');
    const venueName = row.noPlace && args.venueName?.trim() ? text(args.venueName, 2, 80, 'bad venue name') : undefined;
    await ctx.db.patch(row._id, {
      ...(name && { contactName: name }),
      ...(phone && { contact: `${row.email} · ${phone}` }),
      ...(message && { message: row.noPlace ? addNote(row.message, message) : message }),
      ...(venueName && { venueName }),
    });
    return 'saved';
  },
});
