// How the admin area's things hang together (docs/tech/ADMIN.md "Rework v6"): what an opened event, Place, source, list …
// belongs to and what belongs to it, one step away. The panel shows it on every page (src/screens/manage/admin/thing.tsx).
import { v } from 'convex/values';

import type { Doc, Id, TableNames } from './_generated/dataModel';
import { query, type QueryCtx } from './_generated/server';
import { requireAdmin } from './lib/access';
import { mailOf } from './lib/address';
import { cached } from './lib/cache';
import { imageFor } from './lib/images';
import { emailKey } from './lib/signIns';

/** What a relation can be. The screens open each kind in the panel; `job` and `flag` have their name as id. */
export type RelKind = 'event' | 'place' | 'venue' | 'deal' | 'series' | 'source' | 'user' | 'guide' | 'drop' | 'link' | 'campaign' | 'thread' | 'job' | 'flag' | 'mail';
/**
 * One relation. `how`: what the other thing is to this one, a code the screen puts into words. `light`: it needs
 * somebody itself. `image` undefined: a kind without a picture (it shows its icon).
 */
export type Rel = { kind: RelKind; id: string; title: string; how: string; at?: number; light?: 'act' | 'wait'; image?: string | null; categories?: string[] };

const AHEAD = 5; // events of a Place, a venue, a series: the next ones
const FEW = 10;
// shortcut: lists and drops hold their entries inline (no index on an entry), so "which lists is it in" reads a city's
// newest ones; give entries a table when a city has more.
const SCAN = 200;

type Item = { kind: 'event' | 'place'; id: string };
// A member's role as a `how`: 'owner' already says whose a Place is.
const ROLE = { owner: 'owner_role', manager: 'manager', staff: 'staff' } as const;

/** Things as relations, each with its own picture. Missing ones (deleted) fall out. */
function maker(ctx: QueryCtx) {
  const get = cached(ctx);
  const event = async (e: Doc<'events'> | null, how: string): Promise<Rel | null> =>
    e && { kind: 'event', id: e._id, title: e.title, how, at: e.startsAt, categories: e.categories, image: (await imageFor(ctx, e, await get(e.placeId))).image, ...(e.review === 'pending' && { light: 'wait' as const }) };
  const place = async (id: Id<'places'> | undefined | null, how: string): Promise<Rel | null> => {
    const p = await get(id);
    return p && { kind: 'place', id: p._id, title: p.name, how, categories: p.categories, image: (await imageFor(ctx, p)).image, ...(p.pendingChange && { light: 'wait' as const }) };
  };
  const venue = async (id: Id<'organizers'> | undefined | null, how: string): Promise<Rel | null> => {
    const o = await get(id);
    if (!o) return null;
    const own = await ctx.db.query('places').withIndex('by_organizer', (q) => q.eq('organizerId', o._id)).filter((q) => q.eq(q.field('binnedAt'), undefined)).first();
    return { kind: 'venue', id: o._id, title: o.name, how, image: own && !o.isHouse ? (await imageFor(ctx, own)).image : null };
  };
  const user = async (id: Id<'users'> | undefined | null, how: string): Promise<Rel | null> => {
    const u = await get(id);
    return u && { kind: 'user', id: u._id, title: u.name ?? '–', how, ...(u.bannedAt && { light: 'act' as const }) };
  };
  const deal = (d: Doc<'deals'>, how: string): Rel => ({ kind: 'deal', id: d._id, title: d.title, how, ...(d.review === 'pending' && { light: 'wait' as const }) });
  const source = (s: Doc<'sources'>, how: string): Rel => ({ kind: 'source', id: s._id, title: s.name, how, ...(s.active && s.fails > 1 && { light: 'act' as const }) });
  /** An entry of a list or a drop, by its kind and id as stored. */
  const item = async ({ kind, id }: Item, how: string) => {
    if (kind === 'place') return place(ctx.db.normalizeId('places', id), how);
    return event(await get(ctx.db.normalizeId('events', id)), how);
  };
  return { get, event, place, venue, user, deal, source, item };
}

