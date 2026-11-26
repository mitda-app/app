// Social proof (docs/tech/HYPE.md): counts opens, and once an hour decides which events and places are
// "Beliebt" or "Gerade angesagt". The rules are pure and tested in convex/lib/hype.ts.
import { v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import { internalMutation, mutation } from './_generated/server';
import { HALF_LIFE, levels, tally, WINDOW, type Hype, type Signal } from './lib/hype';

const DAY = 86_400_000;
const EVENTS_AHEAD = 14 * DAY;
// shortcut: one transaction reads each signal table up to CAP rows of the last five weeks; fine for one small city.
// Past that (the job logs it), split the job per city or page it.
const CAP = 2000;

/**
 * One open of an event or place page. As cheap as a write gets: no auth lookup, one indexed read, one counter row
 * per item per day. The client sends it once per item per app session; the score caps what opens can add, so spam buys nothing.
 */
export const seen = mutation({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    if (!ctx.db.normalizeId('events', id) && !ctx.db.normalizeId('places', id)) return null;
    const day = Math.floor(Date.now() / DAY);
    const row = await ctx.db
      .query('opens')
      .withIndex('by_item_day', (q) => q.eq('item', id).eq('day', day))
      .unique();
    if (row) await ctx.db.patch(row._id, { count: row.count + 1 });
    else await ctx.db.insert('opens', { item: id, day, count: 1 });
    return null;
  },
});

/** Hourly (convex/crons.ts). Writes `hype` only where it changed, so the shared feed cache survives most runs. */
export const recompute = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const since = now - WINDOW;
    const events = tally(now); // everything counts until the event
    const places = tally(now, HALF_LIFE);

    // The candidates: every published place, and the published events of the next two weeks.
    type Known = { isEvent: boolean; doc: { _id: Id<'events'> | Id<'places'>; hype?: Hype }; organizerId?: Id<'organizers'>; placeId?: Id<'places'> };
    const known = new Map<string, Known>();
    const perCity: { events: string[]; places: string[] }[] = [];
    for (const city of await ctx.db.query('cities').collect()) {
      const p = (await ctx.db.query('places').withIndex('by_city', (q) => q.eq('cityId', city._id)).take(CAP)).filter((x) => x.status === 'published');
      const e = await ctx.db
        .query('events')
        .withIndex('by_city_status_start', (q) => q.eq('cityId', city._id).eq('status', 'published').gte('startsAt', now).lt('startsAt', now + EVENTS_AHEAD))
        .take(CAP);
      for (const x of p) known.set(x._id, { isEvent: false, doc: x, organizerId: x.organizerId });
      for (const x of e) known.set(x._id, { isEvent: true, doc: x, organizerId: x.organizerId, placeId: x.placeId });
      perCity.push({ events: e.map((x) => x._id), places: p.map((x) => x._id) });
    }

    // A venue's own team never counts for its own entries.
    const team = new Set((await ctx.db.query('memberships').take(CAP)).map((m) => `${m.organizerId}|${m.userId}`));
    const own = (k: Known, person: string) => !!k.organizerId && team.has(`${k.organizerId}|${person}`);
    const onPlace = (id: string, signal: Signal, person: string, at?: number) => {
      const k = known.get(id);
      if (k && !own(k, person)) places.add(id, signal, person, at);
    };
    // What people do with an event also speaks for its place.
    const onEvent = (id: string, signal: Signal, person: string, at?: number) => {
      const k = known.get(id);
      if (!k || own(k, person)) return;
      events.add(id, signal, person, at);
      if (k.placeId) onPlace(k.placeId, signal, person, at);
    };
    const [redemptions, plans, votes, follows, lists, rounds] = await Promise.all([
      ctx.db.query('redemptions').withIndex('by_creation_time', (q) => q.gt('_creationTime', since)).order('desc').take(CAP),
      ctx.db.query('plans').withIndex('by_creation_time', (q) => q.gt('_creationTime', since)).order('desc').take(CAP),
      ctx.db.query('votes').withIndex('by_creation_time', (q) => q.gt('_creationTime', since)).order('desc').take(CAP),
      ctx.db.query('follows').withIndex('by_creation_time', (q) => q.gt('_creationTime', since)).order('desc').take(CAP),
      ctx.db.query('lists').order('desc').take(CAP),
      ctx.db.query('rounds').withIndex('by_start', (q) => q.gte('startsAt', now)).take(CAP),
    ]);
    for (const r of redemptions) onPlace(r.placeId, 'redeem', r.userId, r._creationTime);
    for (const f of follows) onPlace(f.placeId, 'follow', f.userId, f._creationTime);
    // Saves carry no date: they count while they are saved, and never for the trend.
    for (const l of lists) for (const i of l.items) (i.kind === 'event' ? onEvent : onPlace)(i.id, 'save', l.ownerId);

    for (const r of rounds) {
      onEvent(r.eventId, 'round', r.hostId, r._creationTime);
      const members = await ctx.db.query('roundMembers').withIndex('by_round', (q) => q.eq('roundId', r._id)).collect();
      for (const m of members) if (m.status === 'accepted') onEvent(r.eventId, 'round', m.userId, m._creationTime);
    }

    // A plan made without an account still is somebody: the plan itself stands in for its planner.
    const planner = new Map(plans.map((p) => [p._id as string, p]));
    for (const p of plans) for (const id of p.eventIds) onEvent(id, 'plan', p.creatorId ?? p._id, p._creationTime);
    const counts = new Map<string, Map<string, number>>();
    for (const vote of votes) {
      onEvent(vote.eventId, 'vote', vote.userId ?? vote.guestToken, vote._creationTime);
      const c = counts.get(vote.planId) ?? new Map<string, number>();
      counts.set(vote.planId, c.set(vote.eventId, (c.get(vote.eventId) ?? 0) + 1));
    }
    // A closed vote has a winner: the group decided to go there.
    for (const [planId, c] of counts) {
      const p = planner.get(planId);
      if (p?.status !== 'locked') continue;
      const [winner] = [...c].sort((a, b) => b[1] - a[1])[0];
      onEvent(winner, 'win', p.creatorId ?? p._id, p._creationTime);
    }

    const firstDay = Math.floor(since / DAY);
    const opens = await ctx.db.query('opens').withIndex('by_day', (q) => q.gte('day', firstDay)).take(CAP * 4);
    for (const o of opens) {
      const k = known.get(o.item);
      if (k) (k.isEvent ? events : places).opens(o.item, o.count, o.day * DAY);
    }
    const stale = await ctx.db.query('opens').withIndex('by_day', (q) => q.lt('day', firstDay)).take(500);
    await Promise.all(stale.map((o) => ctx.db.delete(o._id)));

    const capped = [redemptions, plans, votes, follows, lists, rounds].some((rows) => rows.length === CAP) || opens.length === CAP * 4;
    if (capped) console.warn('hype: a signal table hit CAP, the scores are from a sample (see the shortcut note)');

    let changed = 0;
    for (const city of perCity) {
      const level = new Map([...levels(city.events, events.items), ...levels(city.places, places.items)]);
      for (const id of [...city.events, ...city.places]) {
        const { doc } = known.get(id)!;
        const next = level.get(id);
        if (doc.hype === next) continue;
        await ctx.db.patch(doc._id, { hype: next });
        changed++;
      }
    }
    return { changed };
  },
});
