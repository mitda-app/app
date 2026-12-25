// "Überrasch mich" evening builder (docs/tech/SURPRISE_ME.md). Pure: candidates come scored-ready from convex/surprise.ts.
// Rule-based greedy search with seeded jitter: the same seed gives the same evening, "Neu mischen" sends a new seed.
// Smart times: wall-clock windows per type (dinner 17:30–22:30, bars from 17:00, clubs from 22:30, cafés end by 20:00), flexible stays that
// fill the gaps, places start on the quarter hour, deals pull a start to their first quarter. Each leg is walk or transit;
// the best route wins (stops minus leg minutes minus sameness), one evening.
import { metersBetween, walkMinutes as walkMin } from '../../src/utils/near.ts';
import { dealAgeMin, dealFits } from './age.ts';
import { EATS, PUBS } from './categories.ts';
import { EVENT_MS, MIN } from './time.ts';
import type { Mode } from './transit.ts';
import type { Setting } from './weather.ts';

export type { Mode };

export type StopType = 'event' | 'bar' | 'club' | 'food';
export type Vibe = 'chill' | 'party' | 'kultur' | 'aktiv';
export type Relax = 'distance' | 'budget' | 'vibe';
export type Why = 'deal' | 'followed' | 'hype' | 'near';

export type Candidate = {
  id: string;
  kind: 'event' | 'place';
  /** The place it happens at (a place's own id, an event's place): one venue is never two stops. */
  venue?: string;
  type: StopType;
  lat: number | null;
  lng: number | null;
  start: number | null; // events only: fixed times
  end: number | null;
  setting: Setting;
  categories: string[];
  price: number; // 1–3, compared with the budget
  /** A deal for this group is valid at that time. */
  dealAt: (ms: number) => boolean;
  /** Places with known opening hours: open from … to without a break. Unset = hours unknown. */
  open?: (from: number, to: number) => boolean;
  followed?: boolean; // the user follows this place
  /** "Weniger davon": one of its categories was turned down. A stop only when the evening can't be built without it. */
  less?: boolean;
  hype?: number; // 0–1
};

export type Options = {
  now: number;
  windowEnd: number;
  budget: number; // 1–3
  vibe?: Vibe;
  tour?: boolean; // Kneipentour preset: bars only, 3–4 stops
  startId?: string; // tour from this bar ("Mach eine Tour draus")
  seed: number;
  /** Weather multiplier for a stop's time (WEATHER.md); 1 without data. */
  weather: (from: number, to: number, setting: Setting) => number;
  startAt?: number; // "Wann geht's los?" (ms); the evening starts at max(now, startAt)
  midnight: number; // local midnight of the evening's day; type windows are wall-clock minutes since it
  walk?: (a: string, b: string) => number | undefined; // routed walking minutes between two place ids
  keep?: string[]; // candidate ids the guest kept through "Neu mischen": every evening holds them when it can
};

/** Estimate from the previous stop to this one. */
export type Leg = { mode: Mode; minutes: number };
/** `end`: when the group leaves, cut at the end of the evening (the getting-home check reads it). First stop has no `leg`. */
export type Stop = { id: string; kind: 'event' | 'place'; at: number; end?: number; leg?: Leg; why?: Why };
/** `relaxed`: the constraints given up to find it, in that order. `single` = nothing combined, these are just the best single picks. */
export type Evening = { stops: Stop[]; relaxed: Relax[]; single?: true };

const SLOT = 15 * MIN;
const MAX_WALK = 15; // minutes; longer goes by transit
const MAX_TRANSIT = 30; // minutes per transit leg
const MAX_TRANSIT_RELAXED = 45; // once 'distance' is relaxed
const MAX_WAIT = 45 * MIN; // longest idle gap after an event
const ARRIVE_EARLY = 15 * MIN; // at an event before it starts
const SHIFT = 60 * MIN; // the first stop may start this much later for a deal
const MAX_EVENT_STAY = 150 * MIN;
const CLUB_STAY = 120 * MIN; // when a club closes before the end of the evening
const ANCHORS = 15; // top candidates tried as the anchor of each template
const PICKS = 3; // single picks when nothing combines
const JITTER = 0.3; // only breaks near-ties
const LEG_COST = 0.04; // per leg minute
const TRANSIT_COST = 0.1; // flat extra per transit leg (changing, waiting)
const SAMENESS = 0.5; // per pair of stops with the same categories (not in a Kneipentour)
const KEPT = 100; // a kept stop outweighs anything else

