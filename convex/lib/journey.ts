// A venue's journey (docs/tech/MANAGE.md "Rework v3", docs/tech/ADMIN.md "Venues"). Pure: the venue home and the admin
// area both compute the stage here, so both always name the same one.
import { GAP_TOTAL, type Gap } from './placeGaps.ts';

/**
 * Where a venue stands, as the first thing in this order that is still open:
 * `hidden` its place is not public yet (we publish it), `profile` the profile has gaps, `first` nothing posted yet,
 * `review` entries wait for us, `trust` not every entry goes live at once yet, `live` nothing left to say.
 * `trusted`: its trust level is not `new` (lib/trust.ts).
 */
export type Stage = 'hidden' | 'profile' | 'first' | 'review' | 'trust' | 'live';
export const STAGES: readonly Stage[] = ['hidden', 'profile', 'first', 'review', 'trust', 'live'];
export type Venue = { trusted: boolean; places: { status: string; gaps: Gap[] }[]; hasContent: boolean; waiting: number };

export function stageOf(v: Venue): Stage {
  if (v.places.length > 0 && !v.places.some((p) => p.status === 'published')) return 'hidden';
  if (v.places.some((p) => p.gaps.length > 0)) return 'profile';
  if (!v.hasContent) return 'first';
  if (v.trusted) return 'live';
  return v.waiting > 0 ? 'review' : 'trust';
}

/** How much of a profile is filled, out of `GAP_TOTAL` (missing weekdays count as the hours missing). */
export const profileDone = (gaps: Gap[]) => GAP_TOTAL - gaps.length;

/** Whose move it is: ours while a place waits to be published or entries wait for review, the venue's while it has to fill or post. */
export function waitingOn(stage: Stage, waiting = 0, unread = 0): 'us' | 'venue' | null {
  if (stage === 'hidden' || stage === 'review' || waiting > 0 || unread > 0) return 'us';
  if (stage === 'profile' || stage === 'first') return 'venue';
  return null;
}
