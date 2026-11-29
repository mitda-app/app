// What a place's profile still lacks (docs/tech/MANAGE.md "Profile gaps"). Pure. One list for the venue's "Heute",
// its place form and the admin's place rows, so all three name the same things.
import type { Hours } from './hours.ts';

/** `hours`: none at all. `hoursDays`: some weekdays unanswered (`days`, 0 = Mon). `picture`: no own picture (a stock photo doesn't count). */
export type Gap = { key: 'hours' | 'picture' | 'categories' | 'tags' } | { key: 'hoursDays'; days: number[] };
/** How many things a complete profile has: hours, picture, categories, tags. */
export const GAP_TOTAL = 4;

type Profile = { hours?: Hours | null; categories: string[]; tags: string[]; imageId?: unknown; imageUrl?: string | null; imageHidden?: boolean };

export function placeGaps(p: Profile): Gap[] {
  const out: Gap[] = [];
  if (!p.hours) out.push({ key: 'hours' });
  else if (p.hours.unset?.length) out.push({ key: 'hoursDays', days: [...p.hours.unset].sort((a, b) => a - b) });
  // "Kein Bild anzeigen" is an answer, not a gap.
  if (!p.imageId && !p.imageUrl && !p.imageHidden) out.push({ key: 'picture' });
  if (p.categories.length === 0) out.push({ key: 'categories' });
  if (p.tags.length === 0) out.push({ key: 'tags' });
  return out;
}
