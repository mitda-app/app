// Feed ranking shared by server and client (docs/tech/RANKING.md). Pure: no server imports.
import { fitsAge } from './age.ts';
import type { Proof } from './hype.ts';
import { traitsOf } from './taste.ts';
import { MIN } from './time.ts';

export const TIERS = ['highlight', 'normal', 'listed'] as const;
export type Tier = (typeof TIERS)[number];
/** Editorial quality. "listed" is in the app but never recommended. */
export const tierWeight: Record<Tier, number> = { highlight: 1.5, normal: 1, listed: 0.5 };
/** Social proof (docs/tech/HYPE.md). Below an interest match (×1.5): "your thing" beats "everyone's thing". */
export const hypeWeight = (proof: Proof | null | undefined) => 1 + 0.3 * hypeLevel(proof);
/** The same signal as 0–1 (angesagt 1, beliebt 0.5): the evening engine's (lib/surprise.ts) hype. */
export const hypeLevel = (proof: Proof | null | undefined) => (proof === 'angesagt' ? 1 : proof === 'beliebt' ? 0.5 : 0);

export type Viewer = {
  age?: number;
  /** Only when the person chose some: "everything" and guests are undefined (no preference known). */
  interests?: string[];
  /** Learned from what the person saves, plans and redeems (convex/lib/taste.ts): category → 0..1. */
  taste?: Record<string, number>;
  /** Learned the same way, for what a place is like (`traitsOf`: price level, in- or outdoors, tags, town): key → 0..1. */
  traits?: Record<string, number>;
  /** Places that people who like the viewer's places like too (`places.also`, the hourly job). */
  also?: ReadonlySet<string>;
  /** Places that resemble one the viewer likes (`places.like`): id → the name of the one it resembles. */
  like?: Record<string, string>;
  /** `seenKey` → the sessions this device showed it in without it being opened (src/utils/learn.ts). Stays on the device. */
  ignored?: Record<string, number>;
  /** What the daily fit learned from the anonymous outcome rows (convex/learn.ts): an exponent per factor (unset = 1), … */
  weights?: Partial<Record<Factor, number>>;
  /** … how well a place's main category does at each part of the day (`category|part` → factor), with `part` being now's, … */
  hours?: Record<string, number>;
  part?: string;
  /** … and the places hardly anyone has been shown yet. */
  rare?: ReadonlySet<string>;
  /** Ids of the places and organizers the person follows. */
  follows?: ReadonlySet<string>;
  /** Keys (`seenKey`) of what the person already opened, saved or planned: no need to recommend it again. */
  seen?: ReadonlySet<string>;
  /** "Weniger davon" (`users.less`): the categories the person turned down, and the places and series they muted. */
  less?: { categories: readonly string[]; places: readonly string[]; series: readonly string[]; /** Kinds of suggestion switched off (`LESS_KINDS`). */ kinds?: readonly string[] };
  /** The clock, for "can you still make it". */
  now?: number;
};
export type Rankable = {
  _id?: string;
  tier: Tier;
  categories: string[];
  placeId?: string | null;
  organizerId?: string | null; // who puts the event on; following them counts like following its place
  series?: string | null; // the repeating event it is a date of
  startsAt?: number;
  ageMin?: number | null; // legal limits (AGE.md)
  ageMax?: number | null;
  fitAgeMin?: number | null; // soft: the ages it suits best
  fitAgeMax?: number | null;
  isFree?: boolean;
  deal?: boolean;
  weather?: 'rain' | 'sun' | 'cold' | null;
  crew?: boolean; // someone from the viewer's crew has it on their radar
  proof?: Proof | null; // the card's social-proof label; only the two hype levels rank
  /** A Place, not an event: you drop in because it is near, so distance counts smoothly (`nearness`), and following it lifts "seen". */
  isPlace?: boolean;
  priceLevel?: number | null; // these four: what `traitsOf` reads
  setting?: string | null;
  tags?: readonly string[] | null;
  townId?: string | null;
  meters?: number; // from the viewer, when the device knows where they are (never sent to the server)
};
export type Reason =
  | { kind: 'follow' }
  | { kind: 'interest'; category: string }
  | { kind: 'also' }
  | { kind: 'like'; name: string }
  | { kind: 'trait' }
  | { kind: 'novel' }
  | { kind: 'hype'; level: 'beliebt' | 'angesagt' }
  | { kind: 'tier' }
  | { kind: 'explore' }
  | null;
