// "Join mitda" and "Das ist mein Place" requests, venue side (docs/tech/MANAGE.md). Admin side: convex/admin.ts.
import { ConvexError, v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type QueryCtx } from './_generated/server';
import { authUserId, claimable, membershipOf, requireUser } from './lib/access';
import { emailValue, isBanned } from './lib/bans';
import { requireCity } from './lib/city';
import { isDisposable } from './lib/disposable';
import { env } from './lib/env';
import { isEmail, normalEmail } from './lib/loginCode';
import { text } from './lib/manage';
import { caller, hit } from './lib/rateLimit';
import { mailTo } from './lib/send';
import { DAY, HOUR } from './lib/time';


const MAX_PENDING = 3;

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
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const fields = {
      venueName: text(args.venueName, 2, 80, 'bad venue name'),
      address: text(args.address, 5, 200, 'bad address'),
      ...contactFields(args),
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
      title: 'Danke, ist angekommen.',
      lines: [
        `Wir schauen uns ${fields.venueName} an und melden uns, meist innerhalb von zwei Werktagen. Passt alles, kommt von uns ein Link, mit dem Sie Ihr Konto anlegen und loslegen.`,
      ],
      after: [{ text: 'Was mitda für Places kostet und was nicht:', link: { label: 'Partnerbedingungen', url: `${env.SITE_URL}/legal/partners` } }],
      footer: 'Sie haben nichts angefragt? Dann antworten Sie kurz auf diese Mail, wir löschen die Anfrage.',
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
