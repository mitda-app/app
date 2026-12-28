// The cinema programme (docs/tech/CINEMA.md). A web source whose address is a CineStar cinema is read here instead of
// as a page (finder.read hands it over): its ordinary films become `films` and `showings`, a programme of their own
// that never floods the feed or the review queue; its special screenings go to the finder as facts, like any event.
// A showing becomes an event (status 'showing') only when someone puts it in a plan, so plans, votes, "Wie war's?" and
// older builds handle it as the event they already know.
import { ConvexError, v } from 'convex/values';

import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalMutation, internalQuery, mutation, query, type ActionCtx } from './_generated/server';
import type { Job } from './batch';
import { readFailed, readOk } from './finder';
import { gateFacts } from './judge';
import { aboutOf, ADS_MIN, CINESTAR, cinestarOf, readFeed, type FeedCinema, type FeedFilm } from './lib/cinema';
import { EATS, PUBS } from './lib/categories';
import { cityBySlug } from './lib/city';
import { dealAt } from './lib/deals';
import { confirmedHours, hoursState, openAt } from './lib/hours';
import { imageFor } from './lib/images';
import { fetchChecked } from './lib/fetchChecked';
import { caller, countersOf, tryHits } from './lib/rateLimit';
import { DAY, fromWallClock, HOUR, MIN, wallClock } from './lib/time';
import { copy, mirrorImages } from './mirror';
import { planDeal } from './plans';

const AHEAD = 14 * DAY; // the programme a cinema has published; further out is mostly empty
const SPECIALS_AHEAD = 42 * DAY; // the finder's own window (finder.ts `AHEAD`)
const MAX_FILM_READS = 30; // runtime and poster per new film, per read: the rest come with the next read
const JSON_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'application/json',
  'Accept-Language': 'de-DE,de;q=0.9',
};

async function json<T>(url: string): Promise<T> {
  const got = await fetchChecked(url, JSON_HEADERS);
  if (!got) throw new Error('unreachable');
  if (!got.res.ok) throw new Error(`http ${got.res.status}`);
  // The feed is not a published interface: a change of shape is a failed read the admins hear about, never an empty programme.
  return (await got.res.json().catch(() => {
    throw new Error('cinema feed changed');
  })) as T;
}