/** The signals of a score, each one factor (1 = says nothing). What the outcome rows record and the fit weighs (lib/learn.ts). */
export const FACTORS = ['tier', 'interest', 'trait', 'age', 'follow', 'also', 'like', 'hype', 'less', 'deal', 'crew', 'weather', 'free', 'near', 'hour', 'novel', 'late', 'stale', 'tired'] as const;
export type Factor = (typeof FACTORS)[number];
const NEUTRAL = Object.fromEntries(FACTORS.map((key) => [key, 1])) as Record<Factor, number>;
export type Ranked = {
  score: number;
  /** Unweighted, as recorded for the fit. */
  factors: Record<Factor, number>;
  reason: Reason;
  /** Good enough for a poster. */ pick: boolean;
  /** Matches what the viewer likes. */ liked: boolean;
  /** The viewer asked for less of this (a category, its place or its series): never the lead, never "Mal was anderes". Only set when true. */
  less?: true;
};

/** The kinds of suggestion a person can switch off ("Weniger davon", `users.less.kinds`): each is a factor and a reason of its own. */
export const LESS_KINDS = ['also', 'like', 'trait', 'novel'] as const;
/** Reasons that are about this viewer, not about the item: what a Place needs to be a pick. */
export const PERSONAL: readonly string[] = ['follow', 'interest', 'also', 'like', 'trait'];
const TRAIT_REASON = 1.3; // two learned traits fit fully: enough to be the reason

/**
 * What else counted, for "Warum sehe ich das?": the factors that spoke for the item and against it, without the one
 * that is the reason already. The editorial tier is only ever named as a plus: nothing marks an entry as demoted.
 */
export function whyOf(factors: Record<Factor, number>, reason?: Reason): { plus: Factor[]; minus: Factor[] } {
  const rest = FACTORS.filter((key) => key !== reason?.kind);
  return { plus: rest.filter((key) => factors[key] > 1), minus: rest.filter((key) => factors[key] < 1 && key !== 'tier') };
}

export const PICK_MIN = 1.2; // a pick needs something that speaks for it
/** "Weniger davon": a turned-down category halves the fit, as if the entry were one tier lower. A first value, like the others. */
export const LESS = 0.5;
const CONTEXT_MAX = 2; // deal × crew × hype × weather × … together: fit stays the main driver
const RUNNING_AFTER = 30 * MIN;
const TRAIT = 0.15; // per learned trait that fits (cheap, outdoors, …), up to TRAIT_MAX: below a category, which says more
const TRAIT_MAX = 0.45;
const LIKE = 1.25; // resembles a place they like (the description's embedding, convex/embed.ts): just below "others also liked"
const NOVEL = 1.15;
const TIRED_FROM = 2; // sessions it was shown in without an open before it starts to count
const ALSO = 1.3; // "others also liked": as much as "angesagt", below an interest match

/**
 * How much the way there counts for a Place: ×1.25 next door, ×1 at 2 km, down to ×0.6 from 6 km on. So a place they
 * would love 1.5 km away beats a so-so one round the corner, but not from across town (owner, 2026-12-17).
 */
export const nearness = (meters: number) => (meters <= 2000 ? 1.25 - (0.25 * meters) / 2000 : Math.max(0.6, 1 - (0.4 * (meters - 2000)) / 4000));

/** A weekly quiz is one thing, not a new one every week. */
export const seenKey = (item: { _id?: string; series?: string | null }) => item.series ?? item._id ?? '';

/**
 * score = quality × fit × context. Fit is a ladder: what the person does (follows, learned taste) and what they chose
 * (interests) beat the age prior, which only counts when those say nothing. Outside the legal age the score is 0.
 * Nothing is ever hidden by it. A **pick** needs quality or fit: a deal or good weather alone is not a recommendation.
 */
