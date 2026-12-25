// What a place's profile still lacks (docs/tech/MANAGE.md "Profile gaps"). Pure. One list for the venue's "Heute",
// its place form and the admin's place rows, so all three name the same things.
import type { Hours } from './hours.ts';

/** `hours`: none at all. `hoursDays`: some weekdays unanswered (`days`, 0 = Mon). `picture`: no own picture (a stock photo doesn't count). */
export type Gap = { key: 'hours' | 'picture' | 'categories' | 'tags' | 'description' } | { key: 'hoursDays'; days: number[] };
/** How many things a complete profile has: hours, picture, categories, tags, description. */
export const GAP_TOTAL = 5;

type Profile = { hours?: Hours | null; categories: string[]; tags: string[]; imageId?: unknown; imageUrl?: string | null; imageHidden?: boolean;
  description?: string; pendingChange?: { description?: string } };

export function placeGaps(p: Profile): Gap[] {
  const out: Gap[] = [];
  if (!p.hours) out.push({ key: 'hours' });
  else if (p.hours.unset?.length && !p.hours.eventsOnly) out.push({ key: 'hoursDays', days: [...p.hours.unset].sort((a, b) => a - b) });
  // "Kein Bild anzeigen" is an answer, not a gap.
  if (!p.imageId && !p.imageUrl && !p.imageHidden) out.push({ key: 'picture' });
  if (p.categories.length === 0) out.push({ key: 'categories' });
  if (p.tags.length === 0) out.push({ key: 'tags' });
  // A text waiting for review counts: the venue did its part.
  if (!p.description && !p.pendingChange?.description) out.push({ key: 'description' });
  return out;
}

type Found = { address?: string; category?: string; week?: Hours['week'] | null; image?: { url: string } };
/**
 * A place a source found and nobody took in yet has all its card asks for: address, hours, picture, category (`fix`:
 * an admin's corrections, they win). Tags and a description never come from a source, so they do not count here.
 */
export const foundComplete = (spot: Found, fix: { address?: string; categories?: string[]; hours?: Hours | null } = {}) =>
  !!(fix.address ?? spot.address) &&
  placeGaps({
    hours: fix.hours !== undefined ? fix.hours : spot.week ? { week: spot.week } : null,
    categories: fix.categories ?? (spot.category ? [spot.category] : []),
    tags: [],
    imageUrl: spot.image?.url,
  }).every((g) => g.key === 'tags' || g.key === 'description');