/** Reads a CineStar source; throws an error code for the finder's `failed` (finder.read catches it). */
export async function readCinema(ctx: ActionCtx, s: Doc<'sources'>, at: number, tz: string, job: Job) {
  const named = cinestarOf(s.url ?? '');
  if (!named) throw new Error('cinema feed changed');
  const cinemas = await json<FeedCinema[]>(`${CINESTAR}/api/cinema/`);
  if (!Array.isArray(cinemas)) throw new Error('cinema feed changed');
  const cinema = cinemas.find((c) => ('id' in named ? c.id === named.id : c.slug === named.slug || `kino-${c.slug}` === named.slug));
  if (!cinema) throw new Error('no cinema');
  const feed = await json<FeedFilm[]>(`${CINESTAR}/api/cinema/${cinema.id}/show/`);
  if (!Array.isArray(feed)) throw new Error('cinema feed changed');
  const { films, showings, specials } = readFeed(feed, cinema, tz);
  if (films.length + specials.length === 0) throw new Error('no events');

  // Special screenings: one fact each, through the finder's review like every found event.
  const facts = specials
    .filter((x) => x.startsAt > at - 6 * HOUR && x.startsAt < at + SPECIALS_AHEAD)
    .map((x) => ({
      key: x.key,
      title: x.title,
      startsAt: x.startsAt,
      url: x.url,
      ticketUrl: x.ticketUrl,
      ageMin: x.ageMin,
      categories: ['film'],
      setting: 'indoor' as const,
      image: x.image,
      imageCredit: x.image ? 'CineStar' : undefined,
    }));
  // Specials further out are still listed: not "Verschwunden" (finds.markGone).
  const listed = specials.filter((x) => x.startsAt >= at + SPECIALS_AHEAD).map((x) => x.key);
  const judged = await gateFacts(ctx, s, facts, '', job, at);
  if (facts.length) await ctx.runMutation(internal.finder.ingest, { sourceId: s._id, facts, judged, reader: 'cinestar', listed, at });

  // Runtime, first name of the cast and our copy of the poster: once per film, read from its own page in the feed.
  const known = new Map((await ctx.runQuery(internal.cinema.known, { keys: films.map((f) => f.key) })).map((k) => [k.key, k]));
  let reads = 0;
  const extra = new Map<string, { minutes?: number; cast?: string; people?: string[]; director?: string; year?: number; country?: string; about?: string; aboutBy?: string; posterId?: Id<'_storage'> }>();
  for (const f of films) {
    const k = known.get(f.key);
    if (k?.read || reads >= MAX_FILM_READS) continue;
    reads++;
    const movie = await json<{ duration?: number | string; productionYear?: number | string; productionCountry?: string; teaser?: unknown; claim?: unknown; unmappedStars?: { casts?: string[]; directors?: string[] } }>(`${CINESTAR}/api/movie/${f.movie}/`).catch(() => null);
    const names = (list: unknown) => (Array.isArray(list) ? list.filter((c): c is string => typeof c === 'string' && !!c.trim()).map((c) => c.trim().slice(0, 60)) : []);
    const people = names(movie?.unmappedStars?.casts).slice(0, 5);
    const year = Number(movie?.productionYear);
    const minutes = Number(movie?.duration);
    const posterId = !k?.posterId && f.poster ? ((await copy(ctx, f.poster).catch(() => null)) ?? undefined) : undefined;
    extra.set(f.key, {
      minutes: Number.isFinite(minutes) && minutes > 0 && minutes < 600 ? minutes : undefined,
      cast: people[0],
      ...(movie && { people, director: names(movie.unmappedStars?.directors)[0], year: year > 1880 && year < 2100 ? year : undefined, country: typeof movie.productionCountry === 'string' ? movie.productionCountry.slice(0, 60) || undefined : undefined, ...aboutOf(movie.teaser, movie.claim) }),
      posterId,
    });
  }
  await ctx.runMutation(internal.cinema.store, {
    sourceId: s._id,
    at,
    discountDay: cinema.discountDay && cinema.discountDay >= 1 && cinema.discountDay <= 7 ? cinema.discountDay : undefined,
    count: films.length + facts.length,
    films: films.map((f) => ({ key: f.key, title: f.title.slice(0, 200), genres: f.genres.slice(0, 5), moods: f.moods, fsk: f.fsk, week: f.week, url: f.url, poster: f.poster, ...extra.get(f.key) })),
    showings: showings.filter((x) => x.startsAt > at - 6 * HOUR && x.startsAt < at + AHEAD),
  });
}

export const known = internalQuery({
  args: { keys: v.array(v.string()) },
  handler: async (ctx, { keys }) =>
    (
      await Promise.all(
        keys.map(async (key) => {
          const f = await ctx.db
            .query('films')
            .withIndex('by_key', (q) => q.eq('key', key))
            .unique();
          // `read`: its own page was read once (`about` is set by every read that got it, '' when it has none; films read
          // before `about` existed are read once more for it).
          return f && { key, read: f.about !== undefined, posterId: f.posterId };
        }),
      )
    ).filter((x) => x !== null),
});

const filmV = v.object({
  key: v.string(),
  title: v.string(),
  genres: v.array(v.string()),
  moods: v.array(v.string()),
  fsk: v.optional(v.number()),
  week: v.optional(v.number()),
  url: v.optional(v.string()),
  poster: v.optional(v.string()),
  minutes: v.optional(v.number()),
  cast: v.optional(v.string()),
  people: v.optional(v.array(v.string())),
  director: v.optional(v.string()),
  year: v.optional(v.number()),
  country: v.optional(v.string()),
  about: v.optional(v.string()),
  aboutBy: v.optional(v.string()),
  posterId: v.optional(v.id('_storage')),
});
const showingV = v.object({ key: v.string(), film: v.string(), startsAt: v.number(), ov: v.boolean(), ticketUrl: v.optional(v.string()) });

