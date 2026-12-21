// Social proof (docs/tech/HYPE.md): counts opens, and once an hour decides which events and places are
// "Beliebt" or "Gerade angesagt". The rules are pure and tested in convex/lib/hype.ts.
import { v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, type MutationCtx } from './_generated/server';
import { eventsIn } from './feed';
import { counted } from './lib/redeem';
import { alsoLiked, HALF_LIFE, heirsOf, levels, tally, WINDOW, type Hype, type Signal } from './lib/hype';
import { commitments } from './lib/live';
import { caller, tryHit } from './lib/rateLimit';
import { carried } from './lib/span';
import { DAY, endOf, feedWindow, HOUR, nightOf, sameNight } from './lib/time';

const EVENTS_AHEAD = 14 * DAY;
// shortcut: one transaction reads each signal table up to CAP rows of the last five weeks; fine for one small city.
// Past that (the job logs it), split the job per city or page it. CAP is what keeps their sum (~11 × CAP, plus the
// candidates) inside one transaction's 16k-document read limit: raise it only together with that split.
const CAP = 1000;
const OPENS_CAP = 2 * CAP;
const TEAM_MAX = 50; // memberships read per organizer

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

/** Each round's accepted members, read in parallel. */
const crewsOf = (ctx: MutationCtx, rounds: Doc<'rounds'>[]) =>
  Promise.all(
    rounds.map((r) =>
      ctx.db
        .query('roundMembers')
        .withIndex('by_round_status', (q) => q.eq('roundId', r._id).eq('status', 'accepted'))
        .collect(),
    ),
  );

