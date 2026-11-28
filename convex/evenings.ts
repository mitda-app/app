// Saved and shared "Überrasch mich" evenings (docs/tech/SURPRISE_ME.md "Saving and sharing"): /a/<shareToken>, public
// like a vote link. Stored are references with the engine's times and the way between stops; rows are read fresh.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type QueryCtx } from './_generated/server';
import { eventRow, placeRow } from './feed';
import { authUserId } from './lib/access';
import { activeDeal, dealValidAt } from './lib/deals';
import { checkStops } from './lib/evening';
import { imageFor } from './lib/images';
import { checkName, checkToken, newShareToken } from './lib/plan';
import { caller, countersOf, tryHits } from './lib/rateLimit';
import { firstName } from './lib/social';
import { legBetween, walkMinutes, type Candidate, type Mode } from './lib/surprise';
import { walksOf } from './walks';

const DAY = 24 * 60 * 60 * 1000;
const mode = v.union(v.literal('walk'), v.literal('transit'), v.literal('car'));

type Viewer = { userId: Id<'users'> | null; guestToken?: string };
type Stop = Doc<'evenings'>['stops'][number];

const byToken = (ctx: QueryCtx, token: string) =>
  ctx.db
    .query('evenings')
    .withIndex('by_token', (q) => q.eq('shareToken', token))
    .unique();

/** The saver: the account or the device that saved it, as with plans. The share token is no proof, everyone has it. */
const owns = (evening: Doc<'evenings'>, { userId, guestToken }: Viewer) =>
  (!!userId && evening.creatorId === userId) || (!!guestToken && evening.creatorGuest === guestToken);

/** The published event (with its published place) or place behind a stop; null once taken down. */
async function itemOf(ctx: QueryCtx, stop: Pick<Stop, 'kind' | 'id'>) {
  if (stop.kind === 'place') {
    const id = ctx.db.normalizeId('places', stop.id);
    const place = id && (await ctx.db.get(id));
    return place && place.status === 'published' ? { kind: 'place' as const, place } : null;
  }
  const id = ctx.db.normalizeId('events', stop.id);
  const event = id && (await ctx.db.get(id));
  if (!event || event.status !== 'published') return null;
  const found = event.placeId ? await ctx.db.get(event.placeId) : null;
  return { kind: 'event' as const, event, place: found?.status === 'published' ? found : null };
}
type Item = NonNullable<Awaited<ReturnType<typeof itemOf>>>;

const coordsOf = (item: Item | null) => (item?.kind === 'place' ? item.place : item?.place) ?? null;
// shortcut: legBetween / walkMinutes read only the id and the coordinates; build a real Candidate if they read more.
// The id is the place's, also for an event, since walks are stored between places.
const pin = (stop: Stop, item: Item | null) => ({ id: coordsOf(item)?._id ?? stop.id, lat: coordsOf(item)?.lat ?? null, lng: coordsOf(item)?.lng ?? null }) as Candidate;

/**
 * Save the evening from "Überrasch mich": 1–4 published stops of one city, with the engine's times and the way into each
 * stop (`mode`, none on the first). No account needed: `guestToken` is the device, which stays its owner. `name` = what
 * the page calls the saver; without it the account's first name. Returns the share token.
 */
export const create = mutation({
  args: {
    citySlug: v.string(),
    stops: v.array(v.object({ kind: v.union(v.literal('event'), v.literal('place')), id: v.string(), at: v.number(), end: v.optional(v.number()), mode: v.optional(mode) })),
    guestToken: v.optional(v.string()),
    name: v.optional(v.string()),
  },
  handler: async (ctx, { citySlug, guestToken, name, ...args }) => {
    // No account needed, so a script could mint links: per account, else per device and IP, as plans.create.
    if (!(await tryHits(ctx, await countersOf(await caller(ctx), 'evening', guestToken, 20, 20, 1000), 60 * 60 * 1000))) throw new ConvexError('rate limited');
    const city = await ctx.db.query('cities').withIndex('by_slug', (q) => q.eq('slug', citySlug)).unique();
    if (!city) throw new ConvexError('unknown city');
    const { stops, endsAt } = checkStops(args.stops, Date.now());
    const items = await Promise.all(stops.map((s) => itemOf(ctx, s)));
    for (const item of items) {
      if (!item) throw new ConvexError('unknown item');
      if ((item.kind === 'place' ? item.place : item.event).cityId !== city._id) throw new ConvexError('mixed cities');
    }
    const shareToken = newShareToken();
    const creatorId = (await authUserId(ctx)) ?? undefined;
    await ctx.db.insert('evenings', {
      cityId: city._id,
      shareToken,
      creatorId,
      creatorGuest: guestToken === undefined ? undefined : checkToken(guestToken),
      creatorName: name !== undefined ? checkName(name) : firstName(creatorId && (await ctx.db.get(creatorId))?.name) || undefined,
      // Normalized ids, so lookups by id string stay exact.
      stops: stops.map((s, i) => ({ ...s, id: items[i]!.kind === 'place' ? items[i]!.place._id : items[i]!.event._id })),
      endsAt,
    });
    return shareToken;
  },
});

/** The owner switches the way into stop `index` (1 … last; the first stop is the start and has none). */
export const setMode = mutation({
  args: { token: v.string(), index: v.number(), mode, guestToken: v.optional(v.string()) },
  handler: async (ctx, { token, index, mode, guestToken }) => {
    const evening = await byToken(ctx, token);
    if (!evening || !owns(evening, { userId: await authUserId(ctx), guestToken })) throw new ConvexError('unknown evening');
    if (!Number.isInteger(index) || index < 1 || index >= evening.stops.length) throw new ConvexError('bad stop');
    await ctx.db.patch(evening._id, { stops: evening.stops.map((s, i) => (i === index ? { ...s, mode } : s)) });
  },
});

