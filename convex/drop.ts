// Wochenend-Drop (docs/tech/MANAGE.md "Wochenend-Drop", PRODUCT.md P4): admin editor, publish cron, public query.
import { makeFunctionReference } from 'convex/server';
import { ConvexError, v } from 'convex/values';

import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { eventRow, placeRow } from './feed';
import { audit, requireAdmin } from './lib/access';
import { ageAt } from './lib/age';
import { activeDeal, dealValidAt } from './lib/deals';
import { DROP_TTL_MS, checkDrop, eventOver, nextSlot as nextSlotAt, type DropItem } from './lib/drop';

// By name, so this file compiles whether or not convex/notify.ts already exports it.
const pushToUsers = makeFunctionReference<
  'action',
  { userIds: Id<'users'>[]; title: string; body: string; url: string }
>('notify:pushToUsers');

// Never names alcohol (docs/tech/AGE.md rule 8): the same text goes to every age.
const PUSH_BODY = 'Deine Picks fürs Wochenende sind da.';
const PUSH_CHUNK = 500;
const LIST_CAP = 200;

const itemValidator = v.object({ kind: v.union(v.literal('event'), v.literal('place')), id: v.string(), blurb: v.string() });

async function cityBySlug(ctx: QueryCtx, slug: string) {
  return ctx.db
    .query('cities')
    .withIndex('by_slug', (q) => q.eq('slug', slug))
    .unique();
}

async function requireCity(ctx: QueryCtx, slug: string) {
  const city = await cityBySlug(ctx, slug);
  if (!city) throw new ConvexError('no city');
  return city;
}

/** The event or place behind a pick, or null when the id is no longer (or never was) a document. */
async function resolve(ctx: QueryCtx, item: DropItem) {
  if (item.kind === 'event') {
    const id = ctx.db.normalizeId('events', item.id);
    const event = id && (await ctx.db.get(id));
    return event ? { kind: 'event' as const, event } : null;
  }
  const id = ctx.db.normalizeId('places', item.id);
  const place = id && (await ctx.db.get(id));
  return place ? { kind: 'place' as const, place } : null;
}

// --- Admin ---

export const adminList = query({
  args: { citySlug: v.optional(v.string()) },
  handler: async (ctx, { citySlug }) => {
    await requireAdmin(ctx);
    const city = citySlug ? await cityBySlug(ctx, citySlug) : null;
    if (citySlug && !city) return [];
    // shortcut: reads the latest 200 drops and sorts in memory; one drop a week per city keeps that small for years
    const all = await ctx.db.query('drops').order('desc').take(LIST_CAP);
    return all
      .filter((d) => !city || d.cityId === city._id)
      .sort((a, b) => b.publishAt - a.publishAt)
      .slice(0, 50)
      .map((d) => ({ _id: d._id, title: d.title, status: d.status, publishAt: d.publishAt, itemCount: d.items.length }));
  },
});

export const adminGet = query({
  args: { dropId: v.id('drops') },
  handler: async (ctx, { dropId }) => {
    await requireAdmin(ctx);
    const drop = await ctx.db.get(dropId);
    if (!drop) return null;
    const city = await ctx.db.get(drop.cityId);
    const items = await Promise.all(
      drop.items.map(async (item) => {
        const r = await resolve(ctx, item);
        if (r?.kind === 'event') {
          const place = r.event.placeId ? await ctx.db.get(r.event.placeId) : null;
          return {
            ...item,
            title: r.event.title,
            startsAt: r.event.startsAt,
            placeName: place?.name ?? null,
            missing: r.event.status !== 'published' || eventOver(r.event, drop.publishAt),
          };
        }
        if (r?.kind === 'place') {
          return { ...item, title: r.place.name, startsAt: null, placeName: null, missing: r.place.status !== 'published' };
        }
        return { ...item, title: null, startsAt: null, placeName: null, missing: true };
      }),
    );
    return {
      _id: drop._id,
      citySlug: city?.slug ?? null,
      title: drop.title,
      intro: drop.intro ?? null,
      status: drop.status,
      publishAt: drop.publishAt,
      items,
    };
  },
});

