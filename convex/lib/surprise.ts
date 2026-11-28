// "Überrasch mich" evening builder (docs/tech/SURPRISE_ME.md). Pure: candidates come scored-ready from convex/surprise.ts.
// Rule-based greedy search with seeded jitter: the same seed gives the same evening, "Neu mischen" sends a new seed.
import type { Setting } from './weather.ts';

export type StopType = 'event' | 'bar' | 'club';
export type Vibe = 'chill' | 'party' | 'kultur' | 'aktiv';
export type Relax = 'distance' | 'budget' | 'vibe';

export type Candidate = {
  id: string;
  kind: 'event' | 'place';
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
};

/** `end`: when the group leaves, cut at the end of the evening (the getting-home check reads it). */
export type Stop = { id: string; kind: 'event' | 'place'; at: number; end?: number };
/** `relaxed`: the constraints given up to find it, in that order. `single` = nothing combined, these are just the best single picks. */
export type Evening = { stops: Stop[]; relaxed: Relax[]; single?: true };

const MIN = 60_000;
const SLOT = 15 * MIN;
const MAX_WALK = 15; // minutes, straight line at 80 m/min (routed walking later)
const MAX_WAIT = 45 * MIN; // longest gap before an event starts
const MAX_EVENT_STAY = 150 * MIN;
const ANCHORS = 15; // top candidates tried as the anchor of each template
const RESULTS = 3;

const STAY: Record<Exclude<StopType, 'event'>, number> = { bar: 90 * MIN, club: 120 * MIN };

const VIBES: Record<Vibe, string[]> = {
  chill: ['cafe', 'bar', 'beergarden', 'quiz', 'games', 'culture', 'market'],
  party: ['party', 'club', 'bar', 'music'],
  kultur: ['culture', 'music', 'cafe', 'bar'],
  aktiv: ['sport', 'activity', 'games', 'beergarden', 'bar'],
};

