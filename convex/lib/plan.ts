import { ConvexError } from 'convex/values';

import { PICK_STEPS } from './picks.ts';
import { fromWallClock, wallClock } from './time.ts';

// shortcut: hard cap instead of the per-IP rate limit from SHARING.md (Convex functions don't see the IP); add an HTTP-action limiter when abuse shows up.
export const MAX_VOTERS = 50;
/** A vote is one row per person and option they'd come to (2–5 options), so a plan has at most this many rows. */
export const MAX_VOTE_ROWS = MAX_VOTERS * 5;

/** Steps the client may count (POST /funnel, convex/funnel.ts): the vote page's, then the "Für dich" picks' (picks.ts). */
export const FUNNEL_STEPS = [
  ...(['open', 'tap', 'name', 'voted', 'out', 'account', 'store', 'details', 'share', 'offer', 'signin', 'linkfail'] as const),
  // The start page (docs/tech/SITE.md): shown, its way into the feed, a venue starting the join form.
  ...(['start', 'startGo', 'venueJoin'] as const),
  // The web app's "mitda als App" card (src/components/app-banner.tsx): shown, tapped.
  ...(['appBanner', 'appBannerTap'] as const),
  ...PICK_STEPS,
] as const;

// --- Options: events and places, mixed (docs/tech/SHARING.md "Places in a plan"). Everything below goes by option id. ---
/** A plan's options, events first. Plans from before places have no `placeIds`. */
export const optionIds = (plan: { eventIds: readonly string[]; placeIds?: readonly string[] }): string[] => [...plan.eventIds, ...(plan.placeIds ?? [])];
/** The option a vote row is for (an event or a place, never both); undefined = "can't come". */
export const optionOf = (vote: { eventId?: string; placeId?: string }) => vote.eventId ?? vote.placeId;

/**
 * Who would come to what: the names per option, and `people` = how many picked at least one (a person counts once).
 * A row without an option is "can't come": those names are `out`, and `answered` counts them too.
 */
export function tally(votes: readonly { eventId?: string; placeId?: string; guestToken: string; displayName: string }[]) {
  const names = new Map<string, string[]>();
  const out: string[] = [];
  const coming = new Set<string>();
  for (const v of votes) {
    const id = optionOf(v);
    if (!id) out.push(v.displayName);
    else {
      names.set(id, [...(names.get(id) ?? []), v.displayName]);
      coming.add(v.guestToken);
    }
  }
  return { people: coming.size, names, out, answered: new Set(votes.map((v) => v.guestToken)).size };
}

/** 16 random bytes, base64url (22 chars). Convex seeds crypto per function run, so tokens are not predictable by clients. */
export function newShareToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function checkName(raw: string) {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < 1 || name.length > 30) throw new ConvexError('name 1–30 chars');
  return name;
}

export function checkToken(raw: string) {
  if (!/^[\w-]{16,64}$/.test(raw)) throw new ConvexError('bad guest token');
  return raw;
}

// --- The life of a plan (Pläne tab): collected → voting → fixed → over. Pure, shared by server and client. ---
const HOUR = 3_600_000;
/** An evening is over 6 h after it started: the same cut as lists and rounds. */
export const isOver = (startsAt: number, now: number) => startsAt < now - 6 * HOUR;

// --- "Wann?": a place has no time of its own, so a plan with a place carries the evening (`plans.at`). ---
/** Today 20:00 in the city, or the next full hour once that has passed. */
export function defaultAt(now: number, tz: string) {
  const w = wallClock(now, tz);
  const evening = fromWallClock(w.y, w.m, w.d, 20, tz);
  return evening > now ? evening : fromWallClock(w.y, w.m, w.d, w.h + 1, tz);
}
/** The calendar day `day` days from today, at this wall-clock time in the city. */
export function atOn(now: number, tz: string, day: number, h: number, min = 0) {
  const w = wallClock(now, tz);
  return fromWallClock(w.y, w.m, w.d + day, h, tz, min);
}
/** How many calendar days from today `at` is, in the city (0 = today). */
export function daysAhead(at: number, now: number, tz: string) {
  const [a, n] = [wallClock(at, tz), wallClock(now, tz)];
  return Math.round((Date.UTC(a.y, a.m - 1, a.d) - Date.UTC(n.y, n.m - 1, n.d)) / (24 * HOUR));
}
/** A time a plan can be made for: its evening is not over, and it is within the 90 days a plan lives. */
export const saneAt = (at: number, now: number) => Number.isFinite(at) && !isOver(at, now) && at < now + 90 * 24 * HOUR;

type Option = { _id: string; startsAt: number; votes: number; cancelled?: boolean };

/** The option in front: most votes, a tie goes to the one that starts first. A cancelled one never leads. */
export function leading<T extends Option>(options: readonly T[]): T | null {
  return [...options].filter((o) => !o.cancelled).sort((a, b) => b.votes - a.votes || a.startsAt - b.startsAt)[0] ?? null;
}

export type PlanState = 'voting' | 'fixed' | 'over';

/** Where a plan stands. A fixed plan is over with its winner; an open one once none of its options is still ahead. */
export function planState(plan: { status: 'open' | 'locked'; winnerId: string | null; options: readonly Option[] }, now: number): PlanState {
  if (plan.status === 'locked') {
    const winner = plan.options.find((o) => o._id === plan.winnerId);
    return winner && !isOver(winner.startsAt, now) ? 'fixed' : 'over';
  }
  return plan.options.some((o) => !o.cancelled && !isOver(o.startsAt, now)) ? 'voting' : 'over';
}

/** "Als Nächstes": of the fixed things, the one that starts first and is neither cancelled nor over. */
export function nextUp<T extends { startsAt: number; cancelled?: boolean }>(things: readonly T[], now: number): T | null {
  return [...things].filter((x) => !x.cancelled && !isOver(x.startsAt, now)).sort((a, b) => a.startsAt - b.startsAt)[0] ?? null;
}

/** Same night out: a night ends at 06:00 the next morning (as in `feedWindow`), so 01:00 still belongs to yesterday's evening. */
export function isTonight(startsAt: number, now: number, tz: string) {
  const day = (ms: number) => {
    const w = wallClock(ms - 6 * HOUR, tz);
    return `${w.y}-${w.m}-${w.d}`;
  };
  return day(startsAt) === day(now);
}

/** Whole minutes until the start; 0 once it has begun. */
export const minutesUntil = (startsAt: number, now: number) => Math.max(0, Math.ceil((startsAt - now) / 60_000));