/** Every field of `next` already holds that value in `old` (arrays by content). */
const sameFields = (next: object, old: object) =>
  Object.entries(next).every(([k, val]) => JSON.stringify(val) === JSON.stringify((old as Record<string, unknown>)[k]));

/** One read's films and showings: what the cinema no longer lists from now on is taken out (a planned one keeps its event). */
export const store = internalMutation({
  args: { sourceId: v.id('sources'), at: v.number(), discountDay: v.optional(v.number()), count: v.number(), films: v.array(filmV), showings: v.array(showingV) },
  handler: async (ctx, { sourceId, at, discountDay, count, films, showings }) => {
    const s = await ctx.db.get(sourceId);
    if (!s) return;
    if (!s.placeId) return void (await readFailed(ctx, s, at, 'no place'));
    const ids = new Map<string, Id<'films'>>();
    const oldFilms = await Promise.all(films.map((f) => ctx.db.query('films').withIndex('by_key', (q) => q.eq('key', f.key)).unique()));
    for (const [i, f] of films.entries()) {
      const old = oldFilms[i];
      const row = { ...f, seenAt: at, posterId: f.posterId ?? old?.posterId, minutes: f.minutes ?? old?.minutes, cast: f.cast ?? old?.cast, people: f.people ?? old?.people, director: f.director ?? old?.director, year: f.year ?? old?.year, country: f.country ?? old?.country, about: f.about ?? old?.about, aboutBy: f.about !== undefined ? f.aboutBy : old?.aboutBy };
      if (old) {
        // A poster copied twice (two reads at once): the newer copy is not kept.
        if (f.posterId && old.posterId && f.posterId !== old.posterId) await ctx.storage.delete(f.posterId);
        const { seenAt, ...next } = { ...row, posterId: old.posterId ?? f.posterId };
        // Unchanged: no write (every write re-runs the open programmes); `seenAt` only needs to be about a day fresh for cleanup.
        if (!sameFields(next, old) || old.seenAt < at - DAY) await ctx.db.patch(old._id, { ...next, seenAt });
        ids.set(f.key, old._id);
      } else ids.set(f.key, await ctx.db.insert('films', row));
    }
    const seen = new Set<string>();
    const oldShowings = await Promise.all(showings.map((x) => ctx.db.query('showings').withIndex('by_key', (q) => q.eq('key', x.key)).unique()));
    for (const [i, x] of showings.entries()) {
      const filmId = ids.get(x.film);
      if (!filmId) continue;
      seen.add(x.key);
      const old = oldShowings[i];
      const row = { cityId: s.cityId, placeId: s.placeId, sourceId, filmId, startsAt: x.startsAt, ov: x.ov, ticketUrl: x.ticketUrl };
      if (!old) {
        await ctx.db.insert('showings', { key: x.key, ...row });
        continue;
      }
      if (!sameFields(row, old)) await ctx.db.patch(old._id, row);
      // Moved: its event moves with it. shortcut: no notice to the plan's people, as a cinema rarely moves a showing; send one via convex/changes.ts when it happens.
      if (old.eventId && old.startsAt !== x.startsAt) {
        const film = await ctx.db.get(filmId);
        await ctx.db.patch(old.eventId, { startsAt: x.startsAt, endsAt: endOfShowing(x.startsAt, film?.minutes) });
      }
    }
    const listed = await ctx.db
      .query('showings')
      .withIndex('by_source_start', (q) => q.eq('sourceId', sourceId).gt('startsAt', at))
      .take(2000);
    for (const x of listed) if (!seen.has(x.key)) await ctx.db.delete(x._id);
    await readOk(ctx, s, { checkedAt: at, count, reader: 'cinestar', discountDay });
  },
});

