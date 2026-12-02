/**
 * When to ask for a store review (docs/tech/REVIEWS.md). Pure, so it's testable; storage and the system sheet live in
 * store-review.ts. Moments where mitda helped add points, bad ones take some away and rest the ask for a few days. The
 * ask needs enough points, a second day of use, daytime, and 120 days and a new version since the last one.
 */
import { DAY } from '../../convex/lib/time.ts';

export const POINTS = {
  super: 3, // "Wie war's?" → "War super"
  deal: 3, // a group deal activated in front of staff
  crew: 2, // "Gerne wieder" made someone crew
  fixed: 2, // a plan fixed that at least two people voted on
  home: 1, // "Bin daheim" sent
  no: -2, // "Nicht meins"
  notHeld: -2, // "Fand nicht statt"
  report: -3, // "Stimmt was nicht?" sent
  crash: -5, // the app's error screen
} as const;
export type Moment = keyof typeof POINTS;

export type ReviewState = { days?: string[]; score?: number; bad?: number; asked?: number; version?: string };

export const ENOUGH = 5;
const LOWEST = -5; // one bad night shouldn't outweigh months of good ones
const COOLDOWN = 120 * DAY;
const REST = 3 * DAY;
const FROM_HOUR = 10;
const TO_HOUR = 22;

/** Remembers a day the app was used (the last 7 distinct). */
export const opened = (s: ReviewState, day: string): ReviewState => (s.days?.includes(day) ? s : { ...s, days: [...(s.days ?? []), day].slice(-7) });

export function noted(s: ReviewState, moment: Moment, now: number): ReviewState {
  const points = POINTS[moment];
  return { ...s, score: Math.max(LOWEST, (s.score ?? 0) + points), ...(points < 0 && { bad: now }) };
}

/** `hour`: the local hour now. Not on the first day of use, never at night, never twice per version. */
export const canAsk = (s: ReviewState, now: number, hour: number, version: string) =>
  (s.days?.length ?? 0) >= 2 &&
  (s.score ?? 0) >= ENOUGH &&
  hour >= FROM_HOUR &&
  hour < TO_HOUR &&
  now - (s.bad ?? 0) >= REST &&
  now - (s.asked ?? 0) >= COOLDOWN &&
  s.version !== version;

/** The sheet was asked for: the points start over. */
export const asked = (s: ReviewState, now: number, version: string): ReviewState => ({ ...s, score: 0, asked: now, version });

/** The store's own page for writing a review (Play has no such link: its listing, where the review box is). */
export const writeReviewUrl = (platform: 'ios' | 'android', url: string | undefined) =>
  url && platform === 'ios' ? `${url}${url.includes('?') ? '&' : '?'}action=write-review` : url;
