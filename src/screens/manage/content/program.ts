// Pure helpers of the "Programm" week view and the deal tier builder. Tests: program.test.ts.

/** Local midnight of the Monday of `ms`'s week. */
export function weekStartOf(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  // setDate keeps local midnight across a DST change.
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

/** Local midnight `days` days after the local midnight `day`. */
export function addDays(day: number, days: number): number {
  const d = new Date(day);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

export type TierProblem = 'duplicate' | 'perk' | 'price';
/**
 * What is wrong with each tier, in the order given (same rules as convex/lib/manage.ts checkDeal):
 * a group size used twice, a perk shorter than 2 characters, a regular price that isn't above the price.
 */
export function tierProblems(tiers: readonly { size: number; perk: string; price?: number; regularPrice?: number }[]): (TierProblem | undefined)[] {
  return tiers.map((x, i) =>
    tiers.some((y, j) => j !== i && y.size === x.size)
      ? 'duplicate'
      : x.perk.trim().length < 2
        ? 'perk'
        : x.price !== undefined && x.regularPrice !== undefined && x.regularPrice <= x.price
          ? 'price'
          : undefined,
  );
}
