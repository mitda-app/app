// What stands on a hub page (/in/<where>, docs/tech/SEO.md "Hub pages"), worked out from the feed's own answers. Pure:
// tested in core.test.ts. The page is made of facts only; the words are the component's (index.web.tsx).
import type { FunctionReturnType } from 'convex/server';

import type { api } from '../../../../convex/_generated/api';
import { dealFits } from '../../../../convex/lib/age.ts';
import { hoursState, unconfirmed, type Hours } from '../../../../convex/lib/hours.ts';
import { feedWindow, nightOf, wallClock } from '../../../../convex/lib/time.ts';

/** The pages under a region, in the order of the links. A town has only its own page. */
export const TOPICS = ['today', 'weekend', 'free', 'concerts', 'parties', 'markets', 'cinema', 'open-late'] as const;
export type Topic = (typeof TOPICS)[number];
export type Page = Topic | 'all';
export const isTopic = (s: string): s is Topic => (TOPICS as readonly string[]).includes(s);
export const hubPath = (where: string, page: Page = 'all') => `/in/${where}${page === 'all' ? '' : `/${page}`}`;

/** What a page about one kind lists, and the Places that stand in when little is on. */
const KINDS: Partial<Record<Page, { events: readonly string[]; places: readonly string[] }>> = {
  concerts: { events: ['music'], places: ['venue'] },
  parties: { events: ['party'], places: ['club', 'bar'] },
  markets: { events: ['market'], places: [] },
  cinema: { events: ['film'], places: ['film'] },
};

type Row = FunctionReturnType<typeof api.feed.list>[number];
type PlaceRow = FunctionReturnType<typeof api.feed.placePage>['rows'][number];
type Programme = NonNullable<FunctionReturnType<typeof api.cinema.programme>>;
type Region = FunctionReturnType<typeof api.cities.list>[number];
type City = Pick<Region, 'slug' | 'name' | 'timezone' | 'towns'>;

/** The backend's answers for a region, the same for all its pages. `films`: today's programme, then tomorrow's. */
export type Raw = { city: City; week: Row[]; soon: Row[]; places: PlaceRow[]; films: (Programme | null)[]; rain: { today: boolean; saturday: boolean } };

export type Item = Pick<Row, '_id' | 'title' | 'startsAt' | 'runsUntil' | 'longUntil' | 'isFree' | 'priceMin' | 'tickets' | 'ageMin' | 'categories' | 'crop' | 'tier' | 'deal'> & { image: string | null; place: string | null; town: string | null };
/** A Place with what the clock needs: `until` / `opens` as instants, null = unknown (or never closes). */
export type Spot = Pick<PlaceRow, '_id' | 'name' | 'categories' | 'crop' | 'priceLevel' | 'town'> & { image: string | null; until: number | null; opens: number | null };
export type Hub = {
  page: Page;
  /** The server's clock: the first render uses it, so the browser's matches. */
  at: number;
  where: { slug: string; name: string };
  region: { slug: string; name: string };
  isTown: boolean;
  /** On in the page's own time and kind; `more` were left out of the list. */
  events: Item[];
  count: number;
  free: number;
  more: number;
  /** What comes after it, only when little is on. */
  next: Item[];
  /** What else is on: around a quiet town, or of other kinds where this one has nothing. */
  near: Item[];
  /** Runs of weeks (an exhibition). */
  long: Item[];
  /** `offset`: 0 = today's programme, 1 = tomorrow's, once today's is over. */
  cinema: { offset: number; films: Programme['films']; cinemas: Programme['cinemas'] } | null;
  spots: Spot[];
  /** Places open at `at`, all of them, not only the listed ones. */
  open: number;
  rain: boolean;
  /** Pages of the region that have something to show, for the links. */
  topics: Topic[];
  towns: { slug: string; name: string }[];
  /** Whether search engines may list it: a page with nothing of its own stays out until it has something. */
  index: boolean;
};

/** Fewer than this is a quiet page: it also shows what comes next, what is near and which Places are open. */
export const FEW = 4;
const LIST = 40;
const PER_NIGHT = 6;

/** "Frankenberg/Sa." is what the register says, not what anybody types. */
export const townLabel = (name: string) => name.split('/')[0];

const photo = (x: { noImage: boolean; image: string | null; credit?: { license?: string } | null }) => (x.noImage || x.credit?.license ? null : x.image);

function itemOf(r: Row, startsAt = r.startsAt): Item {
  return {
    ...{ _id: r._id, title: r.title, startsAt, runsUntil: r.runsUntil, longUntil: r.longUntil, isFree: r.isFree, priceMin: r.priceMin, tickets: r.tickets, ageMin: r.ageMin },
    ...{ categories: r.categories, crop: r.crop, tier: r.tier, image: photo(r), place: r.place?.name ?? null, town: r.place?.town ?? null },
    // The HTML goes to every age: a brand's round with alcohol stays out (docs/tech/AGE.md rule 13).
    deal: r.deal && dealFits(r.deal, undefined) ? r.deal : null,
  };
}

