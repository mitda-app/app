// Admin and team controls inside the guest app (src/screens/here): who may act on what, the facts an admin wants on
// a page, and "Warum hier?", an item's rank told from the very code the feed ranks with (convex/lib/rank.ts `rank`
// over `feed.eventRow` / `feed.placeRow`). Read-only: the actions are the dashboard's own mutations.
import { v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { query, type QueryCtx } from './_generated/server';
import { eventRow, placeRow } from './feed';
import { membershipOf, optionalUser, requireAdmin, roleCovers } from './lib/access';
import { dealAt, dealOn } from './lib/deals';
import { rank } from './lib/rank';
import { CITY_TZ, nightOf } from './lib/time';
import { trustOf } from './lib/trust';

const kind = v.union(v.literal('event'), v.literal('place'), v.literal('deal'), v.literal('series'));
type Kind = 'event' | 'place' | 'deal' | 'series';

/** A team member who may change its organizer's things: manager or owner of an active organizer (`requireRole` 'manager'). */
async function onTeam(ctx: QueryCtx, user: Doc<'users'>, organizerId: Id<'organizers'> | undefined) {
  if (!organizerId) return false;
  const [m, o] = await Promise.all([membershipOf(ctx, user._id, organizerId), ctx.db.get(organizerId)]);
  return !!m && roleCovers(m.role, 'manager') && o?.status === 'active';
}

/**
 * Who the viewer is to the controls: null for a guest; else admin or not, and the organizers and Places whose team
 * they are on, so a card knows without a query of its own whether its long-press gets "Verwalten".
 */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await optionalUser(ctx);
    if (!user) return null;
    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .take(50);
    // As `onTeam`, with the memberships in hand.
    const managed = await Promise.all(memberships.filter((m) => roleCovers(m.role, 'manager')).map((m) => ctx.db.get(m.organizerId)));
    const organizers = managed.flatMap((o) => (o?.status === 'active' ? [o._id] : []));
    if (!user.isAdmin && !organizers.length) return null;
    const places = await Promise.all(
      organizers.map((o) =>
        ctx.db
          .query('places')
          .withIndex('by_organizer', (q) => q.eq('organizerId', o))
          .take(100),
      ),
    );
    return { admin: !!user.isAdmin, organizers, places: places.flat().map((p) => p._id) };
  },
});

async function docOf(ctx: QueryCtx, k: Kind, id: string) {
  if (k === 'event') {
    const n = ctx.db.normalizeId('events', id);
    const e = n && (await ctx.db.get(n));
    return e ? { title: e.title, organizerId: e.organizerId, status: e.status as string, doc: e } : null;
  }
  if (k === 'place') {
    const n = ctx.db.normalizeId('places', id);
    const p = n && (await ctx.db.get(n));
    return p ? { title: p.name, organizerId: p.organizerId, status: p.status as string, doc: p } : null;
  }
  if (k === 'deal') {
    const n = ctx.db.normalizeId('deals', id);
    const d = n && (await ctx.db.get(n));
    return d ? { title: d.title, organizerId: (await ctx.db.get(d.placeId))?.organizerId, status: d.status as string, doc: d } : null;
  }
  const n = ctx.db.normalizeId('eventSeries', id);
  const s = n && (await ctx.db.get(n));
  return s ? { title: s.title, organizerId: s.organizerId, status: s.review ?? 'live', doc: s } : null;
}

/**
 * One thing as the controls see it, or null when the viewer may not act on it. `now`: for a Place whether it said
 * "Heute zu" for tonight. Admins also get the facts block: where it came from, its organizer's trust, last checked.
 */
export const item = query({
  args: { kind, id: v.string(), now: v.number() },
  handler: async (ctx, { kind: k, id, now }) => {
    const user = await optionalUser(ctx);
    const it = user && (await docOf(ctx, k, id));
    if (!user || !it) return null;
    const admin = !!user.isAdmin;
    const team = await onTeam(ctx, user, it.organizerId);
    if (!admin && !team) return null;
    const org = it.organizerId ? await ctx.db.get(it.organizerId) : null;
    let closedToday = false;
    if (k === 'place') {
      const p = it.doc as Doc<'places'>;
      const tz = (await ctx.db.get(p.cityId))?.timezone ?? CITY_TZ;
      const date = nightOf(now, tz);
      closedToday = p.hours?.exceptions?.some((e) => e.date === date && e.ranges.length === 0) ?? false;
    }
    const doc = it.doc as { source?: string; verifiedAt?: number };
    return {
      kind: k,
      id,
      title: it.title,
      status: it.status,
      organizerId: it.organizerId ?? null,
      admin,
      team,
      closedToday,
      facts: admin
        ? {
            source: doc.source ?? null,
            organizer: org?.name ?? null,
            // null: no organizer, curated by us.
            trust: org ? trustOf(org) : null,
            verifiedAt: doc.verifiedAt ?? null,
          }
        : null,
    };
  },
});

/**
 * "Warum hier?" (admins): how one event or Place ranks, from the same row the feed sends and the same `rank()` the
 * feed runs on the device, for a viewer who told us nothing (no age, interests, taste or position): what is the
 * item's own. What only a person adds (interests, taste, follows, distance, seen) the sheet names as such.
 */
export const rankOf = query({
  args: { kind: v.union(v.literal('event'), v.literal('place')), id: v.string(), now: v.number() },
  handler: async (ctx, { kind: k, id, now }) => {
    await requireAdmin(ctx);
    if (k === 'event') {
      const n = ctx.db.normalizeId('events', id);
      const e = n && (await ctx.db.get(n));
      if (!e) return null;
      const place = e.placeId ? await ctx.db.get(e.placeId) : null;
      const tz = (await ctx.db.get(e.cityId))?.timezone ?? CITY_TZ;
      const deal = place?.status === 'published' ? await dealAt(ctx, place._id, e.startsAt, tz) : null;
      const row = await eventRow(ctx, e, place, deal);
      const ranked = rank({ ...row, placeId: place?._id, deal: !!deal }, { now });
      return {
        ...ranked,
        tier: row.tier,
        tierFrom: e.tier ? ('own' as const) : place?.tier ? ('place' as const) : ('default' as const),
        proof: row.proof,
        hype: e.hype ?? null,
        override: e.hypeOverride ?? null,
        fitAgeMin: e.fitAgeMin ?? null,
        fitAgeMax: e.fitAgeMax ?? null,
        deal: !!deal,
        status: e.status as string,
      };
    }
    const n = ctx.db.normalizeId('places', id);
    const p = n && (await ctx.db.get(n));
    if (!p) return null;
    const tz = (await ctx.db.get(p.cityId))?.timezone ?? CITY_TZ;
    const deal = await dealOn(ctx, p._id, now, tz);
    const row = await placeRow(ctx, p, deal, null, now);
    const ranked = rank({ ...row, isPlace: true, placeId: p._id, deal: !!deal }, { now });
    return {
      ...ranked,
      tier: row.tier,
      tierFrom: p.tier ? ('own' as const) : ('default' as const),
      proof: row.proof,
      hype: p.hype ?? null,
      override: p.hypeOverride ?? null,
      fitAgeMin: null,
      fitAgeMax: null,
      deal: !!deal,
      status: p.status as string,
    };
  },
});
