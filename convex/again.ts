// "Nochmal?" (docs/tech/VISITS.md): right after "War super", what to do again with the same people. The ladder is pure
// and tested in convex/lib/again.ts; this loads its candidates.
import { v } from 'convex/values';

import { query } from './_generated/server';
import { again, AHEAD } from './lib/again';
import { proofOf } from './lib/hype';
import { fromWallClock } from './lib/time';

// shortcut: the city's next two weeks in one read, filtered in memory (as the feed, SAMPLE_CAP); fine for one city.
// Past that the latest of the two weeks are missing from the offer: index events by category then.
const CAP = 500;

/**
 * The options of the plan to offer for a liked visit (`visits.pending`: its `eventId` or `placeId`, and its night
 * `day`): none, or the lead and one or two more. Public data only, so it needs no account. `age`: the viewer's, if
 * known. `now`: the client's clock. Live: an option that is cancelled or taken down while the card shows drops out.
 */
export const offer = query({
  args: { eventId: v.optional(v.id('events')), placeId: v.optional(v.id('places')), day: v.string(), age: v.optional(v.number()), now: v.number() },
  handler: async (ctx, { eventId, placeId, day, age, now }) => {
    const event = eventId ? await ctx.db.get(eventId) : null;
    const likedPlace = event ? event.placeId : placeId;
    const place = likedPlace ? await ctx.db.get(likedPlace) : null;
    const doc = event ?? place;
    const city = doc && (await ctx.db.get(doc.cityId));
    if (!doc || !city || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return [];
    const category = doc.categories[0];
    const seriesId = event?.seriesId;

    const [dates, soon] = await Promise.all([
      // The next dates of the series, however far off. A few, since some may be cancelled.
      seriesId
        ? ctx.db
            .query('events')
            .withIndex('by_series_occurrence', (q) => q.eq('seriesId', seriesId).gt('occurrence', day))
            .take(8)
        : [],
      ctx.db
        .query('events')
        .withIndex('by_city_status_start', (q) => q.eq('cityId', doc.cityId).eq('status', 'published').gt('startsAt', now).lt('startsAt', now + AHEAD))
        .take(CAP),
    ]);
    // Every other step asks for the liked thing's main category.
    const candidates = [...dates, ...soon.filter((e) => category !== undefined && e.categories.includes(category))];
    // An event without a tier of its own has its place's (as `eventRow`, convex/feed.ts).
    const places = new Map(await Promise.all([...new Set(candidates.flatMap((e) => e.placeId ?? []))].map(async (id) => [id, await ctx.db.get(id)] as const)));

    const [y, m, d] = day.split('-').map(Number);
    return again(
      // A place's visit only knows the night: 20:00.
      { kind: event ? 'event' : 'place', eventId: event?._id, placeId: place?._id, seriesId, category, at: event ? event.startsAt : fromWallClock(y, m, d, 20, city.timezone) },
      candidates.map((e) => {
        const tier = e.tier ?? (e.placeId && places.get(e.placeId)?.tier) ?? 'normal';
        return { ...e, tier, proof: proofOf(e, tier) };
      }),
      place,
      { age, now, tz: city.timezone },
    );
  },
});
