// Social proof: which events and places are "Beliebt" or "Gerade angesagt" (docs/tech/HYPE.md). Pure: no server imports.
import { DAY } from './time.ts';

const WEEK = 7 * DAY;
const PRIOR_WEEKS = 4;

export const HYPE = ['beliebt', 'angesagt'] as const;
export type Hype = (typeof HYPE)[number];
/** What an admin can force; 'geheimtipp' is editorial only, never computed. */
export const OVERRIDES = ['never', 'beliebt', 'angesagt', 'geheimtipp'] as const;
export type HypeOverride = (typeof OVERRIDES)[number];
/** The one label a card shows. */
export type Proof = Hype | 'geheimtipp' | 'neu';

/** Per distinct person, per item. Strongest = hardest to fake. */
// `super`: "War super" the morning after (docs/tech/VISITS.md): they went and liked it, as sure as a redemption.
export const WEIGHT = { redeem: 5, super: 5, round: 4, plan: 3, win: 2, save: 2, follow: 2, vote: 1 } as const;
export type Signal = keyof typeof WEIGHT;
export const OPEN_WEIGHT = 0.2; // one open of a detail page; anonymous, so it can only double what people did
export const FLOOR = 5; // distinct people before anything gets a label: one friend group is not hype
export const TOP_SHARE = 0.1; // relative: the top tenth of the city
export const HALF_LIFE = 14 * DAY; // places: a signal halves every two weeks
export const WINDOW = (1 + PRIOR_WEEKS) * WEEK; // older dated signals are not read
export const NEW_FOR = 14 * DAY;

type Sums = { score: number; recent: number; prior: number };
// `opens`: everything anonymous (page opens, guest plans and votes); it can at most double `did`.
type Entry = { did: Sums; opens: Sums; people: Set<string>; seen: Set<string> };
const zero = (): Sums => ({ score: 0, recent: 0, prior: 0 });

/** Collects signals per item. `halfLife` unset = no decay (events: everything counts until the event). */
export function tally(now: number, halfLife?: number) {
  const items = new Map<string, Entry>();
  const entry = (id: string) => {
    let e = items.get(id);
    if (!e) items.set(id, (e = { did: zero(), opens: zero(), people: new Set(), seen: new Set() }));
    return e;
  };
  // `at` unset = undated (saves): counts for the score, not for the trend.
  const bump = (s: Sums, weight: number, at?: number) => {
    const age = at === undefined ? 0 : Math.max(0, now - at);
    s.score += halfLife ? weight * 0.5 ** (age / halfLife) : weight;
    if (at === undefined) return;
    if (age < WEEK) s.recent += weight;
    else if (age < WINDOW) s.prior += weight;
  };
  return {
    items,
    /** One person counts once per signal per item, however often they did it. */
    add(id: string, signal: Signal, person: string, at?: number) {
      const e = entry(id);
      const key = `${signal}|${person}`;
      if (e.seen.has(key)) return;
      e.seen.add(key);
      e.people.add(person);
      bump(e.did, WEIGHT[signal], at);
    },
    opens(id: string, count: number, at: number) {
      bump(entry(id).opens, OPEN_WEIGHT * count, at);
    },
    /** A signal without an account (guest plan or vote): nobody to count once, so it goes with the opens, capped the same way. */
    anon(id: string, signal: Signal, at?: number) {
      bump(entry(id).opens, WEIGHT[signal], at);
    },
  };
}

/**
 * Series hype: which upcoming dates a past date of the same series hands its signals to (every candidate date of the
 * series). So a weekly quiz is judged by what people did with its last weeks, not from zero every Tuesday.
 */
