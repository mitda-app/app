// Is this the same event / the same place? (docs/tech/FINDS.md "Duplicates"). Pure, so node:test loads it.
// 'same' = sure enough to act on without asking; 'maybe' = an admin decides ("Doppelt?"); null = different.
import { metersBetween, type LatLng } from '../../src/utils/near.ts';
import { changeOf } from './changes.ts';
import type { Fact } from './extract.ts';
import { fold } from './search.ts';
import { partsOf, titleIs } from './subtitle.ts';
import { MIN, sameNight } from './time.ts';

export type Verdict = 'same' | 'maybe' | null;

export const CLOSE_MS = 90 * MIN; // starts this close are one event, when the rest fits
export const SAME_SPOT_M = 60;
export const NEARBY_M = 300;

// Remembered: a map's whole read compares every spot with every place, and folding both names each time took over a second (docs/tech/ERRORS.md).
const norms = new Map<string, string>();
function norm(name: string) {
  let plain = norms.get(name);
  if (plain === undefined) {
    if (norms.size >= 5000) norms.clear();
    norms.set(name, (plain = fold(name).replace(/[^a-z0-9]/g, '')));
  }
  return plain;
}

/** Loose name match: the same once case, accents, spaces and punctuation are gone, or one contains the other ("Weltecho" ~ "Café Weltecho"). */
export function nameMatches(a: string, b: string) {
  const [x, y] = [norm(a), norm(b)];
  if (!x || !y) return false;
  return x === y || (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x)));
}

const words = (s: string) => new Set(fold(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 3));

/** Titles that mean the same thing: equal or one inside the other ("Karaoke" ~ "Karaoke Night"), or half their words shared. */
export function titleAlike(a: string, b: string) {
  if (nameMatches(a, b)) return true;
  const [x, y] = [words(a), words(b)];
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared > 0 && shared / (x.size + y.size - shared) >= 0.5;
}

type EventLike = { title: string; startsAt: number; placeId?: string };

export function eventMatch(a: EventLike, b: EventLike, tz: string): Verdict {
  const close = Math.abs(a.startsAt - b.startsAt) <= CLOSE_MS;
  const alike = titleAlike(a.title, b.title);
  if (a.placeId && b.placeId) {
    if (a.placeId !== b.placeId) return null;
    if (close) return alike ? 'same' : 'maybe'; // two things at one place at one time: worth a look
    return alike && sameNight(a.startsAt, b.startsAt, tz) ? 'maybe' : null; // same night, other hour: moved, or entered twice
  }
  return close && alike ? 'maybe' : null; // one of them has no place: never sure
}

/** The candidate that matches best: a sure one before a possible one, then the nearest start. */
export function bestEvent<E extends EventLike>(item: EventLike, candidates: E[], tz: string): { hit: E; verdict: 'same' | 'maybe' } | null {
  const hits = candidates.flatMap((hit) => {
    const verdict = eventMatch(item, hit, tz);
    return verdict ? [{ hit, verdict }] : [];
  });
  const gap = (e: E) => Math.abs(e.startsAt - item.startsAt);
  return hits.sort((x, y) => (x.verdict === y.verdict ? gap(x.hit) - gap(y.hit) : x.verdict === 'same' ? -1 : 1))[0] ?? null;
}

type PlaceLike = LatLng & { name: string };

export function placeMatch(a: PlaceLike, b: PlaceLike): Verdict {
  if (!nameMatches(a.name, b.name)) return null;
  const meters = metersBetween(a, b);
  if (meters <= SAME_SPOT_M) return 'same';
  // Close by with the same name: probably one place with two pins. Far apart: only the very same name (moved, or a branch).
  return meters <= NEARBY_M || norm(a.name) === norm(b.name) ? 'maybe' : null;
}

export function bestPlace<P extends PlaceLike>(item: PlaceLike, candidates: P[]): { hit: P; verdict: 'same' | 'maybe' } | null {
  const hits = candidates.flatMap((hit) => {
    const verdict = placeMatch(item, hit);
    return verdict ? [{ hit, verdict }] : [];
  });
  return hits.sort((x, y) => (x.verdict === y.verdict ? metersBetween(item, x.hit) - metersBetween(item, y.hit) : x.verdict === 'same' ? -1 : 1))[0] ?? null;
}

