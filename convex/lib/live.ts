// Live signals: what the system can say about tonight by itself, with no work for venues (docs/tech/HYPE.md "Live signals").
// Pure: no server imports. Every statement is true or absent, and none is a count of people.
import { DEFAULT_EVENT_MS } from './weather.ts';

export const TONIGHT_MIN = 3; // separate people or groups committed to tonight before "Heute was los": one group is not a crowd
export const CLOSING_SOON_MIN = 60; // a place that closes within this many minutes says when ("Schließt um 23")
export const STARTING_SOON = 60 * 60_000; // an event this close to its start is "Gleich los"
export const ALMOST_GONE_SHARE = 0.25; // "Fast weg": at most this share of a deal's limit is left …
export const ALMOST_GONE_MAX = 3; // … and never more than this many

/**
 * Who committed to what tonight. People who came as one group (a plan's voters, a round's members) are `join`ed to it
 * and count once per item, whatever each of them does.
 */
export function commitments() {
  const group = new Map<string, string>();
  const items = new Map<string, Set<string>>();
  return {
    join(person: string, as: string) {
      group.set(person, as);
    },
    add(id: string, who: string) {
      const set = items.get(id);
      if (set) set.add(who);
      else items.set(id, new Set([who]));
    },
    /** "Heute was los": TONIGHT_MIN separate people or groups. */
    busy: (id: string) => new Set([...(items.get(id) ?? [])].map((who) => group.get(who) ?? who)).size >= TONIGHT_MIN,
  };
}

/** Little is left of a limit that others have already taken from. `left` must be certain, or an upper bound. */
export const almostGone = (cap: number, left: number) => left > 0 && left < cap && left <= Math.min(ALMOST_GONE_MAX, Math.ceil(cap * ALMOST_GONE_SHARE));

/** How much of a deal's limit is left, in words, never the number. No limit, or not known yet = 'some'. */
export const dealLeft = (cap: number | undefined, left: number | null | undefined): 'none' | 'few' | 'some' =>
  cap === undefined || left == null ? 'some' : left <= 0 ? 'none' : almostGone(cap, left) ? 'few' : 'some';

/** Where an event stands: about to start, running (without a known end it counts as DEFAULT_EVENT_MS long), or neither. */
export function eventPhase(e: { startsAt: number; endsAt?: number | null }, now: number): 'soon' | 'running' | null {
  if (now < e.startsAt) return e.startsAt - now <= STARTING_SOON ? 'soon' : null;
  return now < (e.endsAt ?? e.startsAt + DEFAULT_EVENT_MS) ? 'running' : null;
}