/** Hourly (convex/crons.ts). Writes `hype` only where it changed, so the shared feed cache survives most runs. */
export const recompute = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const since = now - WINDOW;
    const events = tally(now); // everything counts until the event
    const places = tally(now, HALF_LIFE);

    // The candidates: every published place, and the published events of the next two weeks (what is on now too).
    type Known = { isEvent: boolean; doc: { _id: Id<'events'> | Id<'places'>; hype?: Hype }; organizerId?: Id<'organizers'>; placeId?: Id<'places'> };
    const known = new Map<string, Known>();
    const perCity = await Promise.all(
      (await ctx.db.query('cities').collect()).map(async (city) => {
        const [p, e] = await Promise.all([
          ctx.db.query('places').withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'published')).take(CAP),
          eventsIn(ctx, city._id, now, now + EVENTS_AHEAD),
        ]);
        for (const x of p) known.set(x._id, { isEvent: false, doc: x, organizerId: x.organizerId });
        for (const x of e) known.set(x._id, { isEvent: true, doc: x, organizerId: x.organizerId, placeId: x.placeId });
        return { city, placeDocs: p, eventDocs: e, events: e.map((x) => x._id as string), places: p.map((x) => x._id as string) };
      }),
    );

    // A venue's own team never counts for its own entries: the teams of the organizers behind the candidates.
    const organizers = [...new Set([...known.values()].flatMap((k) => k.organizerId ?? []))];
    const teams = await Promise.all(organizers.map((o) => ctx.db.query('memberships').withIndex('by_organizer', (q) => q.eq('organizerId', o)).take(TEAM_MAX)));
    const team = new Set(teams.flat().map((m) => `${m.organizerId}|${m.userId}`));
    const own = (k: Known, person: string) => !!k.organizerId && team.has(`${k.organizerId}|${person}`);
    // `person` unset = no account (a guest plan or vote): it adds weight like an open, but is nobody (lib/hype.ts `anon`).
    // Guests can't be counted once: a script could otherwise mint plans and guest tokens as new people.
    const onPlace = (id: string, signal: Signal, person: string | undefined, at?: number) => {
      const k = known.get(id);
      if (!k) return;
      if (person === undefined) places.anon(id, signal, at);
      else if (!own(k, person)) places.add(id, signal, person, at);
    };
    // Series hype (docs/tech/HYPE.md "Series"): what people did with a series' dates of the last weeks also speaks for
    // its upcoming ones. One read per series with a candidate date; a person still counts once per signal per date.
    const upcoming = perCity.flatMap((c) => c.eventDocs);
    const sinceDay = new Date(since).toISOString().slice(0, 10);
    const dates = await Promise.all(
      [...new Set(upcoming.flatMap((e) => e.seriesId ?? []))].map((seriesId) =>
        ctx.db.query('events').withIndex('by_series_occurrence', (q) => q.eq('seriesId', seriesId).gte('occurrence', sinceDay)).take(20),
      ),
    );
    const heirs = heirsOf(upcoming, dates.flat(), now);
    const toEvent = (id: string, signal: Signal, person: string | undefined, at?: number) => {
      if (person === undefined) events.anon(id, signal, at);
      else if (!own(known.get(id)!, person)) events.add(id, signal, person, at);
    };
    const toHeirs = (id: string, signal: Signal, person: string | undefined, at?: number) => {
      for (const heir of heirs.get(id) ?? []) toEvent(heir, signal, person, at);
    };
    // What people do with an event also speaks for its place.
    const onEvent = (id: string, signal: Signal, person: string | undefined, at?: number) => {
      toHeirs(id, signal, person, at);
      const k = known.get(id);
      if (!k || (person !== undefined && own(k, person))) return;
      toEvent(id, signal, person, at);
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
    for (const r of redemptions) if (counted(r)) onPlace(r.placeId, 'redeem', r.userId, r._creationTime);
    // "War super" the morning after (docs/tech/VISITS.md) speaks for the place, also when it was an event there, and
    // for the next dates of that event's series. shortcut: dated by the row, not the answer.
    const visits = await ctx.db.query('visits').withIndex('by_creation_time', (q) => q.gt('_creationTime', since)).order('desc').take(CAP);
    for (const visit of visits) {
      if (visit.rating !== 'super') continue;
      if (visit.placeId) onPlace(visit.placeId, 'super', visit.userId, visit._creationTime);
      if (visit.eventId) toHeirs(visit.eventId, 'super', visit.userId, visit._creationTime);
    }
    for (const f of follows) if (f.placeId) onPlace(f.placeId, 'follow', f.userId, f._creationTime); // an organizer's follow speaks for no place
    // Saves carry no date: they count while they are saved, and never for the trend.
    for (const l of lists) for (const i of l.items) (i.kind === 'event' ? onEvent : onPlace)(i.id, 'save', l.ownerId);

    const crews = await crewsOf(ctx, rounds);
    rounds.forEach((r, i) => {
      onEvent(r.eventId, 'round', r.hostId, r._creationTime);
      for (const m of crews[i]) onEvent(r.eventId, 'round', m.userId, m._creationTime);
    });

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
    // Newest first, like every other signal: past the cap the oldest days drop out, not today's.
    const opens = await ctx.db.query('opens').withIndex('by_day', (q) => q.gte('day', firstDay)).order('desc').take(OPENS_CAP);
    for (const o of opens) {
      const k = known.get(o.item);
      if (k) (k.isEvent ? events : places).opens(o.item, o.count, o.day * DAY);
      for (const heir of heirs.get(o.item) ?? []) events.opens(heir, o.count, o.day * DAY);
    }
    const stale = await ctx.db.query('opens').withIndex('by_day', (q) => q.lt('day', firstDay)).take(500);
    await Promise.all(stale.map((o) => ctx.db.delete(o._id)));

    const capped = [redemptions, plans, votes, follows, lists, rounds].some((rows) => rows.length === CAP) || opens.length === OPENS_CAP;
    if (capped) console.warn('hype: a signal table hit CAP, the scores are from a sample (see the shortcut note)');

    const patches: Promise<void>[] = [];
    for (const city of perCity) {
      const level = new Map([...levels(city.events, events.items), ...levels(city.places, places.items)]);
      for (const id of [...city.events, ...city.places]) {
        const { doc } = known.get(id)!;
        const next = level.get(id);
        if (doc.hype !== next) patches.push(ctx.db.patch(doc._id, { hype: next }));
      }
    }
    // "Others also liked" (docs/tech/RANKING.md): from the same people per place. Written only where it changed, like `hype`.
    for (const city of perCity) {
      const also = alsoLiked(city.places, places.items);
      for (const doc of city.placeDocs) {
        const next = (also.get(doc._id) ?? []) as Id<'places'>[];
        if ((doc.also ?? []).join() !== next.join()) patches.push(ctx.db.patch(doc._id, { also: next.length ? next : undefined }));
      }
    }
    await Promise.all(patches);
    const changed = patches.length + (await tonight(ctx, now, team, perCity, { redemptions, plans, votes }));
    return { changed };
  },
});

