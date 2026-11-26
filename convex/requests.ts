// "Join mitda" and "Das ist mein Laden" requests, venue side (docs/tech/MANAGE.md). Admin side: convex/admin.ts.
import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import { mutation, query, type QueryCtx } from './_generated/server';
import { claimable, requireUser } from './lib/access';

const MAX_PENDING = 3;

function text(raw: string, min: number, max: number, code: string) {
  const s = raw.trim();
  if (s.length < min || s.length > max) throw new ConvexError(code);
  return s;
}

function contactFields(args: { contactName: string; contact: string; message?: string }) {
  return {
    contactName: text(args.contactName, 2, 80, 'bad contact name'),
    contact: text(args.contact, 3, 120, 'bad contact'),
    message: text(args.message ?? '', 0, 500, 'bad message') || undefined,
  };
}

function pendingOf(ctx: QueryCtx, userId: Id<'users'>) {
  return ctx.db
    .query('requests')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .filter((q) => q.eq(q.field('status'), 'pending'))
    .take(MAX_PENDING);
}

export const submitJoin = mutation({
  args: {
    cityId: v.optional(v.id('cities')),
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
    const city = args.cityId ? await ctx.db.get(args.cityId) : await ctx.db.query('cities').first();
    if (!city) throw new ConvexError('no city');
    if ((await pendingOf(ctx, user._id)).length >= MAX_PENDING) throw new ConvexError('too many requests');
    return ctx.db.insert('requests', { kind: 'join', userId: user._id, cityId: city._id, status: 'pending', ...fields });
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
    const userId = await getAuthUserId(ctx);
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

/** What the "Das ist mein Laden" button on a place page shows. null = no such published place. */
export const claimState = query({
  args: { placeId: v.string() },
  handler: async (ctx, args) => {
    const placeId = ctx.db.normalizeId('places', args.placeId);
    const place = placeId ? await ctx.db.get(placeId) : null;
    if (!place || place.status !== 'published') return null;
    const userId = await getAuthUserId(ctx);
    // A place of the house organizer counts as unowned (docs/tech/MANAGE.md "House organizer").
    if (!(await claimable(ctx, place))) {
      const member =
        userId &&
        (await ctx.db
          .query('memberships')
          .withIndex('by_user', (q) => q.eq('userId', userId))
          .filter((q) => q.eq(q.field('organizerId'), place.organizerId))
          .first());
      return member ? ('mine' as const) : ('claimed' as const);
    }
    const pending = userId ? await pendingOf(ctx, userId) : [];
    return pending.some((r) => r.placeId === place._id) ? ('pending' as const) : ('claimable' as const);
  },
});