export const save = mutation({
  args: {
    dropId: v.optional(v.id('drops')),
    citySlug: v.string(),
    title: v.string(),
    intro: v.optional(v.string()),
    items: v.array(itemValidator),
    publishAt: v.number(),
  },
  handler: async (ctx, { dropId, citySlug, ...input }) => {
    const user = await requireAdmin(ctx);
    const city = await requireCity(ctx, citySlug);
    const fields = checkDrop(input);
    for (const item of fields.items) {
      const r = await resolve(ctx, item);
      const cityId = r?.kind === 'event' ? r.event.cityId : r?.place.cityId;
      if (cityId !== city._id) throw new ConvexError('unknown item');
    }
    if (!dropId) {
      const id = await ctx.db.insert('drops', { cityId: city._id, status: 'draft', ...fields });
      await audit(ctx, { user }, 'drop.create', { target: id, detail: fields.title });
      return id;
    }
    const drop = await ctx.db.get(dropId);
    if (!drop) throw new ConvexError('not found');
    if (drop.cityId !== city._id) throw new ConvexError('mixed cities');
    // A published drop keeps its date (it decides how long the app shows it) and is not sent again.
    await ctx.db.patch(dropId, drop.status === 'published' ? { ...fields, publishAt: drop.publishAt } : fields);
    await audit(ctx, { user }, 'drop.update', { target: dropId, detail: fields.title });
    return dropId;
  },
});

export const setStatus = mutation({
  args: { dropId: v.id('drops'), status: v.union(v.literal('draft'), v.literal('scheduled')) },
  handler: async (ctx, { dropId, status }) => {
    const user = await requireAdmin(ctx);
    const drop = await ctx.db.get(dropId);
    if (!drop) throw new ConvexError('not found');
    // Published is final: going back would send the push a second time.
    if (drop.status === 'published') throw new ConvexError('bad status');
    await ctx.db.patch(dropId, { status });
    await audit(ctx, { user }, 'drop.status', { target: dropId, detail: status });
  },
});

export const publishNow = mutation({
  args: { dropId: v.id('drops') },
  handler: async (ctx, { dropId }) => {
    const user = await requireAdmin(ctx);
    const drop = await ctx.db.get(dropId);
    if (!drop) throw new ConvexError('not found');
    if (drop.status === 'published') throw new ConvexError('bad status');
    const now = Date.now();
    const sentTo = await publish(ctx, { ...drop, publishAt: now }, now);
    await audit(ctx, { user }, 'drop.publish', { target: dropId, detail: `push: ${sentTo}` });
    return { sentTo };
  },
});

export const remove = mutation({
  args: { dropId: v.id('drops') },
  handler: async (ctx, { dropId }) => {
    const user = await requireAdmin(ctx);
    const drop = await ctx.db.get(dropId);
    if (!drop) throw new ConvexError('not found');
    if (drop.status === 'published') throw new ConvexError('bad status');
    await ctx.db.delete(dropId);
    await audit(ctx, { user }, 'drop.remove', { target: dropId, detail: drop.title });
  },
});

/** Picker rows: published events starting in [from, to) and published places; `search` matches title and place name. */
export const candidates = query({
  args: { citySlug: v.string(), from: v.number(), to: v.number(), search: v.optional(v.string()) },
  handler: async (ctx, { citySlug, from, to, search }) => {
    await requireAdmin(ctx);
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return [];
    const needle = search?.trim().toLowerCase();
    const hit = (...texts: (string | undefined)[]) => !needle || texts.some((t) => t?.toLowerCase().includes(needle));

    // shortcut: reads up to 200 events and 200 places and filters in memory, fine for one city; add a search index past that
    const places = (
      await ctx.db
        .query('places')
        .withIndex('by_city', (q) => q.eq('cityId', city._id))
        .take(LIST_CAP)
    ).filter((p) => p.status === 'published');
    const byId = new Map(places.map((p) => [p._id, p]));
    const deals = new Map(await Promise.all(places.map(async (p) => [p._id, !!(await activeDeal(ctx, p._id))] as const)));
    const events = await ctx.db
      .query('events')
      .withIndex('by_city_status_start', (q) =>
        q.eq('cityId', city._id).eq('status', 'published').gte('startsAt', from).lt('startsAt', to),
      )
      .take(LIST_CAP);

    return [
      ...events
        .map((e) => ({ e, place: e.placeId ? byId.get(e.placeId) : undefined }))
        .filter(({ e, place }) => hit(e.title, place?.name))
        .map(({ e, place }) => ({
          kind: 'event' as const,
          id: e._id as string,
          title: e.title,
          startsAt: e.startsAt as number | null,
          placeName: place?.name ?? null,
          hasDeal: !!(e.placeId && deals.get(e.placeId)),
        })),
      ...places
        .filter((p) => hit(p.name))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((p) => ({
          kind: 'place' as const,
          id: p._id as string,
          title: p.name,
          startsAt: null as number | null,
          placeName: null as string | null,
          hasDeal: !!deals.get(p._id),
        })),
    ];
  },
});