function spotOf(p: PlaceRow, at: number, tz: string): Spot {
  const base = { _id: p._id, name: p.name, categories: p.categories, crop: p.crop, priceLevel: p.priceLevel, town: p.town, image: photo(p), until: null, opens: null };
  const w = wallClock(at, tz);
  const hours = p.hours as Hours | null;
  if (!hours || unconfirmed(hours, w)) return base;
  const state = hoursState(hours, w);
  const minute = w.h * 60 + w.min;
  const zero = Math.floor(at / 60_000) * 60_000;
  if (state.open) return state.until === null ? base : { ...base, until: zero + ((state.until - minute + 1440) % 1440 || 1440) * 60_000 };
  return state.next ? { ...base, opens: zero + (state.next.day * 1440 + state.next.at - minute) * 60_000 } : base;
}

const byStart = (a: Item, b: Item) => a.startsAt - b.startsAt;

/** The page's own events, what comes after them, and the runs of weeks. */
function programme(raw: Raw, page: Page, town: string | null, at: number) {
  const tz = raw.city.timezone;
  const kind = KINDS[page]?.events;
  const fits = (r: Row) => (town === null || r.place?.town === town) && (!kind || r.categories.some((c) => kind.includes(c))) && (page !== 'free' || r.isFree);
  const [from, to] = page === 'today' ? feedWindow('tonight', at, tz) : page === 'weekend' ? feedWindow('weekend', at, tz) : feedWindow('week', at, tz);
  const week = raw.week.filter(fits);
  const own: Item[] = [];
  const later: Item[] = [];
  for (const r of week) {
    if (r.longUntil !== null) continue;
    // One event on several dates is one row (`also`): on this page it stands at its date that falls into the page's time.
    const dates = [r.startsAt, ...('also' in r ? (r.also as number[]) : [])];
    const running = r.startsAt < from && (r.runsUntil ?? r.endsAt ?? 0) > from;
    const on = running ? r.startsAt : dates.find((d) => d >= from && d < to);
    if (on !== undefined) own.push(itemOf(r, on));
    else if (r.startsAt >= to) later.push(itemOf(r));
  }
  const listed = new Set(week.map((r) => r._id));
  for (const r of raw.soon) if (fits(r) && r.longUntil === null && r.startsAt >= to && !listed.has(r._id)) later.push(itemOf(r));
  return { own: own.sort(byStart), later: later.sort(byStart), long: week.filter((r) => r.longUntil !== null).map((r) => itemOf(r)) };
}

const isParkOnly = (p: { categories: readonly string[] }) => p.categories.every((c) => c === 'park');
/** The Places whose hours say something, for "still open"; a park never closes and is no answer. */
const clocked = (raw: Raw, at: number, town: string | null) =>
  raw.places.filter((p) => (town === null || p.town === town) && !isParkOnly(p)).map((p) => spotOf(p, at, raw.city.timezone)).filter((s) => s.until !== null || s.opens !== null);

/** Three Places say something about a town; fewer is a page about nothing. */
const ENOUGH = 3;

/** Has this page something of its own? */
function worth(raw: Raw, page: Page, town: string | null, at: number): boolean {
  if (page === 'open-late') return clocked(raw, at, town).length >= ENOUGH;
  const films = raw.films.some((p) => p?.films.length);
  const { own, later, long } = programme(raw, page, town, at);
  const events = own.length + later.length + long.length > 0;
  if (page === 'cinema' || page === 'today' || page === 'weekend') return events || films;
  if (page === 'all') return events || (town === null && films) || raw.places.filter((p) => town === null || p.town === town).length >= ENOUGH;
  return events;
}