/**
 * The evening page (/a/<token>), public like a vote link: the stops in build's shape (`why` and `dealUntil` null, the
 * engine's reasons are not kept). A stop taken down since keeps its place in the timeline with a null row, like a
 * gone option on a vote page, so indexes (`setMode`) stay aligned. `leg` = the saved mode with a minutes estimate
 * (routed walking, else the engine's); live times come from transit.leg on the client. `mine` = the viewer owns it.
 * `guestToken` beside the contract's args: a device that saved it must see `mine` too.
 */
export const get = query({
  // `now` is the client clock, as on every public page; nothing here depends on it yet.
  args: { token: v.string(), now: v.number(), guestToken: v.optional(v.string()) },
  handler: async (ctx, { token, guestToken }) => {
    const evening = await byToken(ctx, token);
    if (!evening) return null;
    const [city, items] = await Promise.all([ctx.db.get(evening.cityId), Promise.all(evening.stops.map((s) => itemOf(ctx, s)))]);
    if (!city) return null;
    const walk = await walksOf(ctx, items.flatMap((x) => coordsOf(x)?._id ?? []));
    const stops = await Promise.all(
      evening.stops.map(async (s, i) => {
        const item = items[i];
        let leg: { mode: Mode; minutes: number | null } | null = null;
        if (i > 0) {
          const [a, b] = [pin(evening.stops[i - 1], items[i - 1]), pin(s, item)];
          const engine = legBetween(a, b, walk);
          const m = s.mode ?? engine.mode;
          // Switched by the saver: a walk can still be estimated, a ride in another mode can't (the client asks transit.leg).
          leg = { mode: m, minutes: m === engine.mode ? engine.minutes : m === 'walk' ? Math.ceil(walk(a.id, b.id) ?? walkMinutes(a, b)) : null };
        }
        const base = { at: s.at, end: s.end ?? null, leg, why: null, dealUntil: null };
        const site = coordsOf(item);
        const deal = site ? await activeDeal(ctx, site._id) : null;
        if (s.kind === 'place') {
          const place = item?.kind === 'place' ? item.place : null;
          return { kind: 'place' as const, ...base, place: place && (await placeRow(ctx, place, deal && dealValidAt(deal, s.at, city.timezone) ? deal : null)) };
        }
        const e = item?.kind === 'event' ? item : null;
        return { kind: 'event' as const, ...base, event: e && (await eventRow(ctx, e.event, e.place, deal && dealValidAt(deal, e.event.startsAt, city.timezone) ? deal : null)) };
      }),
    );
    return {
      token: evening.shareToken,
      mine: owns(evening, { userId: await authUserId(ctx), guestToken }),
      creatorName: evening.creatorName ?? null,
      city: city.slug,
      stops,
    };
  },
});

/**
 * "Pläne" tab: upcoming evenings this account or device saved, plus the ones this device opened (tokens kept locally).
 * Soonest first. Small cards: first stop's time, the titles, one image.
 */
export const mine = query({
  args: { tokens: v.array(v.string()), guestToken: v.optional(v.string()), now: v.number() },
  handler: async (ctx, { tokens, guestToken, now }) => {
    const userId = await authUserId(ctx);
    const device = guestToken && /^[\w-]{16,64}$/.test(guestToken) ? guestToken : undefined;
    const [own, saved, local] = await Promise.all([
      userId ? ctx.db.query('evenings').withIndex('by_creator', (q) => q.eq('creatorId', userId)).order('desc').take(20) : [],
      device ? ctx.db.query('evenings').withIndex('by_creator_guest', (q) => q.eq('creatorGuest', device)).order('desc').take(20) : [],
      Promise.all(
        tokens
          .filter((tok) => /^[\w-]{16,64}$/.test(tok))
          .slice(0, 20)
          .map((tok) => byToken(ctx, tok)),
      ),
    ]);
    const evenings = [...new Map([...own, ...saved, ...local].filter((e) => e !== null && e.endsAt >= now).map((e) => [e!._id, e!])).values()]
      .sort((a, b) => a.stops[0].at - b.stops[0].at)
      .slice(0, 20);
    return Promise.all(
      evenings.map(async (evening) => {
        const items = (await Promise.all(evening.stops.map((s) => itemOf(ctx, s)))).filter((x) => x !== null);
        const first = items[0];
        return {
          token: evening.shareToken,
          at: evening.stops[0].at,
          mine: owns(evening, { userId, guestToken: device }),
          titles: items.map((x) => (x.kind === 'place' ? x.place.name : x.event.title)),
          ...(!first ? { image: null, noImage: false, credit: null } : first.kind === 'place' ? await imageFor(ctx, first.place) : await imageFor(ctx, first.event, first.place)),
        };
      }),
    );
  },
});

/** The owner deletes the evening: its link stops working. Others only forget it on their device. Unknown = gone already. */
export const remove = mutation({
  args: { token: v.string(), guestToken: v.optional(v.string()) },
  handler: async (ctx, { token, guestToken }) => {
    const evening = await byToken(ctx, token);
    if (!evening) return;
    if (!owns(evening, { userId: await authUserId(ctx), guestToken })) throw new ConvexError('not yours');
    await ctx.db.delete(evening._id);
  },
});

/** Daily (convex/crons.ts): evenings go a day after their last stop. */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query('evenings')
      .withIndex('by_ends', (q) => q.lt('endsAt', Date.now() - DAY))
      .take(200);
    await Promise.all(old.map((e) => ctx.db.delete(e._id)));
    // More left than one batch: continue right away instead of waiting a day.
    if (old.length === 200) await ctx.scheduler.runAfter(0, internal.evenings.cleanup, {});
  },
});