/** "Ende ca.": the start, the ads, the film. Unknown runtime: none. */
export const endOfShowing = (startsAt: number, minutes: number | undefined) => (minutes ? startsAt + (ADS_MIN + minutes) * MIN : undefined);

/** Daily: past showings go, and films no read listed for a month, with our copy of their poster. */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    // shortcut: the first 1000 by city, then start, which is every past showing while there is one city; go per city when a second one gets cinemas.
    const old = await ctx.db
      .query('showings')
      .withIndex('by_city_start')
      .order('asc')
      .take(1000);
    for (const x of old) if (x.startsAt < now - DAY) await ctx.db.delete(x._id);
    for (const f of await ctx.db.query('films').take(1000)) {
      // A month: a shared link to a film that ended still shows its name and poster, and what runs instead.
      if (f.seenAt > now - 30 * DAY) continue;
      const left = await ctx.db
        .query('showings')
        .withIndex('by_film', (q) => q.eq('filmId', f._id))
        .first();
      if (left) continue;
      if (f.posterId) await ctx.storage.delete(f.posterId);
      await ctx.db.delete(f._id);
    }
  },
});

/** The city-local day `offset` days from now, 06:00 to 06:00 (a late showing belongs to its evening). */
function dayWindow(offset: number, now: number, tz: string): [number, number] {
  const w = wallClock(now, tz);
  const from = fromWallClock(w.y, w.m, (w.h < 6 ? w.d - 1 : w.d) + offset, 6, tz);
  return [from, fromWallClock(w.y, w.m, (w.h < 6 ? w.d - 1 : w.d) + offset + 1, 6, tz)];
}

/**
 * The programme of one day: its films, each with the showings still ahead, by the next start. `placeId`: one cinema's.
 * `age`: films above the viewer's age are left out, as everywhere. A cinema's `kinotag`: the day is its cheap day.
 */
export const programme = query({
  args: { citySlug: v.string(), now: v.number(), offset: v.number(), placeId: v.optional(v.id('places')), age: v.optional(v.number()) },
  handler: async (ctx, { citySlug, now, offset, placeId, age }) => {
    const city = await cityBySlug(ctx, citySlug);
    if (!city || !Number.isInteger(offset) || offset < 0 || offset > 13) return null;
    const [dayFrom, to] = dayWindow(offset, now, city.timezone);
    // Today: only what is still to come (a minute's grace for the one starting now).
    const from = Math.max(dayFrom, now - 5 * MIN);
    const rows = placeId
      ? await ctx.db
          .query('showings')
          .withIndex('by_place_start', (q) => q.eq('placeId', placeId).gte('startsAt', from).lt('startsAt', to))
          .take(500)
      : await ctx.db
          .query('showings')
          .withIndex('by_city_start', (q) => q.eq('cityId', city._id).gte('startsAt', from).lt('startsAt', to))
          .take(1000);
    const films = new Map<Id<'films'>, Doc<'films'> | null>();
    const places = new Map<Id<'places'>, Doc<'places'> | null>();
    for (const x of rows) {
      if (!films.has(x.filmId)) films.set(x.filmId, await ctx.db.get(x.filmId));
      if (!places.has(x.placeId)) places.set(x.placeId, await ctx.db.get(x.placeId));
    }
    const out = new Map<Id<'films'>, { film: Doc<'films'>; showings: typeof rows }>();
    for (const x of rows) {
      const film = films.get(x.filmId);
      if (!film || places.get(x.placeId)?.status !== 'published') continue;
      if (age !== undefined && film.fsk !== undefined && film.fsk > age) continue;
      const entry = out.get(film._id) ?? { film, showings: [] };
      entry.showings.push(x);
      out.set(film._id, entry);
    }
    const weekday = wallClock(dayFrom + 12 * HOUR, city.timezone).weekday;
    const cinemas = await Promise.all(
      [...places.values()].flatMap((p) => (p?.status === 'published' ? [p] : [])).map(async (p) => {
        const sources = await ctx.db
          .query('sources')
          .withIndex('by_place', (q) => q.eq('placeId', p._id))
          .filter((q) => q.eq(q.field('binnedAt'), undefined))
          .take(20);
        const discountDay = sources.find((s) => s.discountDay)?.discountDay ?? null;
        return { _id: p._id, name: p.name, lat: p.lat, lng: p.lng, discountDay, kinotag: discountDay === weekday };
      }),
    );
    return {
      day: dayFrom,
      cinemas,
      films: await Promise.all(
        [...out.values()]
          .sort((a, b) => a.showings[0].startsAt - b.showings[0].startsAt)
          .map(async ({ film, showings }) => ({
            _id: film._id,
            title: film.title,
            genres: film.genres,
            moods: film.moods,
            minutes: film.minutes ?? null,
            fsk: film.fsk ?? null,
            cast: film.cast ?? null,
            isNew: film.week === 1,
            url: film.url ?? null,
            poster: film.posterId ? await ctx.storage.getUrl(film.posterId) : null,
            showings: showings.map((x) => ({ _id: x._id, startsAt: x.startsAt, endsAt: endOfShowing(x.startsAt, film.minutes) ?? null, ov: x.ov, placeId: x.placeId, ticketUrl: x.ticketUrl ?? null, eventId: x.eventId ?? null })),
          })),
      ),
    };
  },
});

