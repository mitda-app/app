import { ConvexError } from 'convex/values';

import { wallClock } from './time.ts';

// shortcut: hard cap instead of the per-IP rate limit from SHARING.md (Convex functions don't see the IP); add an HTTP-action limiter when abuse shows up.
export const MAX_VOTERS = 50;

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