/** The first entries of a list or a drop, for its row: enough for three small pictures and a name. */
export async function firstItems(ctx: QueryCtx, items: readonly Item[]): Promise<Rel[]> {
  const m = maker(ctx);
  return (await Promise.all(items.slice(0, 3).map((i) => m.item(i, 'entry')))).filter((r): r is Rel => !!r);
}

/** The Places of a campaign's deals, for its row. */
export async function placesOf(ctx: QueryCtx, deals: readonly Doc<'deals'>[]): Promise<Rel[]> {
  const m = maker(ctx);
  return (await Promise.all(deals.slice(0, 3).map((d) => m.place(d.placeId, 'joined')))).filter((r): r is Rel => !!r);
}

/** The lists and drops an event or a Place is in. */
async function listed(ctx: QueryCtx, cityId: Id<'cities'>, id: string): Promise<Rel[]> {
  const [guides, drops] = await Promise.all([
    ctx.db.query('guides').withIndex('by_city_status', (q) => q.eq('cityId', cityId)).order('desc').take(SCAN),
    ctx.db.query('drops').withIndex('by_city_status', (q) => q.eq('cityId', cityId)).order('desc').take(SCAN),
  ]);
  const holds = (x: { items: { id: string }[]; binnedAt?: number }) => !x.binnedAt && x.items.some((i) => i.id === id);
  return [
    ...guides.filter(holds).map((g) => ({ kind: 'guide' as const, id: g._id, title: g.title, how: g.status === 'draft' ? 'inDraft' : 'inList' })),
    ...drops.filter(holds).map((d) => ({ kind: 'drop' as const, id: d._id, title: d.title, how: 'inDrop', at: d.publishAt })),
  ];
}

const upcoming = (ctx: QueryCtx, placeId: Id<'places'>, now: number) =>
  ctx.db
    .query('events')
    .withIndex('by_place_start', (q) => q.eq('placeId', placeId).gte('startsAt', now))
    .filter((q) => q.eq(q.field('binnedAt'), undefined))
    .take(AHEAD);

const linkRel = (l: Doc<'links'>): Rel => ({ kind: 'link', id: l._id, title: l.customTitle ?? l.title ?? l.url, how: 'about' });

/** A venue's conversation, when there is one. */
async function talkOf(ctx: QueryCtx, organizerId: Id<'organizers'>, name: string): Promise<Rel | null> {
  const thread = await ctx.db.query('threads').withIndex('by_organizer', (q) => q.eq('organizerId', organizerId)).first();
  return thread && { kind: 'thread', id: thread._id, title: name, how: 'talk', at: thread.lastAt, ...(thread.adminUnread > 0 && { light: 'wait' as const }) };
}