/**
 * The events of these showings, made on first use (status 'showing': live for plans and votes, never listed), so the
 * plan sheet can put them in a plan like any event. Same order as asked.
 */
export const asEvents = mutation({
  args: { showingIds: v.array(v.id('showings')), guestToken: v.optional(v.string()) },
  handler: async (ctx, { showingIds, guestToken }) => {
    if (showingIds.length === 0 || showingIds.length > 5) throw new ConvexError('bad showings');
    const out: Id<'events'>[] = [];
    for (const id of showingIds) {
      const x = await ctx.db.get(id);
      if (!x) throw new ConvexError('gone');
      if (x.eventId && (await ctx.db.get(x.eventId))) {
        out.push(x.eventId);
        continue;
      }
      // Each new one is a row: limited like making a plan (plans.ts `mayPlan`).
      if (!(await tryHits(ctx, await countersOf(await caller(ctx), 'showing', guestToken, 60, 60, 2000), HOUR))) throw new ConvexError('rate limited');
      const film = await ctx.db.get(x.filmId);
      if (!film) throw new ConvexError('gone');
      const eventId = await ctx.db.insert('events', {
        cityId: x.cityId,
        placeId: x.placeId,
        title: film.title,
        subtitle: x.ov ? 'Originalfassung' : undefined,
        startsAt: x.startsAt,
        endsAt: endOfShowing(x.startsAt, film.minutes),
        categories: ['film'],
        setting: 'indoor',
        isFree: false,
        ageMin: film.fsk !== undefined && film.fsk >= 16 ? film.fsk : undefined,
        ticketUrl: x.ticketUrl,
        source: 'cinema',
        sourceUrl: film.url,
        verifiedAt: Date.now(),
        status: 'showing',
        tier: 'listed',
        imageUrl: film.poster,
        imageCredit: film.poster ? { creator: 'CineStar', pageUrl: film.url ?? CINESTAR } : undefined,
      });
      await ctx.db.patch(x._id, { eventId });
      out.push(eventId);
    }
    await mirrorImages(
      ctx,
      out.map((id) => ({ table: 'events' as const, id })),
    );
    return out;
  },
});

/**
 * "Danach, ums Eck": where the evening goes on after a film, around the cinema (the walk matrix, convex/walks.ts).
 * Open at `at` by its confirmed hours; one with a group deal then first, then the nearest. At most three.
 */
