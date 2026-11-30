import type { Stage } from '../../../../../convex/lib/journey.ts';

/** "hängt seit 5 Tagen" as a key under `manage.venues.stuck` plus its count; null once live (nothing hangs). Pure. */
export function stuckFor(stage: Stage, days: number): { key: 'today' | 'yesterday' | 'days'; count: number } | null {
  if (stage === 'live') return null;
  if (days < 1) return { key: 'today', count: 0 };
  if (days < 2) return { key: 'yesterday', count: 1 };
  return { key: 'days', count: days };
}

/** How a contact string can be reached: mail when it has an @, a call when it reads as a phone number. */
export function reachOf(contact: string): { mail?: string; tel?: string } {
  const text = contact.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return { mail: text };
  const digits = text.replace(/[^\d+]/g, '');
  return /^\+?[\d\s/().-]+$/.test(text) && digits.replace('+', '').length >= 7 ? { tel: digits } : {};
}

/** An entry that waits in review and can be approved as it is. */
export type Reviewable = { kind: 'event' | 'deal' | 'series'; id: string; title: string };
type PlaceBrief = { _id: string; name: string; address: string; status: string; gaps: readonly unknown[] };
/** What the next step is told from: `adminContent.venues` and `adminContent.venue` both return it. */
export type StepInput = { stage: Stage; places: readonly PlaceBrief[]; waiting: number; review: readonly Reviewable[]; unread: number };

/**
 * The one thing a venue needs next, and whose move it is. Ours first: a place to create, a place to publish, entries
 * to decide (`approve`: all of them, when one or two wait and each can be approved as it is; else empty: open the
 * inbox), a message to answer. Then the venue's: fill the profile, post something. `none`: nothing to push.
 */
export type Step<P extends PlaceBrief = PlaceBrief> =
  | { kind: 'place' | 'answer'; who: 'us' }
  | { kind: 'publish'; who: 'us'; place: P }
  | { kind: 'review'; who: 'us'; approve: readonly Reviewable[] }
  | { kind: 'profile'; who: 'venue'; place: P }
  | { kind: 'post'; who: 'venue' }
  | { kind: 'none'; who: null };

export function nextStep<P extends PlaceBrief>(v: Omit<StepInput, 'places'> & { places: readonly P[] }): Step<P> {
  if (v.places.length === 0) return { kind: 'place', who: 'us' };
  // From the places, not the stage: the list's stage can be an hour old.
  if (!v.places.some((p) => p.status === 'published')) return { kind: 'publish', who: 'us', place: v.places[0] };
  if (v.waiting > 0) return { kind: 'review', who: 'us', approve: v.waiting <= 2 && v.review.length === v.waiting ? v.review : [] };
  if (v.unread > 0) return { kind: 'answer', who: 'us' };
  const gappy = v.places.find((p) => p.gaps.length > 0);
  if (gappy) return { kind: 'profile', who: 'venue', place: gappy };
  if (v.stage === 'first') return { kind: 'post', who: 'venue' };
  return { kind: 'none', who: null };
}

export const JOURNEY = ['accepted', 'profile', 'visible', 'event', 'deal', 'trusted'] as const;
export type JourneyKey = (typeof JOURNEY)[number];

/** The journey as a row of marks: done, the open one (the first that is not done), not yet. */
export function marks(journey: Record<JourneyKey, boolean>): { key: JourneyKey; mark: 'done' | 'open' | 'todo' }[] {
  const open = JOURNEY.find((key) => !journey[key]);
  return JOURNEY.map((key) => ({ key, mark: journey[key] ? 'done' : key === open ? 'open' : 'todo' }));
}

export type Filter = 'us' | 'stuck' | 'all';

/**
 * The list by whose move it is: ours first, then the venue's, then the rest; inside each the server's order (stuck
 * longest first). `us`: waiting on us. `stuck`: not through yet and not waiting on us.
 */
export function byMove<T extends StepInput>(rows: readonly T[]): Record<Filter, T[]> {
  const rank = (r: T) => ({ us: 0, venue: 1, none: 2 })[nextStep(r).who ?? 'none'];
  const all = rows.map((r, i) => ({ r, i })).sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i).map((x) => x.r);
  return { all, us: all.filter((r) => rank(r) === 0), stuck: all.filter((r) => rank(r) !== 0 && r.stage !== 'live') };
}