export function heirsOf(upcoming: { _id: string; seriesId?: string }[], dates: { _id: string; seriesId?: string; startsAt: number }[], now: number) {
  const next = new Map<string, string[]>();
  for (const e of upcoming) if (e.seriesId) next.set(e.seriesId, [...(next.get(e.seriesId) ?? []), e._id]);
  return new Map(dates.flatMap((d) => (d.seriesId && d.startsAt < now && next.has(d.seriesId) ? [[d._id, next.get(d.seriesId)!.filter((id) => id !== d._id)] as const] : [])));
}

/**
 * The level of each candidate (all of one kind in one city); candidates without one are not in the map.
 * angesagt = top tenth by this week's signals and at least double its own weekly average of the four weeks before.
 * beliebt = top tenth by score. Both need FLOOR distinct people.
 */
export function levels(candidates: string[], items: ReturnType<typeof tally>['items']): Map<string, Hype> {
  const total = (id: string, k: keyof Sums) => {
    const e = items.get(id);
    return e ? e.did[k] + Math.min(e.did[k], e.opens[k]) : 0;
  };
  const slots = Math.max(1, Math.ceil(candidates.length * TOP_SHARE));
  const top = (k: keyof Sums) => new Set([...candidates].sort((a, b) => total(b, k) - total(a, k)).slice(0, slots));
  const byScore = top('score');
  const byRecent = top('recent');
  const out = new Map<string, Hype>();
  for (const id of candidates) {
    if ((items.get(id)?.people.size ?? 0) < FLOOR) continue;
    const recent = total(id, 'recent');
    if (byRecent.has(id) && recent > 0 && recent >= (2 * total(id, 'prior')) / PRIOR_WEEKS) out.set(id, 'angesagt');
    else if (byScore.has(id)) out.set(id, 'beliebt');
  }
  return out;
}

export const ALSO_MAX = 5;

/**
 * "Others also liked": for each candidate place, up to ALSO_MAX places its people like too. A pair needs FLOOR people
 * in common (one friend group says nothing, and nobody can be read out of it), and is ranked by the overlap relative to
 * both crowds, so the place everybody likes is not everyone's neighbour. Places without a neighbour are not in the map.
 * shortcut: every pair of one person's places is counted; cap the places per person once someone has hundreds.
 */
export function alsoLiked(candidates: string[], items: ReturnType<typeof tally>['items']): Map<string, string[]> {
  const byPerson = new Map<string, string[]>();
  for (const id of candidates) for (const person of items.get(id)?.people ?? []) byPerson.set(person, [...(byPerson.get(person) ?? []), id]);
  const shared = new Map<string, Map<string, number>>();
  for (const liked of byPerson.values())
    for (const a of liked)
      for (const b of liked) {
        if (a === b) continue;
        const row = shared.get(a) ?? new Map<string, number>();
        shared.set(a, row.set(b, (row.get(b) ?? 0) + 1));
      }
  const size = (id: string) => items.get(id)!.people.size;
  const out = new Map<string, string[]>();
  for (const [a, row] of shared) {
    const near = [...row]
      .filter(([, n]) => n >= FLOOR)
      .map(([b, n]) => ({ b, fit: n / Math.sqrt(size(a) * size(b)) }))
      .sort((x, y) => y.fit - x.fit || x.b.localeCompare(y.b))
      .slice(0, ALSO_MAX)
      .map((x) => x.b);
    if (near.length) out.set(a, near);
  }
  return out;
}

/**
 * The label a card shows: the admin's override, else the computed level, else "Neu" (only where `now` is passed: places).
 * "listed" entries never get a computed label (docs/tech/RANKING.md): the admin form shows it instead.
 */
export function proofOf(
  doc: { hype?: Hype; hypeOverride?: HypeOverride; _creationTime: number },
  tier: 'highlight' | 'normal' | 'listed',
  now?: number,
): Proof | null {
  const forced = doc.hypeOverride;
  if (forced && forced !== 'never') return forced;
  if (tier === 'listed') return null;
  if (!forced && doc.hype) return doc.hype;
  return now !== undefined && now - doc._creationTime < NEW_FOR ? 'neu' : null;
}