export const after = query({
  args: { placeId: v.id('places'), at: v.number(), age: v.optional(v.number()) },
  handler: async (ctx, { placeId, at, age }) => {
    const cinema = await ctx.db.get(placeId);
    const city = cinema && (await ctx.db.get(cinema.cityId));
    if (!cinema || !city) return [];
    const walks = await ctx.db
      .query('walks')
      .withIndex('by_place', (q) => q.eq('placeId', placeId))
      .first();
    const w = wallClock(at, city.timezone);
    const AFTER = [...PUBS, ...EATS, 'club', 'cafe'];
    const near = [...(walks?.near ?? [])].sort((a, b) => a.min - b.min).slice(0, 40);
    const open = (
      await Promise.all(
        near.map(async ({ id, min }) => {
          const p = await ctx.db.get(id);
          if (!p || p.status !== 'published' || !p.categories.some((c) => AFTER.includes(c))) return null;
          const hours = confirmedHours(p.hours, w);
          if (!hours || !openAt(hours, w)) return null;
          const state = hoursState(hours, w);
          const deal = await dealAt(ctx, id, at, city.timezone);
          return { p, min, until: state.open ? state.until : null, deal: deal && planDeal(deal, age) };
        }),
      )
    ).filter((x) => x !== null);
    const top = open.sort((a, b) => Number(!!b.deal) - Number(!!a.deal) || a.min - b.min).slice(0, 3);
    return Promise.all(
      top.map(async ({ p, min, until, deal }) => ({ _id: p._id, name: p.name, categories: p.categories, min, until, deal, ...(await imageFor(ctx, p)) })),
    );
  },
});

/**
 * One film's page (`/f/<id>`): its facts and every showing still ahead (the next 14 days), at every cinema. `onNow`
 * false: it is no longer on (or the id is unknown, then null), and the page shows what runs instead.
 */
export const film = query({
  args: { id: v.string(), now: v.number() },
  handler: async (ctx, { id, now }) => {
    const filmId = ctx.db.normalizeId('films', id);
    const f = filmId && (await ctx.db.get(filmId));
    if (!f) return null;
    const rows = await ctx.db
      .query('showings')
      .withIndex('by_film', (q) => q.eq('filmId', f._id))
      .take(500);
    const ahead = rows.filter((x) => x.startsAt > now - 5 * MIN).sort((a, b) => a.startsAt - b.startsAt);
    const places = new Map<Id<'places'>, Doc<'places'> | null>();
    for (const x of ahead) if (!places.has(x.placeId)) places.set(x.placeId, await ctx.db.get(x.placeId));
    const live = ahead.filter((x) => places.get(x.placeId)?.status === 'published');
    const cinemas = await Promise.all(
      [...places.values()].flatMap((p) => (p?.status === 'published' ? [p] : [])).map(async (p) => {
        const source = (await ctx.db.query('sources').withIndex('by_place', (q) => q.eq('placeId', p._id)).take(20)).find((s) => s.discountDay && !s.binnedAt);
        return { _id: p._id, name: p.name, lat: p.lat, lng: p.lng, discountDay: source?.discountDay ?? null, kinotag: false };
      }),
    );
    return {
      _id: f._id,
      title: f.title,
      genres: f.genres,
      moods: f.moods,
      minutes: f.minutes ?? null,
      fsk: f.fsk ?? null,
      cast: f.cast ?? null,
      people: f.people ?? [],
      director: f.director ?? null,
      year: f.year ?? null,
      country: f.country ?? null,
      about: f.about || null,
      aboutBy: f.aboutBy ?? null,
      isNew: f.week === 1,
      url: f.url ?? null,
      poster: f.posterId ? await ctx.storage.getUrl(f.posterId) : null,
      onNow: live.length > 0,
      cinemas,
      showings: live.map((x) => ({ _id: x._id, startsAt: x.startsAt, endsAt: endOfShowing(x.startsAt, f.minutes) ?? null, ov: x.ov, placeId: x.placeId, ticketUrl: x.ticketUrl ?? null, eventId: x.eventId ?? null })),
    };
  },
});