export function hubOf(raw: Raw, slug: string, page: Page, at: number): Hub | null {
  const { city } = raw;
  const town = slug === city.slug ? null : city.towns.find((t) => t.slug === slug);
  if (town === undefined || (town && page !== 'all')) return null;
  const name = town?.name ?? null;
  const tz = city.timezone;
  const { own, later, long } = programme(raw, page, name, at);

  // The region's own page shows every evening, a few each: its other pages have them all.
  const nights = new Map<string, number>();
  const shown = own.filter((e) => {
    const night = nightOf(e.startsAt, tz);
    nights.set(night, (nights.get(night) ?? 0) + 1);
    return page !== 'all' || nights.get(night)! <= PER_NIGHT;
  });
  const events = shown.slice(0, LIST);
  const quiet = own.length < FEW;

  // A page about one kind with nothing in it leads on to everything else.
  const empty = page !== 'all' && page !== 'today' && page !== 'weekend' && page !== 'open-late' && own.length + later.length === 0;
  const near = (town && quiet) || empty ? programme(raw, 'all', null, at).own.filter((e) => empty || e.town !== name).slice(0, FEW) : [];

  const offset = raw.films.findIndex((p) => p?.films.length);
  const cinemaHere = page === 'cinema' || page === 'all' || page === 'today' || page === 'weekend' || (empty && !near.length);
  const cinema = offset >= 0 && cinemaHere ? { offset, films: raw.films[offset]!.films.slice(0, page === 'cinema' ? LIST : 6), cinemas: raw.films[offset]!.cinemas } : null;

  let spots: Spot[] = [];
  if (page === 'open-late') {
    const all = clocked(raw, at, name);
    const open = all.filter((s) => s.until !== null).sort((a, b) => b.until! - a.until!);
    const opening = all.filter((s) => s.opens !== null).sort((a, b) => a.opens! - b.opens!);
    spots = [...open.slice(0, LIST), ...opening.slice(0, Math.max(FEW, 8 - open.length))];
  } else if (quiet) {
    // In the feed's order: what is open comes first (convex/feed.ts `placesFor`).
    const kind = KINDS[page]?.places;
    const suits = (p: PlaceRow) => (kind ? p.categories.some((c) => kind.includes(c)) : page === 'free' ? p.isFree || p.categories.includes('park') : true);
    const here = raw.places.filter((p) => name === null || p.town === name);
    const rest = empty && !near.length && !cinema ? here.filter((p) => !suits(p)) : [];
    spots = [...here.filter(suits), ...rest].slice(0, 6).map((p) => spotOf(p, at, tz));
  }

  const talked = new Set([...raw.week, ...raw.soon].map((r) => r.place?.town));
  return {
    page,
    at,
    where: { slug, name: townLabel(name ?? city.name) },
    region: { slug: city.slug, name: city.name },
    isTown: !!town,
    events,
    count: own.length,
    free: own.filter((e) => e.isFree).length,
    more: own.length - events.length,
    next: quiet ? later.slice(0, FEW) : [],
    near,
    long: long.slice(0, FEW),
    cinema,
    spots,
    open: clocked(raw, at, name).filter((s) => s.until !== null).length,
    rain: page === 'today' ? raw.rain.today : page === 'weekend' ? raw.rain.saturday : false,
    topics: TOPICS.filter((x) => worth(raw, x, null, at)),
    towns: city.towns.filter((x) => x.slug !== slug && (x.listed || talked.has(x.name))).map((x) => ({ slug: x.slug, name: townLabel(x.name) })),
    index: worth(raw, page, name, at),
  };
}

/** Every page of the region that search engines may list, for the sitemap. */
export const hubPaths = (raw: Raw, at: number) => [
  ...(worth(raw, 'all', null, at) ? [hubPath(raw.city.slug)] : []),
  ...TOPICS.filter((x) => worth(raw, x, null, at)).map((x) => hubPath(raw.city.slug, x)),
  ...raw.city.towns.filter((x) => worth(raw, 'all', x.name, at)).map((x) => hubPath(x.slug)),
];

const rank = { highlight: 0, normal: 1, listed: 2 } as const;
const best = (a: Item, b: Item) => (rank[a.tier] ?? 1) - (rank[b.tier] ?? 1) || byStart(a, b);
/** The hero's posters, in time order: the best of the next three evenings, or three of tonight. A quiet page fills up with what comes next. */
export function postersOf(hub: Pick<Hub, 'page' | 'events' | 'next' | 'near' | 'isTown'>, tz: string): Item[] {
  const own = [...hub.events, ...hub.next];
  const pool = own.length || hub.isTown ? own : hub.near;
  if (hub.page === 'today') return [...[...hub.events].sort(best), ...hub.next].slice(0, 3).sort(byStart);
  const first = new Map<string, Item>();
  for (const e of [...pool].sort(best)) {
    const night = nightOf(e.startsAt, tz);
    if (!first.has(night)) first.set(night, e);
  }
  const nights = [...first.values()].sort(byStart).slice(0, 3);
  const rest = pool.filter((e) => !nights.includes(e)).sort(best);
  return [...nights, ...rest].slice(0, 3).sort(byStart);
}

/** Which picture stands in the hero: posters of events, film posters, the lit windows, a quiet town's line, or none. */
export type Picture = 'posters' | 'films' | 'windows' | 'line' | null;
export function pictureOf(hub: Hub): Picture {
  if (hub.page === 'open-late') return 'windows';
  if (hub.page === 'cinema' && hub.cinema) return 'films';
  if (hub.isTown && hub.count === 0 && hub.near.length) return 'line';
  if (hub.events.length + hub.next.length + (hub.isTown ? 0 : hub.near.length)) return 'posters';
  if (hub.cinema) return 'films';
  return hub.spots.some((s) => s.until !== null) ? 'windows' : null;
}

/** Open right now: closing within the hour is `soon`. The clock moves on after the page was made. */
export const HURRY = 3600_000;
export const openNow = (spots: readonly Spot[], now: number) => spots.filter((s) => s.until !== null && s.until > now);