export function rank(item: Rankable, viewer: Viewer): Ranked {
  if (!fitsAge(item, viewer.age)) return { score: 0, factors: NEUTRAL, reason: null, pick: false, liked: false };
  const followed = [item.placeId, item.organizerId].some((id) => !!id && !!viewer.follows?.has(id));
  // "Weniger davon": a turned-down category never speaks for the item (not liked, not the reason), it counts against it.
  const wanted = viewer.less ? item.categories.filter((c) => !viewer.less!.categories.includes(c)) : item.categories;
  const down = wanted.length < item.categories.length;
  // A muted place or series is never a pick.
  const muted = !!viewer.less && ((!!item.placeId && viewer.less.places.includes(item.placeId)) || (!!item.series && viewer.less.series.includes(item.series)));
  const chosen = viewer.interests?.find((c) => wanted.includes(c));
  // The category they act on most, among this item's.
  const learned = wanted.reduce<string | undefined>((best, c) => ((viewer.taste?.[c] ?? 0) > (best ? viewer.taste![best] : 0) ? c : best), undefined);
  const taste = learned ? viewer.taste![learned] : 0;
  const liked = followed || !!chosen || taste >= 0.3;
  const knows = !!viewer.interests?.length || Object.keys(viewer.taste ?? {}).length > 0;
  // Graded: a category they keep coming back to (up to ×1.7) outranks one only ticked at setup (×1.5).
  const interest = Math.max(chosen ? 1.5 : 0, taste > 0 ? 1 + 0.7 * taste : 0) || (knows ? 0.8 : 1);

  let age = 1;
  const hasFit = item.fitAgeMin != null || item.fitAgeMax != null;
  if (!liked && viewer.age !== undefined && hasFit) {
    const gap = Math.max((item.fitAgeMin ?? 0) - viewer.age, viewer.age - (item.fitAgeMax ?? Infinity), 0);
    age = gap === 0 ? 1.2 : Math.max(0.4, 1 - 0.1 * gap);
  }
  const on = (kind: (typeof LESS_KINDS)[number]) => !viewer.less?.kinds?.includes(kind);
  const also = on('also') && !!item.placeId && !!viewer.also?.has(item.placeId);
  const like = (on('like') && !followed && item.placeId && viewer.like?.[item.placeId]) || undefined;
  const ignored = viewer.ignored?.[seenKey(item)] ?? 0;

  // Every signal as one factor (1 = says nothing). The fitted exponents (`viewer.weights`) say how much each counts.
  const raw: Record<Factor, number> = {
    tier: tierWeight[item.tier],
    interest,
    trait: 1 + Math.min(TRAIT_MAX, TRAIT * (viewer.traits && on('trait') ? traitsOf(item).reduce((sum, key) => sum + (viewer.traits![key] ?? 0), 0) : 0)),
    age,
    follow: followed ? 1.6 : 1,
    also: also ? ALSO : 1,
    like: like ? LIKE : 1,
    hype: hypeWeight(item.proof),
    less: down ? LESS : 1,
    deal: item.deal ? 1.2 : 1,
    crew: item.crew ? 1.5 : 1,
    weather: item.weather === 'rain' ? 0.6 : item.weather === 'sun' ? 1.2 : item.weather === 'cold' ? 0.9 : 1,
    // Under 20 the budget is small: free counts more.
    free: item.isFree && viewer.age !== undefined && viewer.age < 20 ? 1.2 : 1,
    near: item.meters === undefined ? 1 : item.isPlace ? nearness(item.meters) : item.meters <= 1000 ? 1.15 : item.meters > 5000 ? 0.9 : 1,
    // Learned from everyone's opens: a café in the morning, a bar at night (`learn.ts` "hours"). Places only: an event has its time.
    hour: (item.isPlace && viewer.part && viewer.hours?.[`${item.categories[0]}|${viewer.part}`]) || 1,
    // Exploration: a place hardly anyone has been shown gets a few slots, so there is something to learn about it.
    novel: on('novel') && item.isPlace && item._id && viewer.rare?.has(item._id) ? NOVEL : 1,
    // Already running: you'd walk in late.
    late: item.startsAt !== undefined && viewer.now !== undefined && viewer.now - item.startsAt > RUNNING_AFTER ? 0.6 : 1,
    // A place they follow they have opened, of course: that is no reason to move it down.
    stale: viewer.seen?.has(seenKey(item)) && !(item.isPlace && followed) ? 0.5 : 1,
    // Shown on this device in several sessions and never opened: a quiet "no".
    tired: ignored < TIRED_FROM ? 1 : Math.max(0.5, 0.9 ** (ignored - TIRED_FROM + 1)),
  };
  const f = (...keys: Factor[]) => keys.reduce((product, key) => product * raw[key] ** (viewer.weights?.[key] ?? 1), 1);
  const merit = f('tier', 'interest', 'trait', 'age', 'follow', 'also', 'like', 'hype', 'less');
  const context = Math.min(CONTEXT_MAX, f('deal', 'crew', 'weather', 'free', 'near', 'hour'));
  const score = merit * context * f('novel', 'late', 'stale', 'tired');
  return {
    score,
    factors: raw,
    liked,
    pick: !muted && item.tier !== 'listed' && score >= PICK_MIN && (merit > 1 || !!item.crew),
    ...(down || muted ? { less: true as const } : null),
    reason: followed
      ? { kind: 'follow' }
      : chosen || (learned && taste >= 0.3)
        ? { kind: 'interest', category: (taste >= 0.3 && learned) || chosen! }
        : also
          ? { kind: 'also' }
          : like
            ? { kind: 'like', name: like }
            : raw.trait >= TRAIT_REASON
              ? { kind: 'trait' }
              : item.proof === 'angesagt' || item.proof === 'beliebt'
                ? { kind: 'hype', level: item.proof }
                : item.tier === 'highlight'
                  ? { kind: 'tier' }
                  : raw.novel > 1
                    ? { kind: 'novel' }
                    : null,
  };
}

