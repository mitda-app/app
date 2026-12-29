// The nudges of Mein Place (docs/tech/MANAGE.md "Nudges"): which tip is true and due, and when it rests. Pure, shared by
// the daily job (convex/nudges.ts) and the card on "Heute" (src/screens/manage/guided). Tests: nudges.test.ts.
import { DAY, fromWallClock, localDate, wallClock } from './time.ts';

type Dated = { title: string; startsAt: number; status: string; review?: string | null; seriesId?: string | null };

/**
 * "Freitag ist noch frei. Wieder Kneipenquiz?": the latest event of the last four weeks whose weekday is still empty in
 * the coming seven days. Never a series date (those come by themselves), nothing cancelled, refused or drafted.
 */
export function freeEvening<T extends Dated>(past: readonly T[], upcoming: readonly Dated[], now: number, tz: string): { event: T; startsAt: number } | null {
  const taken = new Set(upcoming.filter((e) => e.status !== 'cancelled').map((e) => localDate(e.startsAt, tz)));
  const today = wallClock(now, tz);
  const found = past
    .filter((e) => e.status === 'published' && !e.review && !e.seriesId && e.startsAt < now && e.startsAt > now - 28 * DAY)
    .map((event) => {
      const w = wallClock(event.startsAt, tz);
      // The first such weekday after today, at the same hour on the clock.
      const ahead = ((w.weekday - today.weekday + 6) % 7) + 1;
      return { event, startsAt: fromWallClock(today.y, today.m, today.d + ahead, w.h, tz, w.min) };
    })
    .filter((x) => !taken.has(localDate(x.startsAt, tz)))
    // The next empty evening first; on the same one, what ran there last.
    .sort((a, b) => localDate(a.startsAt, tz).localeCompare(localDate(b.startsAt, tz)) || b.event.startsAt - a.event.startsAt);
  return found[0] ?? null;
}

/** A tip somebody said "Nicht jetzt" to: a week of rest, and after the second time it is over. */
export type Rest = { times: number; until: number };
export const REST = 7 * DAY;
export const restAgain = (rest: Rest | null | undefined, now: number): Rest => ({ times: (rest?.times ?? 0) + 1, until: now + REST });
export const resting = (rest: Rest | null | undefined, now: number) => !!rest && (rest.times >= 2 || now < rest.until);

/** Close enough to the best month to say so. Further away the number would only look far. */
const NEAR = 5;
/** What the month's groups say: the best one yet, close to it, or more than the same nights of the month before. Null: nothing worth saying. */
export function monthLine(groups: number, prev: number, best: number): { key: 'best' | 'near' | 'more'; count: number } | null {
  if (groups > 0 && best > 0 && groups > best) return { key: 'best', count: groups };
  const left = best + 1 - groups;
  if (groups > 0 && best > 0 && left <= NEAR) return { key: 'near', count: left };
  return prev > 0 && groups > prev ? { key: 'more', count: groups - prev } : null;
}

/** `first` goes out the moment it happens (redemptions.activate); the job picks the others. */
export const NUDGES = ['first', 'morning', 'near', 'repeat', 'sign'] as const;
export type Nudge = (typeof NUDGES)[number];
export type Sent = { kind: Nudge; at: number };

/** Two a week at most, whatever would be true. */
export const PER_WEEK = 2;
/** A night with fewer groups is not worth a push the next morning. */
const GOOD_NIGHT = 3;
/** A month's goal is only one once the month had a few. */
const GOAL_FROM = 10;

export type Facts = {
  /** 1 = Monday, in the Place's city. */
  weekday: number;
  /** The month tonight belongs to, 'YYYY-MM', and the month a past moment was in. */
  month: string;
  monthAt: (ms: number) => string;
  /** Groups counted last night. */
  last: number;
  groups: number;
  best: number;
  /** An evening that could be filled again, and nobody said "Nicht jetzt". */
  repeat: boolean;
  /** A sign was made, the Place is live, and nobody ever scanned it. */
  sign: boolean;
};

/** The one nudge for this morning, or none. News about what happened comes before asking for something. */
export function pickNudge(sent: readonly Sent[], f: Facts, now: number): Nudge | null {
  if (sent.filter((s) => s.at > now - 7 * DAY).length >= PER_WEEK) return null;
  const last = (kind: Nudge) => sent.filter((s) => s.kind === kind).reduce((max, s) => Math.max(max, s.at), 0);
  if (f.last >= GOOD_NIGHT && last('morning') < now - 6 * DAY) return 'morning';
  if (f.best >= GOAL_FROM && monthLine(f.groups, 0, f.best)?.key === 'near' && !(last('near') && f.monthAt(last('near')) === f.month)) return 'near';
  if (f.weekday === 1 && f.repeat) return 'repeat';
  if (f.sign && !last('sign')) return 'sign';
  return null;
}

/** What is kept of what was sent: the latest of each kind, and everything of this week. */
export const keepSent = (sent: readonly Sent[], next: Sent): Sent[] => [...sent.filter((s) => s.at > next.at - 7 * DAY || (s.kind !== next.kind && !sent.some((x) => x.kind === s.kind && x.at > s.at))), next];
