// What Entdecken's filters keep and what its rails take (convex/feed.ts). Pure, tests next to it.
import { pickDeal, type DealWindow } from './deals.ts';
import { MIN } from './time.ts';

/** "Kategorie": any of the picked ones (nothing picked = all); `category` is the single pick of builds before 1.45. */
export const inCategories = (own: readonly string[], category?: string, categories?: readonly string[]) =>
  (!category || own.includes(category)) && (!categories?.length || categories.some((c) => own.includes(c)));

/** "bis 10 €" (`priceMax`, euro cents): free, or from at most that. No price entered is not a price: it is left out. */
export const inPrice = (event: { isFree: boolean; priceMin?: number | null }, priceMax: number | undefined) =>
  priceMax === undefined || event.isFree || (event.priceMin != null && event.priceMin <= priceMax);

/**
 * A Place under the price picks. It has a price level, no price: "Kostenlos" and "bis 10 €" keep only one tagged free,
 * "€€" keeps its level exactly. The rows and the count of `feed.placePage` both come after this one check.
 */
export const placeInPrice = (place: { tags: readonly string[]; priceLevel: number }, picks: { free?: boolean; priceMax?: number; priceLevel?: number }) =>
  (!(picks.free || picks.priceMax !== undefined) || place.tags.includes('free')) && (picks.priceLevel === undefined || place.priceLevel === picks.priceLevel);

/**
 * A place's deal for a day's page: the one guests get at `from`, else the first that begins before `to` (a bar at
 * 14:00 with a deal from 20:00 has a deal tonight; the card's hem says when it starts).
 * shortcut: looks every half hour, so a deal window shorter than that can be missed.
 */
export function dealIn<T extends DealWindow & { _creationTime: number }>(deals: readonly T[], from: number, to: number, tz: string): T | null {
  if (deals.length === 0) return null;
  for (let at = from; at < to; at += 30 * MIN) {
    const deal = pickDeal(deals, at, tz);
    if (deal) return deal;
  }
  return null;
}

/** The first `max` rows with one per place, in the order given; a row without a place stands for itself. */
export function onePerPlace<T extends { _id: string; placeId?: string | null }>(rows: readonly T[], max: number): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of rows) {
    const key = row.placeId ?? row._id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
    if (out.length === max) break;
  }
  return out;
}
