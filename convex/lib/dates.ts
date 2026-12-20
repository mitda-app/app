// Linked dates (docs/tech/FINDS.md "Several dates", mock-up docs/design/mockups/termine.html): one event a source lists
// on several dates stays one event per date, linked by `events.dates`. Pure, so it is tested (dates.test.ts).
import type { Doc } from '../_generated/dataModel';

/**
 * The link of a found event: same source, same title (case and spaces ignored), same place (owner, 2026-12-21).
 * A title that changes per date ("Quiz #12") never matches, so two different events never merge.
 */
export const datesKey = (source: string, placeId: string | undefined, title: string) => `${source}|${placeId ?? ''}|${title.toLowerCase().replace(/\s+/g, ' ').trim()}`;

/**
 * What every date of a group shares: what an admin checks once on the group's card goes to the others on approval, and
 * a date that joins a live group later takes it. Not the times, the ticket link (per showing) or the source's page.
 * shortcut: an uploaded picture (`imageId`) and our copy of a link (`imageCopyId`) are storage files one event owns and
 * deletes with it, so they are not shared; the others mirror the link again. Upload per date if that ever matters.
 */
export const SHARED = [
  'title',
  'subtitle',
  'placeId',
  'organizerId',
  'categories',
  'setting',
  'isFree',
  'priceMin',
  'priceMax',
  'ageMin',
  'ageMax',
  'fitAgeMin',
  'fitAgeMax',
  'description',
  'descriptionAlt',
  'imageUrl',
  'imageCrop',
  'imageCredit',
  'imageHidden',
  'stockImage',
  'tip',
  'solo',
  'awareness',
  'origins',
] as const satisfies readonly (keyof Doc<'events'>)[];

type Shared = { [K in (typeof SHARED)[number]]: Doc<'events'>[K] };

/** The shared fields of `from` as a patch for another date; unset ones stay unset there too. */
export function sharedOf(from: Pick<Doc<'events'>, (typeof SHARED)[number]>): Shared {
  return Object.fromEntries(SHARED.map((k) => [k, from[k]])) as Shared;
}

/**
 * A list's rows of one event on several dates as one (mock-up termine.html, stage 2): the first date not begun by
 * `now` is the card (else the last one begun), at its own place in the list; the dates after it are its `also`. Rows
 * without a group stay as they are. `key`: the row's `events.dates`; `at`: the time its card says.
 */
export function foldDates<T>(rows: T[], key: (x: T) => string | undefined, at: (x: T) => number, now: number): { row: T; also: number[] }[] {
  const groups = new Map<string, T[]>();
  for (const x of rows) {
    const k = key(x);
    if (k) groups.set(k, [...(groups.get(k) ?? []), x]);
  }
  const lead = new Map([...groups].map(([k, g]) => [k, g.find((x) => at(x) >= now) ?? g[g.length - 1]]));
  return rows.flatMap((row) => {
    const k = key(row);
    if (!k) return [{ row, also: [] }];
    if (lead.get(k) !== row) return [];
    return [{ row, also: groups.get(k)!.map(at).filter((t) => t > at(row)).sort((a, b) => a - b) }];
  });
}
