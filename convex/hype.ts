// Social proof (docs/tech/HYPE.md): counts opens, and once an hour decides which events and places are
// "Beliebt" or "Gerade angesagt". The rules are pure and tested in convex/lib/hype.ts.
import { v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, type MutationCtx } from './_generated/server';
import { activated, nightOf } from './lib/redeem';
import { HALF_LIFE, levels, tally, WINDOW, type Hype, type Signal } from './lib/hype';
import { commitments } from './lib/live';
import { isTonight } from './lib/plan';
import { caller, tryHit } from './lib/rateLimit';
import { feedWindow } from './lib/time';
import { DEFAULT_EVENT_MS } from './lib/weather';

const DAY = 86_400_000;
const HOUR = DAY / 24;
const EVENTS_AHEAD = 14 * DAY;
// shortcut: one transaction reads each signal table up to CAP rows of the last five weeks; fine for one small city.
// Past that (the job logs it), split the job per city or page it.
const CAP = 2000;

/**
 * One open of an event or place page: one counter row per item per day, published items only. The client sends it once
 * per item per app session; the score caps what opens can add, so spam buys nothing, and the limit (per account, else
 * per IP hash) keeps a script from filling the table.
 */
export const seen = mutation({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const eventId = ctx.db.normalizeId('events', id);
    const placeId = ctx.db.normalizeId('places', id);
    const doc = eventId ? await ctx.db.get(eventId) : placeId ? await ctx.db.get(placeId) : null;
    if (doc?.status !== 'published') return null;
    const who = await caller(ctx);
    if (!(await tryHit(ctx, `seen:${who.key}`, who.user ? 300 : 1000, HOUR))) return null;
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
    // `person` unset = no account (a guest plan or vote): it adds weight like an open, but is nobody (lib/hype.ts `anon`).
    // Guests can't be counted once: a script could otherwise mint plans and guest tokens as new people.
    const onPlace = (id: string, signal: Signal, person: string | undefined, at?: number) => {
      const k = known.get(id);
      if (!k) return;
      if (person === undefined) places.anon(id, signal, at);
      else if (!own(k, person)) places.add(id, signal, person, at);
    };
    // What people do with an event also speaks for its place.
    const onEvent = (id: string, signal: Signal, person: string | undefined, at?: number) => {
      const k = known.get(id);
      if (!k || (person !== undefined && own(k, person))) return;
      if (person === undefined) events.anon(id, signal, at);
      else events.add(id, signal, person, at);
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
    for (const r of redemptions) if (activated(r)) onPlace(r.placeId, 'redeem', r.userId, r._creationTime);
    // "War super" the morning after (docs/tech/VISITS.md) speaks for the place, also when it was an event there.
    // shortcut: not for the next dates of the event's series, and dated by the row, not the answer; revisit with series hype.
    const visits = await ctx.db.query('visits').withIndex('by_creation_time', (q) => q.gt('_creationTime', since)).order('desc').take(CAP);
    for (const visit of visits) if (visit.rating === 'super' && visit.placeId) onPlace(visit.placeId, 'super', visit.userId, visit._creationTime);
    for (const f of follows) if (f.placeId) onPlace(f.placeId, 'follow', f.userId, f._creationTime); // an organizer's follow speaks for no place
    // Saves carry no date: they count while they are saved, and never for the trend.
    for (const l of lists) for (const i of l.items) (i.kind === 'event' ? onEvent : onPlace)(i.id, 'save', l.ownerId);

    for (const r of rounds) {
      onEvent(r.eventId, 'round', r.hostId, r._creationTime);
      const members = await ctx.db.query('roundMembers').withIndex('by_round', (q) => q.eq('roundId', r._id)).collect();
      for (const m of members) if (m.status === 'accepted') onEvent(r.eventId, 'round', m.userId, m._creationTime);
    }

    const planner = new Map(plans.map((p) => [p._id as string, p]));
    for (const p of plans) for (const id of p.eventIds) onEvent(id, 'plan', p.creatorId, p._creationTime);
    // A plan's options are events and places (docs/tech/SHARING.md "Places in a plan"): a place counts the same way.
    for (const p of plans) for (const id of p.placeIds ?? []) onPlace(id, 'plan', p.creatorId, p._creationTime);
    const counts = new Map<string, Map<string, number>>();
    for (const vote of votes) {
      const option = vote.eventId ?? vote.placeId;
      if (!option) continue; // "can't come" speaks for no option
      (vote.eventId ? onEvent : onPlace)(option, 'vote', vote.userId, vote._creationTime);
      const c = counts.get(vote.planId) ?? new Map<string, number>();
      counts.set(vote.planId, c.set(option, (c.get(option) ?? 0) + 1));
    }
    // A closed vote has a winner: the group decided to go there.
    for (const [planId, c] of counts) {
      const p = planner.get(planId);
      if (p?.status !== 'locked') continue;
      const winner = p.winnerId ?? p.winnerPlaceId ?? [...c].sort((a, b) => b[1] - a[1])[0][0];
      (known.get(winner)?.isEvent ? onEvent : onPlace)(winner, 'win', p.creatorId, p._creationTime);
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
    changed += await tonight(ctx, now, team, { redemptions, plans, votes });
    return { changed };
  },
});

/**
 * "Heute was los" (docs/tech/HYPE.md "Live signals"): the events and places that TONIGHT_MIN separate people or groups
 * have committed to for tonight: a deal activated there, a plan fixed on it, a round, a way-home reminder. Saves and
 * opens are not commitments. Writes when the statement stops being true into `tonightUntil` (the end of the night, or
 * of the event), so the label goes by itself whether or not this job runs again.
 */
async function tonight(
  ctx: MutationCtx,
  now: number,
  team: Set<string>,
  rows: { redemptions: Doc<'redemptions'>[]; plans: Doc<'plans'>[]; votes: Doc<'votes'>[] },
) {
  // A reminder belongs to a device; signed in, that is a person, who may also be in a plan or a round.
  const homes = await Promise.all(
    (await ctx.db.query('homeReminders').take(CAP)).map(async (h) => {
      const device = await ctx.db.query('pushTokens').withIndex('by_token', (q) => q.eq('token', h.pushToken)).first();
      return { id: h.target.slice(3), after: h.after, who: device?.userId }; // target: '/e/<id>' or '/p/<id>'
    }),
  );
  let changed = 0;
  for (const city of await ctx.db.query('cities').collect()) {
    const tz = city.timezone;
    const until = feedWindow('tonight', now, tz)[1]; // 06:00
    const on = (ms: number) => isTonight(ms, now, tz);
    const places = (await ctx.db.query('places').withIndex('by_city', (q) => q.eq('cityId', city._id)).take(CAP)).filter((p) => p.status === 'published');
    // shortcut: an event counts on the night it starts; a festival's later days get no label of their own.
    const events = (
      await ctx.db
        .query('events')
        .withIndex('by_city_status_start', (q) => q.eq('cityId', city._id).eq('status', 'published').gte('startsAt', until - 25 * HOUR).lt('startsAt', until))
        .take(CAP)
    ).filter((e) => on(e.startsAt));
    const docs = new Map<string, Doc<'events'> | Doc<'places'>>([...places, ...events].map((d) => [d._id, d]));

    const c = commitments();
    // As with hype: what people do with an event also speaks for its place, and a venue's own team never counts.
    const add = (id: string | undefined, who: string) => {
      const doc = id ? docs.get(id) : undefined;
      if (!doc || (doc.organizerId && team.has(`${doc.organizerId}|${who}`))) return;
      c.add(doc._id, who);
      if ('startsAt' in doc) add(doc.placeId, who);
    };
    const night = nightOf(now, tz);
    for (const r of rows.redemptions) if (activated(r) && r.day === night && r.userId) add(r.placeId, r.userId);
    for (const p of rows.plans) {
      // Fixed on an event (in `docs` only when it starts tonight), or on a place for tonight.
      const target = p.winnerId ?? (p.at !== undefined && on(p.at) ? p.winnerPlaceId : undefined);
      // Accounts only, here and for reminders: a public label must not be lit by made-up devices or guest plans.
      if (!target || !docs.has(target) || !p.creatorId) continue;
      // The planner and the voters are one group, whoever of them redeems the deal or sets the reminder later.
      const group = `plan:${p._id}`;
      if (p.creatorId) c.join(p.creatorId, group);
      for (const v of rows.votes) if (v.planId === p._id && v.userId) c.join(v.userId, group);
      add(target, p.creatorId);
    }
    const rounds = await ctx.db.query('rounds').withIndex('by_start', (q) => q.gte('startsAt', until - 25 * HOUR).lt('startsAt', until)).take(CAP);
    for (const r of rounds) {
      if (!docs.has(r.eventId)) continue;
      const members = await ctx.db.query('roundMembers').withIndex('by_round', (q) => q.eq('roundId', r._id)).collect();
      c.join(r.hostId, `round:${r._id}`);
      for (const m of members) if (m.status === 'accepted') c.join(m.userId, `round:${r._id}`);
      add(r.eventId, r.hostId);
    }
    for (const h of homes) if (h.who && on(h.after)) add(h.id, h.who);

    for (const doc of docs.values()) {
      // The rule of the hype labels: never on "listed" entries, never where an admin said "Nie anzeigen".
      const place = 'startsAt' in doc && doc.placeId ? docs.get(doc.placeId) : undefined;
      const shown = doc.hypeOverride !== 'never' && (doc.tier ?? place?.tier) !== 'listed';
      const end = 'startsAt' in doc ? Math.min(until, doc.endsAt ?? doc.startsAt + DEFAULT_EVENT_MS) : until;
      const next = shown && end > now && c.busy(doc._id) ? end : undefined;
      // A value from an earlier night is in the past and says nothing: no write, so the shared feed cache survives.
      const current = (doc.tonightUntil ?? 0) > now ? doc.tonightUntil : undefined;
      if (current === next) continue;
      await ctx.db.patch(doc._id, { tonightUntil: next });
      changed++;
    }
  }
  return changed;
}