/** Everything one step away from a thing, what it belongs to first. An unknown or deleted id: nothing. */
export const of = query({
  args: { kind: v.string(), id: v.string(), now: v.number() },
  handler: async (ctx, { kind, id: raw, now }): Promise<Rel[]> => {
    await requireAdmin(ctx);
    const m = maker(ctx);
    const doc = async <T extends TableNames>(table: T) => {
      const id = ctx.db.normalizeId(table, raw);
      return id ? await ctx.db.get(id) : null;
    };
    const rels = await relationsOf();
    // The same thing twice (a Place's own calendar that also found the event's Place): the first word wins.
    const seen = new Set<string>([`${kind}:${raw}`]);
    return rels.filter((r): r is Rel => !!r && !seen.has(`${r.kind}:${r.id}`) && !!seen.add(`${r.kind}:${r.id}`));

    async function relationsOf(): Promise<(Rel | null)[]> {
      switch (kind) {
        case 'event': {
          const e = await doc('events');
          if (!e) return [];
          const [find, series, links] = await Promise.all([
            ctx.db.query('finds').withIndex('by_event', (q) => q.eq('eventId', e._id)).first(),
            e.seriesId ? ctx.db.get(e.seriesId) : null,
            ctx.db.query('links').withIndex('by_event', (q) => q.eq('eventId', e._id)).filter((q) => q.eq(q.field('binnedAt'), undefined)).take(FEW),
          ]);
          const source = await m.get(find?.sourceId);
          return [
            await m.place(e.placeId, 'at'),
            await m.venue(e.organizerId, 'by'),
            source && m.source(source, 'foundBy'),
            series && { kind: 'series', id: series._id, title: series.title, how: 'partOf' },
            ...(await listed(ctx, e.cityId, e._id)),
            ...links.map(linkRel),
          ];
        }
        case 'place': {
          const p = await doc('places');
          if (!p) return [];
          const [events, deals, sources] = await Promise.all([
            upcoming(ctx, p._id, now),
            ctx.db.query('deals').withIndex('by_place_status', (q) => q.eq('placeId', p._id)).filter((q) => q.eq(q.field('binnedAt'), undefined)).take(FEW),
            ctx.db.query('sources').filter((q) => q.eq(q.field('binnedAt'), undefined)).take(500), // no index on the place; a few dozen rows
          ]);
          // Its links stand on its panel already, where they are changed.
          return [
            await m.venue(p.organizerId, 'owner'),
            ...sources.filter((s) => s.placeId === p._id).map((s) => m.source(s, 'fills')),
            ...(await Promise.all(events.map((e) => m.event(e, 'here')))),
            ...deals.map((d) => m.deal(d, 'offers')),
            ...(await campaignsOf(deals)),
            ...(await listed(ctx, p.cityId, p._id)),
          ];
        }
        case 'venue': {
          const o = await doc('organizers');
          if (!o) return [];
          const [places, members, events, series, talk] = await Promise.all([
            ctx.db.query('places').withIndex('by_organizer', (q) => q.eq('organizerId', o._id)).filter((q) => q.eq(q.field('binnedAt'), undefined)).take(FEW),
            ctx.db.query('memberships').withIndex('by_organizer', (q) => q.eq('organizerId', o._id)).take(FEW),
            ctx.db.query('events').withIndex('by_organizer_start', (q) => q.eq('organizerId', o._id).gte('startsAt', now)).filter((q) => q.eq(q.field('binnedAt'), undefined)).take(AHEAD),
            ctx.db.query('eventSeries').withIndex('by_organizer', (q) => q.eq('organizerId', o._id)).filter((q) => q.eq(q.field('binnedAt'), undefined)).take(FEW),
            talkOf(ctx, o._id, o.name),
          ]);
          const deals = (await Promise.all(places.map((p) => ctx.db.query('deals').withIndex('by_place_status', (q) => q.eq('placeId', p._id)).filter((q) => q.eq(q.field('binnedAt'), undefined)).take(FEW)))).flat();
          return [
            ...(await Promise.all(places.map((p) => m.place(p._id, 'theirs')))),
            ...(await Promise.all(members.map((x) => m.user(x.userId, ROLE[x.role])))),
            talk,
            ...(await Promise.all(events.map((e) => m.event(e, 'next')))),
            ...series.filter((s) => s.status === 'active').map((s) => ({ kind: 'series' as const, id: s._id, title: s.title, how: 'repeats', ...(s.review === 'pending' && { light: 'wait' as const }) })),
            ...deals.map((d) => m.deal(d, 'offers')),
            ...(await campaignsOf(deals)),
          ];
        }
        case 'deal': {
          const d = await doc('deals');
          if (!d) return [];
          const p = await m.get(d.placeId);
          return [await m.place(d.placeId, 'valid'), await m.venue(p?.organizerId, 'by'), ...(await campaignsOf([d]))];
        }
        case 'series': {
          const s = await doc('eventSeries');
          if (!s) return [];
          // shortcut: the series' own index is by occurrence day, so its past dates are read too; 100 is about two years of a weekly one.
          const dates = await ctx.db.query('events').withIndex('by_series_occurrence', (q) => q.eq('seriesId', s._id)).order('desc').filter((q) => q.eq(q.field('binnedAt'), undefined)).take(100);
          const next = dates.filter((e) => e.startsAt >= now).sort((a, b) => a.startsAt - b.startsAt).slice(0, AHEAD);
          return [await m.place(s.placeId, 'at'), await m.venue(s.organizerId, 'by'), ...(await Promise.all(next.map((e) => m.event(e, 'date'))))];
        }
        case 'source': {
          const s = await doc('sources');
          if (!s) return [];
          const finds = await ctx.db.query('finds').withIndex('by_source_seen', (q) => q.eq('sourceId', s._id)).order('desc').take(60);
          const events = (await Promise.all(finds.map((f) => m.get(f.eventId)))).filter((e): e is Doc<'events'> => !!e && e.startsAt >= now);
          const next = events.sort((a, b) => a.startsAt - b.startsAt).slice(0, AHEAD);
          return [await m.place(s.placeId, 'allThere'), ...(await Promise.all(next.map((e) => m.event(e, 'found')))), { kind: 'job', id: 'read sources', title: '', how: 'reads' }];
        }
        case 'user': {
          const u = await doc('users');
          if (!u) return [];
          const members = await ctx.db.query('memberships').withIndex('by_user', (q) => q.eq('userId', u._id)).take(FEW);
          const places = (await Promise.all(members.map((x) => ctx.db.query('places').withIndex('by_organizer', (q) => q.eq('organizerId', x.organizerId)).filter((q) => q.eq(q.field('binnedAt'), undefined)).take(3)))).flat();
          const email = (await mailOf(ctx, u._id))?.toLowerCase();
          const mails = email ? (await ctx.db.query('mails').withIndex('by_to', (q) => q.eq('to', email)).order('desc').take(50)).filter((x) => x.open).slice(0, 3) : [];
          return [...mails.map((x) => ({ kind: 'mail' as const, id: x._id, title: x.to, how: 'unreached', at: x._creationTime, light: 'act' as const })), ...(await Promise.all(members.map((x) => m.venue(x.organizerId, ROLE[x.role])))), ...(await Promise.all(places.map((p) => m.place(p._id, 'theirs'))))];
        }
        case 'guide':
          return Promise.all(((await doc('guides'))?.items ?? []).map((i) => m.item(i, 'entry')));
        case 'drop':
          return Promise.all(((await doc('drops'))?.items ?? []).map((i) => m.item(i, 'entry')));
        case 'link': {
          const l = await doc('links');
          return l ? [await m.event(await m.get(l.eventId), 'subject'), await m.place(l.placeId, 'subject')] : [];
        }
        case 'campaign': {
          const c = await doc('campaigns');
          if (!c) return [];
          const deals = await ctx.db.query('deals').withIndex('by_campaign', (q) => q.eq('campaignId', c._id)).filter((q) => q.eq(q.field('binnedAt'), undefined)).take(50);
          return Promise.all(deals.map((d) => m.place(d.placeId, 'joined')));
        }
        case 'thread': {
          const x = await doc('threads');
          if (!x) return [];
          const places = x.organizerId ? await ctx.db.query('places').withIndex('by_organizer', (q) => q.eq('organizerId', x.organizerId)).filter((q) => q.eq(q.field('binnedAt'), undefined)).take(3) : [];
          const members = x.organizerId ? await ctx.db.query('memberships').withIndex('by_organizer', (q) => q.eq('organizerId', x.organizerId!)).take(FEW) : [];
          return [await m.venue(x.organizerId, 'talksTo'), ...(await Promise.all(places.map((p) => m.place(p._id, 'theirs')))), ...(await Promise.all(members.map((y) => m.user(y.userId, ROLE[y.role]))))];
        }
        case 'mail': {
          const x = await doc('mails');
          if (!x) return [];
          const thread = await m.get((await m.get(x.messageId))?.threadId);
          const ways = await ctx.db.query('signIns').withIndex('by_email', (q) => q.eq('emailKey', emailKey(x.to))).take(5);
          return [
            thread && { kind: 'thread', id: thread._id, title: (await m.get(thread.organizerId))?.name ?? thread.email ?? x.to, how: 'talk', at: thread.lastAt },
            ...(await Promise.all(ways.map((w) => m.user(w.userId, 'reader')))),
          ];
        }
        case 'log': {
          // What the sources put live by themselves has no entry of its own: the find is one.
          const find = await doc('finds');
          if (find) {
            const source = await m.get(find.sourceId);
            return [await m.event(await m.get(find.eventId), 'subject'), source && m.source(source, 'did')];
          }
          const row = await doc('auditLog');
          if (!row) return [];
          return [await anyThing(row.target), await m.user(row.actorId, 'did'), await m.venue(row.organizerId, 'talksAbout')];
        }
        case 'announcement': {
          const [, what, id] = /^\/(e|p)\/([^/?]+)$/.exec((await doc('announcements'))?.url ?? '') ?? [];
          return what ? [await m.item({ kind: what === 'e' ? 'event' : 'place', id }, 'leadsTo')] : [];
        }
        case 'job': {
          // The jobs an admin can see the work of; the others only clean up.
          if (raw === 'read sources') return (await ctx.db.query('sources').take(500)).filter((s) => s.active && s.fails > 0).map((s) => m.source(s, 'failed'));
          if (raw === 'publish due drops') return (await ctx.db.query('drops').order('desc').take(SCAN)).filter((d) => d.status === 'scheduled').map((d) => ({ kind: 'drop' as const, id: d._id, title: d.title, how: 'goesOut', at: d.publishAt }));
          if (raw === 'apply flag schedules') return (await ctx.db.query('flagSchedules').take(FEW)).map((s) => ({ kind: 'flag' as const, id: s.key, title: s.key, how: 'flips', at: s.at }));
          return [];
        }
        default:
          return [];
      }
    }

    /** A logged change's target: an id of whichever table, or `flag:<key>`. */
    async function anyThing(target: string | undefined): Promise<Rel | null> {
      if (!target) return null;
      if (target.startsWith('flag:')) return { kind: 'flag', id: target.slice(5), title: target.slice(5), how: 'subject' };
      const at = async <T extends TableNames>(table: T) => m.get(ctx.db.normalizeId(table, target));
      const [event, deal, source, series, guide, drop, campaign] = [await at('events'), await at('deals'), await at('sources'), await at('eventSeries'), await at('guides'), await at('drops'), await at('campaigns')];
      const named = (kind: RelKind, x: { _id: string }, title: string): Rel => ({ kind, id: x._id, title, how: 'subject' });
      return (
        (event && (await m.event(event, 'subject'))) ||
        (deal && m.deal(deal, 'subject')) ||
        (source && m.source(source, 'subject')) ||
        (series && named('series', series, series.title)) ||
        (guide && named('guide', guide, guide.title)) ||
        (drop && named('drop', drop, drop.title)) ||
        (campaign && named('campaign', campaign, campaign.brand)) ||
        (await m.place(ctx.db.normalizeId('places', target), 'subject')) ||
        (await m.venue(ctx.db.normalizeId('organizers', target), 'subject')) ||
        m.user(ctx.db.normalizeId('users', target), 'subject')
      );
    }

    async function campaignsOf(deals: readonly Doc<'deals'>[]): Promise<Rel[]> {
      const rows = await Promise.all(deals.map((d) => m.get(d.campaignId)));
      return rows.filter((c): c is Doc<'campaigns'> => !!c).map((c) => ({ kind: 'campaign', id: c._id, title: c.brand, how: 'joins' }));
    }
  },
});