// shortcut: no food category in the data yet, so no "essen → bar" templates; add them with a food/restaurant category.
const TEMPLATES: StopType[][] = [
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

/** Walking minutes between two candidates; unknown coordinates count as a short walk. */
export function walkMinutes(a: Candidate, b: Candidate) {
  if (a.lat == null || a.lng == null || b.lat == null || b.lng == null) return 10;
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  const meters = Math.sqrt(x * x + y * y) * 6_371_000;
  return Math.ceil(meters / 80 / 5) * 5;
}

type Placed = { c: Candidate; at: number; end: number };

/**
 * Opening hours: a place is only picked when it is open for its whole stop (up to the end of the evening).
 * Places with unknown hours are left out as long as the ones with known hours are enough for a combined evening;
 * otherwise they count as open, as before hours existed. The start of a tour is the guest's own pick and always stays.
 */
export function buildEvenings(candidates: Candidate[], o: Options): Evening[] {
  const known = candidates.filter((c) => c.kind === 'event' || c.open || c.id === o.startId);
  if (known.length < candidates.length) {
    const strict = build(known, o);
    if (strict.length > 0 && !strict[0].single) return strict;
  }
  return build(candidates, o);
}

function build(candidates: Candidate[], o: Options): Evening[] {
  const rand = random(o.seed);
  const jitter = new Map(candidates.map((c) => [c.id, rand() * 0.8]));
  const startMin = Math.ceil(o.now / SLOT) * SLOT;
  const stages: Relax[][] = [[], ['distance'], ['distance', 'budget'], ['distance', 'budget', 'vibe']];

  const vibeMatch = (c: Candidate) => !o.vibe || c.categories.some((cat) => VIBES[o.vibe!].includes(cat));
  const score = (c: Candidate, at: number, end: number) =>
    (1 + (c.kind === 'event' ? 0.5 : 0) + (o.vibe && vibeMatch(c) ? 1 : 0) + (c.dealAt(at) ? 2 : 0) + jitter.get(c.id)!) *
    o.weather(at, end, c.setting);
  const placeAt = (c: Candidate, at: number): Placed => ({ c, at, end: at + STAY[c.type as 'bar' | 'club'] });
  const eventAt = (c: Candidate): Placed => ({ c, at: c.start!, end: Math.min(c.end ?? c.start! + 120 * MIN, c.start! + MAX_EVENT_STAY) });
  const isOpen = (p: Placed) => !p.c.open || p.c.open(p.at, Math.min(p.end, o.windowEnd));

  for (const relaxed of stages) {
    const pool = candidates.filter(
      (c) =>
        (relaxed.includes('budget') || c.price <= o.budget) &&
        (relaxed.includes('vibe') || vibeMatch(c)) &&
        (!o.tour || c.type === 'bar') &&
        (c.kind === 'place' || (c.start! >= o.now && c.start! + 60 * MIN <= o.windowEnd)),
    );
    const walkOk = (a: Candidate, b: Candidate) => relaxed.includes('distance') || walkMinutes(a, b) <= MAX_WALK;
    const best = (list: Placed[]) => list.reduce<Placed | null>((m, p) => (!m || score(p.c, p.at, p.end) > score(m.c, m.at, m.end) ? p : m), null);

    // Next stop after `prev`, or the stop before `next` (places only: events have fixed times).
    const after = (prev: Placed, type: StopType, used: Set<string>) =>
      best(
        pool
          .filter((c) => c.type === type && !used.has(c.id) && walkOk(prev.c, c))
          .flatMap((c) => {
            const arrival = prev.end + walkMinutes(prev.c, c) * MIN;
            if (c.kind === 'event') return c.start! >= arrival && c.start! - arrival <= MAX_WAIT ? [eventAt(c)] : [];
            return arrival + 60 * MIN <= o.windowEnd ? [placeAt(c, arrival)].filter(isOpen) : [];
          }),
      );
    const before = (next: Placed, type: StopType, used: Set<string>) =>
      best(
        pool
          .filter((c) => c.type === type && c.kind === 'place' && !used.has(c.id) && walkOk(c, next.c))
          .flatMap((c) => {
            const end = next.at - walkMinutes(c, next.c) * MIN;
            const at = Math.max(startMin, end - STAY[c.type as 'bar' | 'club']);
            return end - at >= 45 * MIN ? [{ c, at, end }].filter(isOpen) : [];
          }),
      );

    const found: { stops: Placed[]; score: number }[] = [];
    for (const template of o.tour ? TOUR : TEMPLATES) {
      const k = Math.max(0, template.indexOf('event'));
      const forced = o.startId && k === 0 ? candidates.find((c) => c.id === o.startId) : undefined;
      const anchors = (forced ? [forced] : pool.filter((c) => c.type === template[k]))
        .map((c) => (c.kind === 'event' ? eventAt(c) : placeAt(c, startMin)))
        .filter((p) => p.at + 60 * MIN <= o.windowEnd && (p.c === forced || isOpen(p)))
        .sort((a, b) => score(b.c, b.at, b.end) - score(a.c, a.at, a.end))
        .slice(0, ANCHORS);
      for (const anchor of anchors) {
        const stops: (Placed | null)[] = template.map(() => null);
        stops[k] = anchor;
        const used = new Set([anchor.c.id]);
        for (let i = k - 1; i >= 0 && stops[i + 1]; i--) {
          stops[i] = before(stops[i + 1]!, template[i], used);
          if (stops[i]) used.add(stops[i]!.c.id);
        }
        for (let i = k + 1; i < template.length && stops[i - 1]; i++) {
          stops[i] = after(stops[i - 1]!, template[i], used);
          if (stops[i]) used.add(stops[i]!.c.id);
        }
        if (stops.every(Boolean)) {
          const full = stops as Placed[];
          found.push({ stops: full, score: full.reduce((s, p) => s + score(p.c, p.at, p.end), 0) });
        }
      }
    }

    // Top 3, each with a different anchor so the options really differ.
    const picked: Placed[][] = [];
    const anchorsUsed = new Set<string>();
    for (const f of found.sort((a, b) => b.score - a.score)) {
      const anchor = (f.stops.find((p) => p.c.kind === 'event') ?? f.stops[0]).c.id;
      if (anchorsUsed.has(anchor)) continue;
      anchorsUsed.add(anchor);
      picked.push(f.stops);
      if (picked.length === RESULTS) break;
    }
    if (picked.length > 0) return picked.map((stops) => ({ stops: stops.map((p) => ({ id: p.c.id, kind: p.c.kind, at: p.at, end: Math.min(p.end, o.windowEnd) })), relaxed }));
  }

  // Nothing combines: the best single picks ("Heute ist wenig los").
  return candidates
    .filter((c) => c.kind === 'place' || (c.start! >= o.now && c.start! < o.windowEnd))
    .map((c) => (c.kind === 'event' ? eventAt(c) : placeAt(c, startMin)))
    .filter(isOpen)
    .sort((a, b) => score(b.c, b.at, b.end) - score(a.c, a.at, a.end))
    .slice(0, RESULTS)
    .map((p) => ({ stops: [{ id: p.c.id, kind: p.c.kind, at: p.at, end: Math.min(p.end, o.windowEnd) }], relaxed: ['distance', 'budget', 'vibe'] as Relax[], single: true as const }));
}

/** Stop type of a place by category; null = not an evening stop. */
export function placeStopType(categories: string[]): StopType | null {
  if (categories.includes('club')) return 'club';
  return categories.some((c) => c === 'bar' || c === 'beergarden' || c === 'cafe') ? 'bar' : null;
}

/** Budget level of an event: free/≤ 10 € = 1, ≤ 25 € = 2, more = 3 (euro cents in, unknown price = 2). */
export const eventPriceLevel = (isFree: boolean, priceMin: number | null) =>
  isFree ? 1 : priceMin == null ? 2 : priceMin <= 1000 ? 1 : priceMin <= 2500 ? 2 : 3;