// Wall-clock windows in minutes since midnight.
const BAR_FROM = 17 * 60; // bars and beer gardens fill from the evening on
const CLUB_FROM = 22 * 60 + 30; // nobody's in a club before
const CAFE_UNTIL = 20 * 60; // cafés close early
const BEERGARDEN_UNTIL = 22 * 60; // quiet hours outside
const FOOD_FROM = 17 * 60 + 30; // dinner
const FOOD_UNTIL = 22 * 60 + 30; // kitchens close

// Minutes per place stop; a club stays to the end of the evening.
const STAY: Record<'bar' | 'club' | 'food', { min: number; def: number; max: number }> = {
  food: { min: 60 * MIN, def: 75 * MIN, max: 120 * MIN },
  bar: { min: 60 * MIN, def: 90 * MIN, max: 150 * MIN },
  club: { min: 60 * MIN, def: Infinity, max: Infinity },
};

const VIBES: Record<Vibe, string[]> = {
  chill: ['cafe', 'restaurant', 'snack', 'food', 'bar', 'pub', 'shisha', 'beergarden', 'quiz', 'games', 'talk', 'museum', 'film', 'market'],
  party: ['party', 'festival', 'club', 'bar', 'pub', 'music'],
  kultur: ['theater', 'show', 'talk', 'museum', 'culture', 'comedy', 'film', 'music', 'cafe', 'restaurant', 'bar'],
  aktiv: ['sport', 'play', 'park', 'workshop', 'games', 'beergarden', 'bar', 'pub'],
};

// Dinner only ever opens an evening.
const TEMPLATES: StopType[][] = [
  ['food', 'event', 'bar'],
  ['food', 'event'],
  ['food', 'bar'],
  ['bar', 'event', 'bar'],
  ['bar', 'event'],
  ['event', 'bar'],
  ['event', 'club'],
  ['bar', 'club'],
];
const TOUR: StopType[][] = [
  ['bar', 'bar', 'bar', 'bar'],
  ['bar', 'bar', 'bar'],
];

/** Seeded PRNG (mulberry32). */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const quarter = (ms: number) => Math.ceil(ms / SLOT) * SLOT;

const meters = (a: Candidate, b: Candidate) =>
  a.lat == null || a.lng == null || b.lat == null || b.lng == null ? null : metersBetween({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng });

/** Walking minutes between two candidates (src/utils/near.ts, the app's estimate); unknown coordinates count as a short walk. */
export function walkMinutes(a: Candidate, b: Candidate) {
  const m = meters(a, b);
  return m == null ? 10 : walkMin(m);
}

/** Walk up to 15 min (routed when known), else transit: ~10 min to the stop and waiting, then ~350 m/min. Never car. */
export function legBetween(a: Candidate, b: Candidate, walk?: Options['walk']): Leg {
  const routed = walk?.(a.id, b.id);
  const minutes = routed != null ? Math.ceil(routed) : walkMinutes(a, b);
  const m = meters(a, b);
  if (minutes <= MAX_WALK || m == null) return { mode: 'walk', minutes };
  return { mode: 'transit', minutes: Math.ceil((10 + m / 350) / 5) * 5 };
}

type Placed = { c: Candidate; at: number; end: number; leg?: Leg };

/**
 * Opening hours: a place is only picked when it is open for its whole stop (up to the end of the evening).
 * Places with unknown hours are left out as long as the ones with known hours are enough for a combined evening;
 * otherwise they count as open, as before hours existed. The start of a tour is the guest's own pick and always stays.
 * null = nothing at all tonight.
 */
export function buildEvening(candidates: Candidate[], o: Options): Evening | null {
  if (o.keep?.length) {
    // Kept stops that no longer combine (gone, closed, cut for the way home) are let go rather than leaving the table empty.
    const kept = pick(candidates, o);
    return kept && !kept.single ? kept : pick(candidates, { ...o, keep: undefined });
  }
  return pick(candidates, o);
}

function pick(candidates: Candidate[], o: Options): Evening | null {
  // "Weniger davon" (RANKING.md): first without the turned-down categories. What the guest picked themselves stays.
  const wanted = candidates.filter((c) => !c.less || c.id === o.startId || o.keep?.includes(c.id));
  if (wanted.length < candidates.length) {
    const liked = byHours(wanted, o);
    if (liked && !liked.single) return liked;
  }
  return byHours(candidates, o);
}

