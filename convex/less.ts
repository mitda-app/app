// "Weniger davon" (docs/tech/RANKING.md): what the signed-in person wants less of in their picks, kept on their own
// user row (`users.less`). The client reads it from `users.me` into `Viewer.less` of convex/lib/rank.ts. It only
// changes what gets a poster: nothing leaves the timeline, the map or search.
import { v } from 'convex/values';

import type { Id } from './_generated/dataModel';
import { mutation, query } from './_generated/server';
import { optionalUser, requireUser } from './lib/access';
import { labels } from './lib/manage';
import { LESS_KINDS } from './lib/rank';

// A full list drops its oldest entry: nobody mutes this much on purpose, and an error would help no one.
const MAX = { categories: 20, places: 50, series: 50 };
const NONE: { categories: string[]; places: Id<'places'>[]; series: Id<'eventSeries'>[]; kinds?: string[] } = { categories: [], places: [], series: [] };
const kindOf = (kind: string | undefined) => ((LESS_KINDS as readonly string[]).includes(kind ?? '') ? kind : undefined);
const INTERESTS_MAX = 40; // as in `users.updateProfile`

/** One thing per call: a category key, a place, a series, or a kind of suggestion (`LESS_KINDS`; one we don't know is ignored). */
const what = { category: v.optional(v.string()), placeId: v.optional(v.id('places')), seriesId: v.optional(v.id('eventSeries')), kind: v.optional(v.string()) };

const put = <T>(list: T[], item: T | undefined, max: number) => (item === undefined ? list : [...list.filter((x) => x !== item), item].slice(-max));
const drop = <T>(list: T[], item: T | undefined) => list.filter((x) => x !== item);

/**
 * "Weniger {Kategorie}" / "Nichts mehr von {Ort}" / "Diese Reihe nicht mehr". A category that was one of the person's
 * chosen interests leaves them too; `interest` says so, so that an undo can put it back.
 */
export const add = mutation({
  args: what,
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const [category] = args.category === undefined ? [] : labels([args.category], 1, 'bad categories');
    // Only what exists can be muted.
    const [place, series] = await Promise.all([args.placeId && ctx.db.get(args.placeId), args.seriesId && ctx.db.get(args.seriesId)]);
    const less = user.less ?? NONE;
    const interest = category !== undefined && !!user.interests?.includes(category);
    await ctx.db.patch(user._id, {
      less: {
        categories: put(less.categories, category, MAX.categories),
        places: put(less.places, place?._id, MAX.places),
        series: put(less.series, series?._id, MAX.series),
        kinds: put(less.kinds ?? [], kindOf(args.kind), LESS_KINDS.length),
      },
      ...(interest ? { interests: drop(user.interests!, category) } : {}),
    });
    return { interest };
  },
});

/** Takes it back (the toast's undo, Konto → Interessen). `interest`: the category was a chosen interest before, and is one again. */
export const remove = mutation({
  args: { ...what, interest: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const less = user.less ?? NONE;
    const back = args.interest && args.category !== undefined && less.categories.includes(args.category);
    await ctx.db.patch(user._id, {
      less: { categories: drop(less.categories, args.category), places: drop(less.places, args.placeId), series: drop(less.series, args.seriesId), kinds: drop(less.kinds ?? [], args.kind) },
      ...(back ? { interests: labels([...(user.interests ?? []), args.category!], INTERESTS_MAX, 'bad interests') } : {}),
    });
  },
});

/** The caller's list with names, newest last, for Konto → Interessen (empty for guests). Places and series that are gone are left out. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const less = (await optionalUser(ctx))?.less ?? NONE;
    const [places, series] = await Promise.all([Promise.all(less.places.map((id) => ctx.db.get(id))), Promise.all(less.series.map((id) => ctx.db.get(id)))]);
    return {
      categories: less.categories,
      kinds: less.kinds ?? [],
      places: places.flatMap((p) => (p ? [{ _id: p._id, name: p.name }] : [])),
      series: series.flatMap((s) => (s ? [{ _id: s._id, title: s.title }] : [])),
    };
  },
});