/** The next Thursday 17:00 city-local time (epoch ms): the editor's default for `publishAt`. */
export const nextSlot = query({
  args: { now: v.number(), citySlug: v.optional(v.string()) },
  handler: async (ctx, { now, citySlug }) => {
    await requireAdmin(ctx);
    const city = citySlug ? await requireCity(ctx, citySlug) : await ctx.db.query('cities').first();
    if (!city) throw new ConvexError('no city');
    return nextSlotAt(now, city.timezone);
  },
});

// --- Publishing ---

/**
 * Marks the drop published and schedules the push, in one transaction, so the push goes out exactly once.
 * Returns how many users it goes to.
 */
async function publish(ctx: MutationCtx, drop: Doc<'drops'>, now: number) {
  await ctx.db.patch(drop._id, { status: 'published', publishAt: drop.publishAt });
  // shortcut: scans all users (no index on dropOptIn, no city per user); add `users.by_dropOptIn` past ~10k users
  const users = await ctx.db.query('users').collect();
  const userIds = users
    .filter((u) => u.dropOptIn)
    // Known to be under 16: no marketing push (docs/tech/AGE.md rule 8). Unknown age gets it.
    .filter((u) => !(u.birthYear && u.birthMonth && ageAt({ year: u.birthYear, month: u.birthMonth }, now) < 16))
    .map((u) => u._id);
  for (let i = 0; i < userIds.length; i += PUSH_CHUNK) {
    await ctx.scheduler.runAfter(0, pushToUsers, {
      userIds: userIds.slice(i, i + PUSH_CHUNK),
      title: drop.title,
      body: PUSH_BODY,
      url: '/drop',
    });
  }
  return userIds.length;
}

/** Cron, every 10 minutes: every scheduled drop that is due goes live. Safe to rerun: a published drop is skipped. */
export const publishDue = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    let published = 0;
    for (const city of await ctx.db.query('cities').collect()) {
      const due = await ctx.db
        .query('drops')
        .withIndex('by_city_status', (q) => q.eq('cityId', city._id).eq('status', 'scheduled').lte('publishAt', now))
        .collect();
      for (const drop of due) {
        await publish(ctx, drop, now);
        published++;
      }
    }
    return published;
  },
});

// --- Public ---

/** The city's newest drop published in the last 7 days, or null. Rows have the shape of `feed.list` / `feed.places`. */
export const current = query({
  // Client passes its clock; queries can't use Date.now() without losing caching.
  args: { citySlug: v.string(), now: v.number() },
  handler: async (ctx, { citySlug, now }) => {
    const city = await cityBySlug(ctx, citySlug);
    if (!city) return null;
    const drop = await ctx.db
      .query('drops')
      .withIndex('by_city_status', (q) =>
        q.eq('cityId', city._id).eq('status', 'published').gte('publishAt', now - DROP_TTL_MS),
      )
      .order('desc')
      .first();
    if (!drop) return null;

    const items = await Promise.all(
      drop.items.map(async ({ kind, blurb, id }) => {
        const r = await resolve(ctx, { kind, blurb, id });
        if (r?.kind === 'event') {
          const { event } = r;
          if (event.status !== 'published' || eventOver(event, now)) return null;
          const place = event.placeId ? await ctx.db.get(event.placeId) : null;
          const deal = event.placeId ? await activeDeal(ctx, event.placeId) : null;
          const row = await eventRow(
            ctx,
            event,
            place?.status === 'published' ? place : null,
            deal && dealValidAt(deal, event.startsAt, city.timezone) ? deal : null,
          );
          return { kind: 'event' as const, blurb, event: row };
        }
        if (r?.kind === 'place' && r.place.status === 'published') {
          return { kind: 'place' as const, blurb, place: await placeRow(ctx, r.place, await activeDeal(ctx, r.place._id)) };
        }
        return null;
      }),
    );
    return {
      _id: drop._id,
      title: drop.title,
      intro: drop.intro ?? null,
      publishAt: drop.publishAt,
      items: items.filter((i) => i !== null),
    };
  },
});
