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

type TierProblem = 'duplicate' | 'perk' | 'price';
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

/** One step of the deal form: from `size` people on the group gets `perk`. `key`: its row's identity while it is edited. */
export type Tier = { key: number; size: number; perk: string; perkFree: string; condition: string; price: number | undefined; regularPrice: number | undefined };
type StoredTier = { minGroupSize: number; perk: string; perkAlcoholFree?: string | null; condition?: string | null; price?: number | null; regularPrice?: number | null };

/**
 * The steps the deal form starts with: the deal's own (`source`: edited or copied), else the template a tip stands for
 * (`begun`, its texts from `words`), else one empty step. A tip moves them all so that the smallest is the group size it asks for.
 */
export function tiersOf(
  source: { tiers: readonly StoredTier[] } | undefined,
  tip: { size: number } | undefined,
  begun: { sizes: readonly number[]; free?: boolean } | undefined,
  words: (field: string) => string,
): Tier[] {
  if (source) {
    const by = tip ? tip.size - Math.min(...source.tiers.map((x) => x.minGroupSize)) : 0;
    return source.tiers.map((x, key) => ({ key, size: x.minGroupSize + by, perk: x.perk, perkFree: x.perkAlcoholFree ?? '', condition: x.condition ?? '', price: x.price ?? undefined, regularPrice: x.regularPrice ?? undefined }));
  }
  if (begun) {
    const by = (tip?.size ?? 0) - begun.sizes[0];
    return begun.sizes.map((size, key) => ({ key, size: size + by, perk: words(`perk${key + 1}`), perkFree: begun.free ? words('perkFree') : '', condition: '', price: undefined, regularPrice: undefined }));
  }
  return [{ key: 0, size: 4, perk: '', perkFree: '', condition: '', price: undefined, regularPrice: undefined }];
}
