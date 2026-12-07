// "Join mitda" and "Das ist mein Place" requests, venue side (docs/tech/MANAGE.md). Admin side: convex/admin.ts.
import { ConvexError, v } from 'convex/values';

import { components } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { authUserId, claimable, membershipOf, requireUser } from './lib/access';
import { emailValue, isBanned } from './lib/bans';
import { requireCity } from './lib/city';
import { isDisposable } from './lib/disposable';
import { env } from './lib/env';
import { isEmail, normalEmail } from './lib/loginCode';
import { checkCoords, text } from './lib/manage';
import { caller, hit } from './lib/rateLimit';
import { mailTo } from './lib/send';
import { DAY, HOUR } from './lib/time';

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
    return ctx.db.insert('requests', { kind: 'join', userId: user._id, cityId: city._id, status: 'pending', ...fields });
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
    const email = normalEmail(args.email);
    if (!isEmail(email)) throw new ConvexError('bad email');
    if (isDisposable(email)) throw new ConvexError('disposable email');
    const phone = text(args.phone ?? '', 0, 40, 'bad phone');
    const fields = {
      venueName: text(args.venueName, 2, 80, 'bad venue name'),
      address: text(args.address, 5, 200, 'bad address'),
      ...contactFields({ contactName: args.contactName, contact: phone ? `${email} · ${phone}` : email, message: args.message }),
      ...kindOf(args.category),
      ...spotOf(args),
    };
    if (args.website) return 'sent';
    const who = await caller(ctx);
    await hit(ctx, `apply:${who.key}`, who.user ? 10 : 5, HOUR);
    const value = await emailValue(email);
    await hit(ctx, `apply-mail:${value}`, 3, DAY);
    if (await isBanned(ctx, value)) return 'sent';
    if (!args.citySlug) throw new ConvexError('no city');
    const city = await requireCity(ctx, args.citySlug);
    const userId = await authUserId(ctx);
    if (userId && (await pendingOf(ctx, userId)).length >= MAX_PENDING) throw new ConvexError('too many requests');
    await ctx.db.insert('requests', { kind: 'join', ...(userId && { userId }), email, cityId: city._id, status: 'pending', ...fields });
    await mailTo(ctx, email, 'Ihre Anfrage ist da', {
      preheader: `Wir melden uns zu ${fields.venueName}, meist innerhalb von zwei Werktagen.`,
      title: 'Danke. Ist angekommen.',
      lines: [
        `Wir schauen uns ${fields.venueName} an und melden uns, meist innerhalb von zwei Werktagen. Passt alles, kommt von uns ein Link, mit dem Sie Ihr Konto anlegen und loslegen.`,
      ],
      after: [{ text: 'Was mitda für Places kostet und was nicht:', link: { label: 'Partnerbedingungen', url: `${env.SITE_URL}/legal/partners` } }],
      footer: 'Sie haben nichts angefragt? Dann antworten Sie kurz auf diese Mail, wir löschen die Anfrage.',
      formal: true,
    });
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
    const address = row.kind === 'join' ? text(args.address ?? row.address, 5, 200, 'bad address') : row.address;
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
      status: r.status,
      rejectReason: r.rejectReason ?? null,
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