/** The one place a source means by a venue name; undefined when none or several fit (an admin picks then). */
export function placeByName<P extends { name: string }>(venue: string, places: P[]): P | undefined {
  const exact = places.filter((p) => norm(p.name) === norm(venue));
  if (exact.length === 1) return exact[0];
  // "Weltecho, Annaberger Str. 24": the name the source's text starts with
  const loose = places.filter((p) => nameMatches(p.name, venue) || (norm(p.name).length >= 4 && norm(venue).startsWith(norm(p.name))));
  return exact.length === 0 && loose.length === 1 ? loose[0] : undefined;
}

// --- What a source says against what we show ---

type Shown = {
  title: string;
  subtitle?: string;
  startsAt: number;
  endsAt?: number;
  isFree: boolean;
  priceMin?: number;
  priceMax?: number;
  ageMin?: number;
  ticketUrl?: string;
  status: string;
};

export const FIELDS = ['title', 'startsAt', 'endsAt', 'price', 'ageMin', 'ticketUrl', 'cancelled'] as const;
export type Field = (typeof FIELDS)[number];

/** The fields where the source says something else than we show. A field the source is silent on never differs. */
export function differs(e: Shown, f: Fact): Field[] {
  const price = f.isFree !== undefined && (f.isFree !== e.isFree || (!f.isFree && (f.priceMin !== e.priceMin || f.priceMax !== e.priceMax)));
  const is: Record<Field, boolean> = {
    title: !titleIs(e, f), // whole or split, the source's title is the source's title
    startsAt: !f.noTime && Math.abs(f.startsAt - e.startsAt) >= MIN,
    endsAt: f.endsAt !== undefined && f.endsAt !== e.endsAt,
    price,
    ageMin: f.ageMin !== undefined && f.ageMin !== e.ageMin,
    ticketUrl: f.ticketUrl !== undefined && e.ticketUrl === undefined,
    cancelled: !!f.cancelled !== (e.status === 'cancelled') && (e.status === 'published' || e.status === 'cancelled'),
  };
  return FIELDS.filter((k) => is[k]);
}

/** The event's fields as the source has them, for the fields named. */
export function applied(e: Shown, f: Fact, fields: Field[]) {
  const has = (k: Field) => fields.includes(k);
  return {
    ...(has('title') && { title: partsOf(f).title, subtitle: partsOf(f).subtitle }), // a new title comes split
    ...(has('startsAt') && { startsAt: f.startsAt, ...(f.endsAt === undefined && e.endsAt !== undefined && { endsAt: e.endsAt + (f.startsAt - e.startsAt) }) }),
    ...(has('endsAt') && { endsAt: f.endsAt }),
    ...(has('price') && { isFree: f.isFree!, priceMin: f.isFree ? undefined : f.priceMin, priceMax: f.isFree ? undefined : f.priceMax }),
    ...(has('ageMin') && { ageMin: f.ageMin }),
    ...(has('ticketUrl') && { ticketUrl: f.ticketUrl }),
    ...(has('cancelled') && { status: f.cancelled ? ('cancelled' as const) : ('published' as const) }),
  };
}

/**
 * Would applying the source's facts send people a notice (lib/changes.ts: cancelled, or the start moved by 30 minutes)?
 * Those always wait for an admin, also at sources that publish on their own: a wrong one tells real people something false.
 */
export function wouldNotify(e: Shown, f: Fact) {
  if (e.status !== 'published' && e.status !== 'cancelled') return false;
  const fields = differs(e, f);
  const startsAt = fields.includes('startsAt') ? f.startsAt : e.startsAt;
  const cancelled = fields.includes('cancelled') ? !!f.cancelled : e.status === 'cancelled';
  return !!changeOf({ startsAt: e.startsAt, cancelled: e.status === 'cancelled' }, { startsAt, cancelled }) || fields.includes('cancelled');
}
