// Age rules shared by server and client (docs/tech/AGE.md). Pure: no server imports.
import { PUBS } from './categories.ts';

/** Conservative age from birth month + year: the birthday counts from the first day of the month after the birth month. */
export function ageAt(birth: { year: number; month: number }, now: number) {
  const d = new Date(now);
  return Math.floor(((d.getUTCFullYear() - birth.year) * 12 + d.getUTCMonth() - birth.month) / 12);
}

/** Unknown age fits everything. */
export function fitsAge(item: { ageMin?: number | null; ageMax?: number | null }, age: number | undefined) {
  return age === undefined || (age >= (item.ageMin ?? 0) && age <= (item.ageMax ?? Infinity));
}

/** What a viewer of this age gets: the deal, its alcohol-free variant, or nothing. */
export function dealFor<D extends { ageMin: number | null; alcoholFree: object | null }>(
  deal: D,
  age: number | undefined,
): { kind: 'full'; deal: D } | { kind: 'alcoholFree'; deal: NonNullable<D['alcoholFree']> } | null {
  if (fitsAge({ ageMin: deal.ageMin }, age)) return { kind: 'full', deal };
  return deal.alcoholFree ? { kind: 'alcoholFree', deal: deal.alcoholFree } : null;
}

export function dealAgeMin(deal: { ageMin?: number; requiresAge18?: boolean }) {
  return deal.ageMin ?? (deal.requiresAge18 ? 18 : undefined);
}

/** Categories that are never shown to every age (the public site, SITE.md). */
export const ADULT_CATEGORIES: readonly string[] = [...PUBS, 'club'];
/** Fit for every age: none of its categories is an adult one (a concert in a bar is still a bar). */
export const isAllAges = (e: { categories: readonly string[] }) => !e.categories.some((c) => ADULT_CATEGORIES.includes(c));