function byHours(candidates: Candidate[], o: Options): Evening | null {
  const known = candidates.filter((c) => c.kind === 'event' || c.open || c.id === o.startId);
  if (known.length < candidates.length) {
    const strict = build(known, o);
    if (strict && !strict.single) return strict;
  }
  return build(candidates, o);
}

function build(candidates: Candidate[], o: Options): Evening | null {
  const rand = random(o.seed);
  const jitter = new Map(candidates.map((c) => [c.id, rand() * JITTER]));
  const keep = new Set(o.keep);
  // Taken: candidate ids and their venues (an event at a club and the club itself are one place).
  const take = (used: Set<string>, c: Candidate) => {
    used.add(c.id);
    if (c.venue) used.add(c.venue);
  };
  const free = (used: Set<string>, c: Candidate) => !used.has(c.id) && !(c.venue && used.has(c.venue));
  const begin = Math.max(o.now, o.startAt ?? 0);
  const first = quarter(begin);
  const stages: Relax[][] = [[], ['distance'], ['distance', 'budget'], ['distance', 'budget', 'vibe']];

  const vibeMatch = (c: Candidate) => !o.vibe || c.categories.some((cat) => VIBES[o.vibe!].includes(cat));
  // [from, until] in ms; a place with several kinds counts as the latest-open one.
  const windowOf = (c: Candidate): [number, number] => {
    const has = (cat: string) => c.categories.includes(cat);
    const [from, until] =
      c.type === 'club' ? [CLUB_FROM, Infinity] : c.type === 'food' ? [FOOD_FROM, FOOD_UNTIL] : has('bar') || has('pub') || has('shisha') ? [BAR_FROM, Infinity]
      : has('beergarden') ? [BAR_FROM, BEERGARDEN_UNTIL] : has('cafe') ? [0, CAFE_UNTIL] : [BAR_FROM, Infinity];
    return [o.midnight + from * MIN, Math.min(o.midnight + until * MIN, o.windowEnd)];
  };
  // A deal counts when it is valid on arrival (the card shows it) and for at least half the stay (sampled per quarter).
  const deal = (p: Placed) => {
    let n = 0;
    let ok = 0;
    for (let t = p.at; t < p.end; t += SLOT, n++) if (p.c.dealAt(t)) ok++;
    return p.c.dealAt(p.at) && ok * 2 >= n;
  };
  // value() runs on every comparison: cache it per stop and time, not per object (each try wraps a stop anew with its leg).
  const values = new Map<string, number>();
  const value = (p: Placed) => {
    const k = `${p.c.id}|${p.at}|${p.end}`;
    let v = values.get(k);
    if (v === undefined) values.set(k, (v = rawValue(p)));
    return v;
  };
  const rawValue = (p: Placed) =>
    (1 + (p.c.kind === 'event' ? 0.5 : 0) + (o.vibe && vibeMatch(p.c) ? 1 : 0) + (deal(p) ? 2 : 0) +
      (p.c.followed ? 0.75 : 0) + (p.c.hype ?? 0) * 0.75 + jitter.get(p.c.id)!) *
    o.weather(p.at, p.end, p.c.setting) + (keep.has(p.c.id) ? KEPT : 0);
  const worth = (ps: Placed[]) =>
    ps.reduce((s, p) => s + value(p) - (p.leg ? p.leg.minutes * LEG_COST + (p.leg.mode === 'transit' ? TRANSIT_COST : 0) : 0), 0);
  const keys = new Map<string, string>(); // by id: a forced start is a copy of its candidate
  const key = (c: Candidate) => keys.get(c.id) ?? keys.set(c.id, [...c.categories].sort().join()).get(c.id)!;
  const sameness = (ps: Placed[]) =>
    o.tour ? 0 : ps.reduce((n, p, i) => n + ps.slice(i + 1).filter((q) => key(q.c) === key(p.c)).length, 0) * SAMENESS;
  const top = <T,>(list: T[], f: (x: T) => number) => {
    let best: T | null = null;
    let max = -Infinity;
    for (const x of list) {
      const v = f(x);
      if (best === null || v > max) [best, max] = [x, v];
    }
    return best;
  };

  const eventAt = (c: Candidate): Placed => ({ c, at: c.start!, end: Math.min(c.end ?? c.start! + EVENT_MS, c.start! + MAX_EVENT_STAY, o.windowEnd) });
  // A place from `at` until `end` (default: its usual stay, cut at its window): inside the window, long enough, open throughout.
  const stay = (c: Candidate, at: number, end?: number): Placed | null => {
    const [from, until] = windowOf(c);
    const s = STAY[c.type as 'bar' | 'club' | 'food'];
    const to = end ?? Math.min(at + s.def, until);
    if (at < from || to > until || to - at < s.min || to - at > s.max) return null;
    if (c.open && !c.open(at, to)) return c.type === 'club' && end == null && to > at + CLUB_STAY ? stay(c, at, at + CLUB_STAY) : null;
    return { c, at, end: to };
  };
  // Start quarters between `lo` and `hi`: a deal's first quarter if one begins in between (preferred), else the earliest.
  const starts = (c: Candidate, lo: number, hi: number) => {
    const t0 = quarter(Math.max(lo, windowOf(c)[0]));
    for (let t = t0 + SLOT; t <= hi; t += SLOT) if (c.dealAt(t) && !c.dealAt(t - SLOT)) return [t, t0];
    return [t0];
  };
  const place = (c: Candidate, lo: number, hi: number, end?: number) => starts(c, lo, hi).map((t) => stay(c, t, end)).find(Boolean) ?? null;
  // The stop before stays on until `end`; the first stop starts later instead of staying too long.
  const stretch = (p: Placed, end: number, isFirst: boolean) => {
    if (end <= p.end) return p;
    const max = STAY[p.c.type as 'bar' | 'club' | 'food'].max;
    const s = stay(p.c, isFirst && end - p.at > max ? quarter(end - max) : p.at, end);
    return s && { ...s, leg: p.leg };
  };

  for (const relaxed of stages) {
    const pool = candidates.filter(
      (c) =>
        // A kept stop was liked as it is: budget and vibe don't drop it.
        (keep.has(c.id) || relaxed.includes('budget') || c.price <= o.budget) &&
        (keep.has(c.id) || relaxed.includes('vibe') || vibeMatch(c)) &&
        (!o.tour || isPub(c.categories)) &&
        (c.kind === 'place' || (c.start! >= begin && c.start! + 60 * MIN <= o.windowEnd)),
    );
    const legFor = (a: Candidate, b: Candidate) => {
      const leg = legBetween(a, b, o.walk);
      return leg.mode === 'walk' || leg.minutes <= (relaxed.includes('distance') ? MAX_TRANSIT_RELAXED : MAX_TRANSIT) ? leg : null;
    };
    const places = (type: StopType, used: Set<string>) => pool.filter((c) => c.type === type && c.kind === 'place' && free(used, c));

    // The place before an event: leaves so the group is there 15 min early, stays up to its max (starts later if the gap is longer).
    const before = (next: Placed, type: StopType, used: Set<string>) =>
      top(
        places(type, used).flatMap((c) => {
          const leg = legFor(c, next.c);
          if (!leg) return [];
          const end = next.at - ARRIVE_EARLY - leg.minutes * MIN;
          const p = place(c, Math.max(first, end - STAY[type as 'bar' | 'club' | 'food'].max), end, end);
          return p ? [[p, { ...next, leg }]] : [];
        }),
        worth,
      );
    // The next place: starts on the quarter after the leg (or at its window / deal); the stop before fills the gap.
    const after = (prev: Placed, type: StopType, used: Set<string>, isFirst: boolean) =>
      top(
        places(type, used).flatMap((c) => {
          const leg = legFor(prev.c, c);
          if (!leg) return [];
          const arrival = prev.end + leg.minutes * MIN;
          const slack = prev.c.kind === 'event' ? MAX_WAIT : Math.min(prev.at + STAY[prev.c.type as 'bar' | 'club' | 'food'].max, windowOf(prev.c)[1]) - prev.end;
          for (const t of starts(c, arrival, arrival + slack)) {
            const next = stay(c, t);
            const stayed = next && (prev.c.kind === 'event' ? (t - arrival <= MAX_WAIT ? prev : null) : stretch(prev, t - leg.minutes * MIN, isFirst));
            if (next && stayed) return [[stayed, { ...next, leg }]];
          }
          return [];
        }),
        worth,
      );

    let found: { stops: Placed[]; score: number } | null = null;
    for (const template of o.tour ? TOUR : TEMPLATES) {
      const k = Math.max(0, template.indexOf('event'));
      const forced = o.startId && k === 0 ? candidates.find((c) => c.id === o.startId) : undefined;
      const anchors = (forced ? [{ ...forced, open: undefined }] : pool.filter((c) => c.type === template[k]))
        .map((c) => (c.kind === 'event' ? eventAt(c) : place(c, first, first + SHIFT)))
        .filter((p): p is Placed => !!p)
        .sort((a, b) => value(b) - value(a))
        .slice(0, ANCHORS);
      for (const anchor of anchors) {
        const stops: (Placed | null)[] = template.map(() => null);
        stops[k] = anchor;
        const used = new Set<string>();
        take(used, anchor.c);
        for (let i = k - 1; i >= 0 && stops[i + 1]; i--) {
          const r = before(stops[i + 1]!, template[i], used);
          if (!r) break;
          [stops[i], stops[i + 1]] = r;
          take(used, r[0].c);
        }
        for (let i = k + 1; i < template.length && stops[i - 1]; i++) {
          const r = after(stops[i - 1]!, template[i], used, i === 1);
          if (!r) break;
          [stops[i - 1], stops[i]] = r;
          take(used, r[1].c);
        }
        if (stops.every(Boolean) && [...keep].every((id) => stops.some((s) => s!.c.id === id))) {
          const full = stops as Placed[];
          const score = worth(full) - sameness(full);
          if (!found || score > found.score) found = { stops: full, score };
        }
      }
    }
    if (found) return { stops: found.stops.map(out), relaxed };
  }

  // Nothing combines: the best single picks ("Heute ist wenig los").
  const singles = candidates
    .filter((c) => c.kind === 'place' || (c.start! >= begin && c.start! < o.windowEnd))
    .map((c) => (c.kind === 'event' ? eventAt(c) : place(c, first, first + SHIFT)))
    .filter((p): p is Placed => !!p)
    .sort((a, b) => value(b) - value(a))
    .slice(0, PICKS)
    .sort((a, b) => a.at - b.at); // best three, shown in time order
  return singles.length ? { stops: singles.map(out), relaxed: ['distance', 'budget', 'vibe'], single: true } : null;

  function out(p: Placed): Stop {
    const why: Why | undefined = deal(p) ? 'deal' : p.c.followed ? 'followed' : (p.c.hype ?? 0) >= 0.6 ? 'hype'
      : p.leg?.mode === 'walk' && p.leg.minutes <= 5 ? 'near' : undefined;
    return { id: p.c.id, kind: p.c.kind, at: p.at, end: Math.min(p.end, o.windowEnd), leg: p.leg, why };
  }
}

