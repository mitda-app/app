// Programm (docs/tech/ADMIN.md "Rework v4"): the admin's week of events, with thin days and finds as suggestions.
import { ConvexError, v } from 'convex/values';

import { query } from './_generated/server';
import { EVENT_STATUSES } from './admin';
import { OWN_SOURCES } from './finds';
import { requireAdmin } from './lib/access';
import { cached } from './lib/cache';
import { cityBySlug } from './lib/city';
import { THIN } from './lib/digest';
import { imageFor } from './lib/images';
import { fromWallClock, localDate, wallClock } from './lib/time';

const ROWS = 500; // events one status may have in one week
// Not a source's: a venue's, an admin's, the seed's (the same list as convex/finds.ts).

/**
 * One city's week as the Programm page shows it: seven city-local days from the day `from` falls on, each with its
 * events as summaries (what a card needs, not the rows), how many of them guests see (`count`) and whether that is
 * thin (the digest's rule). A found event that still waits is a `suggestion`.
 */
export const week = query({
  args: { citySlug: v.string(), from: v.number() },
  handler: async (ctx, { citySlug, from }) => {
    await requireAdmin(ctx);
    const city = await cityBySlug(ctx, citySlug);
    if (!city) throw new ConvexError('no city');
    const tz = city.timezone;
    const w = wallClock(from, tz);
    const starts = Array.from({ length: 8 }, (_, i) => fromWallClock(w.y, w.m, w.d + i, 0, tz));
    const rows = (
      await Promise.all(
        EVENT_STATUSES.map((status) =>
          ctx.db
            .query('events')
            .withIndex('by_city_status_start', (q) => q.eq('cityId', city._id).eq('status', status).gte('startsAt', starts[0]).lt('startsAt', starts[7]))
            .take(ROWS),
        ),
      )
    )
      .flat()
      .filter((e) => !e.binnedAt) // in the bin (convex/bin.ts)
      .sort((a, b) => a.startsAt - b.startsAt);
    const get = cached(ctx);
    const events = await Promise.all(
      rows.map(async (e) => {
        const place = await get(e.placeId);
        const found = !OWN_SOURCES.includes(e.source);
        const suggestion = found && e.review === 'pending';
        // Only a waiting find can have a made-up time; the others skip the read.
        const find = suggestion
          ? await ctx.db
              .query('finds')
              .withIndex('by_event', (q) => q.eq('eventId', e._id))
              .first()
          : null;
        const { image, noImage } = await imageFor(ctx, e, place);
        // shortcut: the rule of `finds.newEvents` plus the picture, not the tile's cells; call the facts function of
        // convex/lib/facts.ts once it exists, so a card and its tile can never count differently.
        const missing = [!e.placeId && 'place', find?.fact?.noTime && 'time', e.categories.length === 0 && 'categories', !e.isFree && e.priceMin === undefined && 'price', !image && !noImage && 'picture'].filter((m): m is string => !!m);
        return {
          _id: e._id,
          title: e.title,
          startsAt: e.startsAt,
          categories: e.categories,
          image,
          status: e.status,
          review: e.review ?? null,
          /** The source's name when a source brought it. */
          source: found ? e.source : null,
          suggestion,
          placeName: place?.name ?? null,
          organizerId: e.organizerId ?? null,
          missing,
        };
      }),
    );
    return {
      timezone: tz,
      days: starts.slice(0, 7).map((start, i) => {
        const mine = events.filter((e) => e.startsAt >= start && e.startsAt < starts[i + 1]);
        const count = mine.filter((e) => e.status === 'published').length;
        return { date: localDate(start, tz), from: start, count, thin: count < THIN, events: mine };
      }),
    };
  },
});

/** What the event's page needs beside its tile (`facts.event`): where its actions and links go, and its ranking. Null when it is gone. */
export const event = query({
  args: { eventId: v.string() },
  handler: async (ctx, { eventId }) => {
    await requireAdmin(ctx);
    const id = ctx.db.normalizeId('events', eventId);
    const e = id && (await ctx.db.get(id));
    if (!e) return null;
    return {
      _id: e._id,
      title: e.title,
      status: e.status,
      review: e.review ?? null,
      found: !OWN_SOURCES.includes(e.source),
      sourceUrl: e.sourceUrl ?? null,
      placeId: e.placeId ?? null,
      organizerId: e.organizerId ?? null,
      tier: e.tier ?? null,
      fitAgeMin: e.fitAgeMin ?? null,
      fitAgeMax: e.fitAgeMax ?? null,
      hype: e.hype ?? null,
      hypeOverride: e.hypeOverride ?? null,
    };
  },
});
