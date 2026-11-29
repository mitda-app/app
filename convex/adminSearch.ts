// Search everywhere in the admin area (docs/tech/ADMIN.md "Shape"): one field finds venues, places, events, deals, users.
import { v } from 'convex/values';

import { components } from './_generated/api';
import type { Doc } from './_generated/dataModel';
import { query } from './_generated/server';
import { allPlaces, cityEvents } from './admin';
import { requireAdmin } from './lib/access';
import { cached } from './lib/cache';
import { matches, MIN_QUERY } from './lib/search';
import { deWhen } from './lib/time';

const HITS = 6; // per kind

type Hit = { kind: 'venue' | 'place' | 'event' | 'deal' | 'user'; id: string; title: string; subtitle: string | null; organizerId: string | null; status: string | null };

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
    const first = <T>(rows: T[], fields: (r: T) => (string | undefined)[]) => rows.filter((r) => matches(q, fields(r))).slice(0, HITS);

    // Events: upcoming soonest first, then past ones latest first.
    const seen = new Set<string>();
    const events = [...upcoming.flat(), ...latest.flat()]
      .filter((e) => !seen.has(e._id) && seen.add(e._id))
      .sort((a, b) => Number(b.startsAt >= now) - Number(a.startsAt >= now) || (a.startsAt >= now ? a.startsAt - b.startsAt : b.startsAt - a.startsAt));
    const byName = <T extends { name: string }>(rows: T[]) => [...rows].sort((a, b) => a.name.localeCompare(b.name, 'de'));
    const dealHits = await Promise.all(deals.map(async (d) => ({ d, place: await get(d.placeId) })));

    return [
      ...first(byName(organizers), (o) => [o.name, o.contactName, o.contact]).map((o) => ({
        kind: 'venue' as const,
        id: o._id,
        title: o.name,
        subtitle: o.isHouse ? 'Redaktion' : o.contactName,
        organizerId: o._id,
        status: o.status,
      })),
      ...first(byName(places), (p) => [p.name, p.address]).map((p) => ({ kind: 'place' as const, id: p._id, title: p.name, subtitle: p.address, organizerId: p.organizerId ?? null, status: p.status })),
      ...(await Promise.all(
        first(events, (e) => [e.title]).map(async (e: Doc<'events'>) => ({
          kind: 'event' as const,
          id: e._id,
          title: e.title,
          subtitle: [deWhen(e.startsAt, tz.get(e.cityId) ?? 'Europe/Berlin'), (await get(e.placeId))?.name].filter(Boolean).join(' · '),
          organizerId: e.organizerId ?? null,
          status: e.review ?? e.status,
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
