// Search everywhere in the admin area (docs/tech/ADMIN.md "Shape"): one field finds venues, places, events, deals, users.
import { v } from 'convex/values';

import { components } from './_generated/api';
import type { Doc } from './_generated/dataModel';
import { mutation, query } from './_generated/server';
import { allPlaces, cityEvents } from './admin';
import { requireAdmin } from './lib/access';
import { cached } from './lib/cache';
import { cityBySlug } from './lib/city';
import { imageFor } from './lib/images';
import { matches, MIN_QUERY } from './lib/search';
import { DAY, deWhen, mondayOf } from './lib/time';

/**
 * What people searched for in the whole region and did not find (convex/search.ts `missed`): this week's words and the
 * three weeks before, the most asked first. `week`: how often this week.
 */
export const misses = query({
  args: { citySlug: v.string(), now: v.number() },
  handler: async (ctx, { citySlug, now }) => {
    await requireAdmin(ctx);
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return [];
    const monday = mondayOf(now, city.timezone);
    // shortcut: the first 2000 words of four weeks; page them when a region asks for more than that.
    const rows = await ctx.db
      .query('searchMisses')
      .withIndex('by_city_week_text', (q) => q.eq('cityId', city._id).gte('week', mondayOf(now - 21 * DAY, city.timezone)))
      .take(2000);
    const words = new Map<string, { text: string; week: number; total: number }>();
    for (const r of rows) {
      const w = words.get(r.text) ?? { text: r.text, week: 0, total: 0 };
      words.set(r.text, { ...w, week: w.week + (r.week === monday ? r.count : 0), total: w.total + r.count });
    }
    return [...words.values()].sort((a, b) => b.total - a.total || b.week - a.week || a.text.localeCompare(b.text, 'de')).slice(0, 200);
  },
});

/** Taken care of, or nothing we want: the word leaves the list (and comes back if it is asked for again). */
export const forgetMiss = mutation({
  args: { citySlug: v.string(), text: v.string() },
  returns: v.null(),
  handler: async (ctx, { citySlug, text }) => {
    await requireAdmin(ctx);
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return null;
    const rows = await ctx.db
      .query('searchMisses')
      .withIndex('by_city_week_text', (q) => q.eq('cityId', city._id))
      .filter((q) => q.eq(q.field('text'), text))
      .take(50);
    await Promise.all(rows.map((r) => ctx.db.delete(r._id)));
    return null;
  },
});

const HITS = 6; // per kind

type Hit = { kind: 'venue' | 'place' | 'event' | 'deal' | 'user'; id: string; title: string; subtitle: string | null; organizerId: string | null; status: string | null; image?: string | null; categories?: string[] };

// shortcut (all kinds): bounded reads (1000 venues, 1000 places per city, the next 500 published events and the latest
// 200 per status per city, the newest 1000 deals and users), matched in memory. Add search indexes when a table passes that.
export const find = query({
  args: { text: v.string(), now: v.number() },
  handler: async (ctx, { text, now }): Promise<Hit[]> => {
    await requireAdmin(ctx);
    const q = text.trim().slice(0, 100);
    if (q.length < MIN_QUERY) return [];
    const cities = await ctx.db.query('cities').collect();
    const tz = new Map(cities.map((c) => [c._id as string, c.timezone]));
    const [organizers, places, upcoming, latest, deals, users] = await Promise.all([
      ctx.db.query('organizers').take(1000),
      allPlaces(ctx, cities),
      Promise.all(
        cities.map((c) =>
          ctx.db
            .query('events')
            .withIndex('by_city_status_start', (r) => r.eq('cityId', c._id).eq('status', 'published').gte('startsAt', now))
            .take(500),
        ),
      ),
      Promise.all(cities.map((c) => cityEvents(ctx, c._id, 200, 'desc'))),
      ctx.db.query('deals').order('desc').take(1000),
      ctx.db.query('users').order('desc').take(1000),
    ]);
    const get = cached(ctx);
    // What is in the bin (convex/bin.ts) is found in the bin, not here.
    const first = <T>(rows: T[], fields: (r: T) => (string | undefined)[]) => rows.filter((r) => !(r as { binnedAt?: number }).binnedAt && matches(q, fields(r))).slice(0, HITS);

    // Events: upcoming soonest first, then past ones latest first.
    const seen = new Set<string>();
    const events = [...upcoming.flat(), ...latest.flat()]
      .filter((e) => !seen.has(e._id) && seen.add(e._id))
      .sort((a, b) => Number(b.startsAt >= now) - Number(a.startsAt >= now) || (a.startsAt >= now ? a.startsAt - b.startsAt : b.startsAt - a.startsAt));
    const byName = <T extends { name: string }>(rows: T[]) => [...rows].sort((a, b) => a.name.localeCompare(b.name, 'de'));
    const dealHits = await Promise.all(deals.filter((d) => !d.binnedAt).map(async (d) => ({ d, place: await get(d.placeId) })));

    return [
      ...first(byName(organizers), (o) => [o.name, o.contactName, o.contact]).map((o) => ({
        kind: 'venue' as const,
        id: o._id,
        title: o.name,
        subtitle: o.isHouse ? 'Redaktion' : o.contactName,
        organizerId: o._id,
        status: o.status,
      })),
      ...(await Promise.all(
        first(byName(places), (p) => [p.name, p.address]).map(async (p) => ({
          kind: 'place' as const,
          id: p._id,
          title: p.name,
          subtitle: p.address,
          organizerId: p.organizerId ?? null,
          status: p.status,
          image: (await imageFor(ctx, p)).image,
          categories: p.categories,
        })),
      )),
      ...(await Promise.all(
        first(events, (e) => [e.title]).map(async (e: Doc<'events'>) => ({
          kind: 'event' as const,
          id: e._id,
          title: e.title,
          subtitle: [deWhen(e.startsAt, tz.get(e.cityId) ?? 'Europe/Berlin'), (await get(e.placeId))?.name].filter(Boolean).join(' · '),
          organizerId: e.organizerId ?? null,
          status: e.review ?? e.status,
          image: (await imageFor(ctx, e, await get(e.placeId))).image,
          categories: e.categories,
        })),
      )),
      ...first(dealHits, ({ d }) => [d.title]).map(({ d, place }) => ({
        kind: 'deal' as const,
        id: d._id,
        title: d.title,
        subtitle: place?.name ?? null,
        organizerId: place?.organizerId ?? null,
        status: d.review ?? d.status,
      })),
      ...(await Promise.all(
        // Names only: the magic-link address lives in the auth component and is read for the hits, not searched.
        first(users, (u) => [u.name]).map(async (u) => ({
          kind: 'user' as const,
          id: u._id,
          title: u.name ?? '–',
          subtitle: await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, { userId: u._id }),
          organizerId: null,
          status: u.bannedAt ? 'banned' : u.isAdmin ? 'admin' : null,
        })),
      )),
    ];
  },
});