/**
 * "Heute was los" (docs/tech/HYPE.md "Live signals"): the events and places that TONIGHT_MIN separate people or groups
 * have committed to for tonight: a deal activated there, a plan fixed on it, a round, a way-home reminder. Saves and
 * opens are not commitments. Writes when the statement stops being true into `tonightUntil` (the end of the night, or
 * of the event), so the label goes by itself whether or not this job runs again. `cities`: with their published places,
 * as `recompute` read them.
 */
async function tonight(
  ctx: MutationCtx,
  now: number,
  team: Set<string>,
  cities: { city: Doc<'cities'>; placeDocs: Doc<'places'>[] }[],
  rows: { redemptions: Doc<'redemptions'>[]; plans: Doc<'plans'>[]; votes: Doc<'votes'>[] },
) {
  // A reminder belongs to a device; signed in, that is a person (`userId`, kept on the reminder), who may also be in a
  // plan or a round. target: '/e/<id>' or '/p/<id>'.
  const homes = (await ctx.db.query('homeReminders').take(CAP)).map((h) => ({ id: h.target.slice(3), after: h.after, who: h.userId }));
  const votesOf = new Map<string, Doc<'votes'>[]>();
  for (const v of rows.votes) {
    const list = votesOf.get(v.planId);
    if (list) list.push(v);
    else votesOf.set(v.planId, [v]);
  }
  let changed = 0;
  for (const { city, placeDocs: places } of cities) {
    const tz = city.timezone;
    const until = feedWindow('tonight', now, tz)[1]; // 06:00
    const on = (ms: number) => sameNight(ms, now, tz);
    // Tonight's events, and a festival that began on an earlier night and is still on.
    const events = (await eventsIn(ctx, city._id, until - 25 * HOUR, until)).filter((e) => on(e.startsAt) || carried(e, now));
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
    for (const r of rows.redemptions) if (counted(r) && r.day === night && r.userId) add(r.placeId, r.userId);
    for (const p of rows.plans) {
      // Fixed on an event (in `docs` only when it is on tonight), or on a place for tonight.
      const target = p.winnerId ?? (p.at !== undefined && on(p.at) ? p.winnerPlaceId : undefined);
      // Accounts only, here and for reminders: a public label must not be lit by made-up devices or guest plans.
      if (!target || !docs.has(target) || !p.creatorId) continue;
      // The planner and the voters are one group, whoever of them redeems the deal or sets the reminder later.
      const group = `plan:${p._id}`;
      c.join(p.creatorId, group);
      for (const v of votesOf.get(p._id) ?? []) if (v.userId) c.join(v.userId, group);
      add(target, p.creatorId);
    }
    const rounds = (await ctx.db.query('rounds').withIndex('by_start', (q) => q.gte('startsAt', until - 25 * HOUR).lt('startsAt', until)).take(CAP)).filter((r) =>
      docs.has(r.eventId),
    );
    const crews = await crewsOf(ctx, rounds);
    rounds.forEach((r, i) => {
      c.join(r.hostId, `round:${r._id}`);
      for (const m of crews[i]) c.join(m.userId, `round:${r._id}`);
      add(r.eventId, r.hostId);
    });
    for (const h of homes) if (h.who && on(h.after)) add(h.id, h.who);

    const patches: Promise<void>[] = [];
    for (const doc of docs.values()) {
      // The rule of the hype labels: never on "listed" entries, never where an admin said "Nie anzeigen".
      const place = 'startsAt' in doc && doc.placeId ? docs.get(doc.placeId) : undefined;
      const shown = doc.hypeOverride !== 'never' && (doc.tier ?? place?.tier) !== 'listed';
      const end = 'startsAt' in doc ? Math.min(until, endOf(doc)) : until;
      const next = shown && end > now && c.busy(doc._id) ? end : undefined;
      // A value from an earlier night is in the past and says nothing: no write, so the shared feed cache survives.
      const current = (doc.tonightUntil ?? 0) > now ? doc.tonightUntil : undefined;
      if (current !== next) patches.push(ctx.db.patch(doc._id, { tonightUntil: next }));
    }
    await Promise.all(patches);
    changed += patches.length;
  }
  return changed;
}
