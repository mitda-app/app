// "Nochmal?" (docs/tech/VISITS.md): what to offer right after "War super". Pure: no server imports.
import { fitsAge } from './age.ts';
import { openAt, type Hours } from './hours.ts';
import type { Proof } from './hype.ts';
import { hypeWeight, tierWeight, type Tier } from './rank.ts';
import { DAY, fromWallClock, NIGHT_CUT_H, wallClock } from './time.ts';

/** How far ahead something similar is looked for. */
export const AHEAD = 14 * DAY;
/** The lead plus one or two: a quick "again?" between friends, not the full five of a plan. */
export const MAX = 3;

/** What was liked. `category`: its main one. `at`: the event's start, or 20:00 of that night when only the night is known. */
export type Liked = { kind: 'event' | 'place'; eventId?: string; placeId?: string; seriesId?: string; category?: string; at: number };
/** An event that may be offered. `tier` and `proof` as its card has them (the place's tier when it has none of its own). */
export type Candidate = {
  _id: string;
  title: string;
  startsAt: number;
  status: string;
  categories: string[];
  placeId?: string;
  seriesId?: string;
  ageMin?: number;
  ageMax?: number;
  tier: Tier;
  proof: Proof | null;
};
export type LikedPlace = { _id: string; name: string; status: string; hours?: Hours };
/** One option of the new plan. A place's `startsAt` is the time proposed for it (`plans.at`). */
export type Option = { kind: 'event' | 'place'; id: string; title: string; startsAt: number };

// A night runs to 06:00 (wall clock, DST-safe): 01:00 on Saturday is Friday night, at minute 25 * 60 of it.
function night(ms: number, tz: string) {
  const w = wallClock(ms, tz);
  const early = w.h < NIGHT_CUT_H;
  return { weekday: early ? ((w.weekday + 5) % 7) + 1 : w.weekday, min: (early ? w.h + 24 : w.h) * 60 + w.min };
}
const weekend = (w: { weekday: number }) => w.weekday === 5 || w.weekday === 6;
/** A similar weekday and time: both on a Friday or Saturday night or both on a weeknight, starting at most 3 h apart. */
export function similar(a: number, b: number, tz: string) {
  const [x, y] = [night(a, tz), night(b, tz)];
  return weekend(x) === weekend(y) && Math.abs(x.min - y.min) <= 180;
}

/**
 * When to go to the place again: the same weekday next week at the same time; closed then: the next evening within
 * a week on which it is open. Unknown hours count as closed (as in the feed). Null: there is none.
 */
export function placeAt(at: number, hours: Hours | undefined, now: number, tz: string) {
  const w = wallClock(at, tz);
  for (let d = 7; d < 15; d++) {
    const next = fromWallClock(w.y, w.m, w.d + d, w.h, tz, w.min);
    if (next > now && hours && openAt(hours, wallClock(next, tz))) return next;
  }
  return null;
}

/**
 * The ladder: the first step that fits leads, the steps below it add one or two.
 * 1. an event of a series → its next date; 2. an event → something at the same place that shares its main category;
 * 3. a place → the place itself (`placeAt`); 4. the same main category on a similar weekday and time, best first by
 * tier and hype. Steps 2 and 4 look `AHEAD`. Never cancelled, hidden, over or outside the person's legal age (AGE.md).
 * `events`: the candidates; `place`: the liked thing's place. Returns no option or 2–3: a plan needs two.
 */
export function again(liked: Liked, events: readonly Candidate[], place: LikedPlace | null, viewer: { age?: number; now: number; tz: string }): Option[] {
  const { age, now, tz } = viewer;
  const main = liked.category;
  const ahead = events.filter((e) => e.status === 'published' && e.startsAt > now && e._id !== liked.eventId && fitsAge(e, age)).sort((a, b) => a.startsAt - b.startsAt);
  const soon = ahead.filter((e) => e.startsAt < now + AHEAD);

  const at = liked.kind === 'place' && place?.status === 'published' ? placeAt(liked.at, place.hours, now, tz) : null;
  const options: Option[] = at === null ? [] : [{ kind: 'place', id: place!._id, title: place!.name, startsAt: at }];

  const picks: Candidate[] = [];
  // Nothing twice, and one date per series.
  const key = (e: Candidate) => e.seriesId ?? e._id;
  const fresh = (e: Candidate) => !picks.some((p) => key(p) === key(e));
  const add = (e: Candidate | undefined) => e && options.length + picks.length < MAX && picks.push(e);

  if (liked.seriesId) add(ahead.find((e) => e.seriesId === liked.seriesId));
  if (liked.kind === 'event' && liked.placeId && main !== undefined) add(soon.find((e) => e.placeId === liked.placeId && e.categories.includes(main) && fresh(e)));
  const score = (e: Candidate) => tierWeight[e.tier] * hypeWeight(e.proof);
  // "listed" is in the app but never recommended (RANKING.md). The sort is stable: of two equally good, the earlier one.
  const fill = soon.filter((e) => e.tier !== 'listed' && main !== undefined && e.categories[0] === main && similar(e.startsAt, liked.at, tz)).sort((a, b) => score(b) - score(a));
  for (const e of fill) if (fresh(e)) add(e);

  options.push(...picks.map((e) => ({ kind: 'event' as const, id: e._id, title: e.title, startsAt: e.startsAt })));
  return options.length >= 2 ? options : [];
}