/** A bar or the like: a stop of a Kneipentour, a place to pre-drink. A café is neither. */
export const isPub = (categories: readonly string[]) => categories.some((c) => PUBS.includes(c));

/**
 * AGE.md for a stop without an age lock of its own (`places.ageMin`, which wins): its kind stands in. A club is a stop from 18, a bar or
 * beer garden from 16 (the ages someone may be there without a guardian); a café or a restaurant for everyone.
 */
export const placeAgeMin = (categories: readonly string[]) => (categories.includes('club') || categories.includes('shisha') ? 18 : isPub(categories) ? 16 : undefined);

/**
 * Does this deal count for a group of `groupSize` whose planner is `age` (AGE.md rule 3)? Old enough or unknown: any
 * tier the group reaches. Too young: only the alcohol-free variant, which holds the tiers that have one (lib/deals.ts
 * `publicDeal`); without one the deal is not theirs.
 */
export function dealCounts(
  deal: { ageMin?: number; requiresAge18?: boolean; titleAlcoholFree?: string; brand?: object; tiers: readonly { minGroupSize: number; perkAlcoholFree?: string }[] },
  groupSize: number,
  age: number | undefined,
) {
  const tiers = dealFits({ ageMin: dealAgeMin(deal), brand: deal.brand }, age) ? deal.tiers : deal.titleAlcoholFree ? deal.tiers.filter((t) => t.perkAlcoholFree) : [];
  return tiers.some((t) => t.minGroupSize <= groupSize);
}

/** Stop type of a place by category; null = not an evening stop. */
export function placeStopType(categories: string[]): StopType | null {
  if (categories.includes('club')) return 'club';
  if (isPub(categories) || categories.includes('cafe')) return 'bar';
  return categories.some((c) => EATS.includes(c)) ? 'food' : null;
}

/** Budget level of an event: free/≤ 10 € = 1, ≤ 25 € = 2, more = 3 (euro cents in, unknown price = 2). */
export const eventPriceLevel = (isFree: boolean, priceMin: number | null) =>
  isFree ? 1 : priceMin == null ? 2 : priceMin <= 1000 ? 1 : priceMin <= 2500 ? 2 : 3;