const PER_PLACE = 1;
const PER_CATEGORY = 2;
const EXPLORE_FROM = 3; // a rail this long can afford one card outside the viewer's bubble

/**
 * The "Für dich" rail: the best picks, but not five of the same (one per place, two per main category), and for people
 * whose taste we know one card from outside it ("Mal was anderes"), so the rail doesn't close in on itself and new
 * things get a chance.
 */
export function pickRail<T extends { _id: string; tier: Tier; placeId?: string | null; categories: string[] }>(
  items: readonly T[],
  ranked: (id: string) => Ranked | undefined,
  max: number,
  explore: boolean,
  /** The place an item counts as "one per place" for, when it is not `placeId` (a feed row carries `place`, a Place is its own). */
  placeOf: (item: T) => string | null | undefined = (item) => item.placeId,
): { item: T; reason: Reason }[] {
  const best = items
    .map((item) => ({ item, r: ranked(item._id) }))
    .filter((x): x is { item: T; r: Ranked } => !!x.r && x.r.score > 0)
    .sort((a, b) => b.r.score - a.r.score);
  const places = new Map<string, number>();
  const categories = new Map<string, number>();
  const fits = ({ item }: { item: T }) =>
    (places.get(placeOf(item) ?? '') ?? 0) < PER_PLACE && (categories.get(item.categories[0] ?? '') ?? 0) < PER_CATEGORY;
  const take = ({ item }: { item: T }) => {
    const place = placeOf(item);
    if (place) places.set(place, (places.get(place) ?? 0) + 1);
    categories.set(item.categories[0] ?? '', (categories.get(item.categories[0] ?? '') ?? 0) + 1);
  };

  const rail: { item: T; reason: Reason }[] = [];
  for (const x of best) {
    if (rail.length >= max) break;
    if (!x.r.pick || !fits(x)) continue;
    take(x);
    rail.push({ item: x.item, reason: x.r.reason });
  }
  if (explore && rail.length >= EXPLORE_FROM) {
    // The best thing they would not have been shown: not their taste, not demoted, not seen.
    const other = best.find((x) => !x.r.liked && !x.r.less && x.item.tier !== 'listed' && x.r.score >= 0.8 && !rail.some((p) => p.item === x.item) && fits(x));
    if (other) rail[rail.length < max ? rail.length : max - 1] = { item: other.item, reason: { kind: 'explore' } };
  }
  return rail;
}

const PICKS_MAX = 6;
// Places among the picks: the evening stays the rail's subject.
const PLACE_PICKS = 2;

/**
 * What stands first for a viewer on Entdecken: the lead (`lead`: not on a day the Drop has it), then the "Für dich" rail.
 * `events`: the day's, without the runs that are on every day; `places`: those a pick may be (on "Heute" the ones that are
 * open or open later). A Place is a pick only for a reason of the viewer's own (their thing, followed, "others also
 * liked"): it is there every day, so the editorial tier alone would put the same two bars on the rail each night.
 * The feed renders it, and "Testpublikum" (lib/audience.ts) looks at the very same.
 */
export function frontOf<E extends { _id: string; tier: Tier; categories: string[] }, P extends { _id: string; tier: Tier; categories: string[] }>(
  events: readonly E[],
  places: readonly P[],
  ranked: (id: string) => Ranked | undefined,
  { lead, explore, placeOf }: { lead: boolean; explore: boolean; placeOf: (item: E | P) => string | null | undefined },
) {
  // Best first; equal scores keep the order they came in (by time).
  const score = (x: { _id: string }) => ranked(x._id)?.score ?? 1;
  const best = [...events].sort((a, b) => score(b) - score(a));
  // Never something they asked for less of ("Weniger davon").
  const top = lead ? best.find((x) => !ranked(x._id)?.less) : undefined;
  const own = places
    .filter((x) => ((r) => !!r?.pick && PERSONAL.includes(r.reason?.kind ?? ''))(ranked(x._id)))
    .sort((a, b) => score(b) - score(a))
    .slice(0, PLACE_PICKS);
  // Not five of the same, and one card outside their taste once we know it ("Mal was anderes").
  return { top, picks: pickRail<E | P>([...best.filter((x) => x !== top), ...own], ranked, PICKS_MAX, explore, placeOf) };
}
