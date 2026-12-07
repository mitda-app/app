// Which rails stand between Entdecken's lead and the day list (docs/tech/RANKING.md "What the user sees"). Pure.

type Row = { _id: string };

/** A rail starts at two cards; "Kostenlos heute" at three. Below `THIN` cards a rail is there, but thin. */
export const RAIL_MIN = 2;
export const FREE_MIN = 3;
const THIN = 3;

/** Two lists as one, taking turns, the first list's row first: Places with a deal between the events that have one. */
export const mix = <A, B>(a: readonly A[], b: readonly B[]): (A | B)[] =>
  Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [...(i < a.length ? [a[i]] : []), ...(i < b.length ? [b[i]] : [])]).flat();

/**
 * "Mit Gruppen-Deal" and "Kostenlos heute" from their candidates. Nothing twice: what the lead or a rail before it
 * (`taken`: the lead and the shown picks) already shows is left out, and a rail that is then too short does not exist.
 * At most three rails above the day list: with "Für dich" (`picks`: how many cards it shows, 0 = no rail) and the deals
 * both there, "Kostenlos heute" goes when one of the two is thin or when another rail (`crowded`: the links) follows.
 */
export function frontRails<D extends Row, F extends Row>({ taken, picks, deals, free, crowded, max }: { taken: readonly (string | undefined)[]; picks: number; deals: readonly D[]; free: readonly F[]; crowded?: boolean; max: number }) {
  const used = new Set(taken);
  const take = <T extends Row>(rows: readonly T[], min: number) => {
    const left = rows.filter((x) => !used.has(x._id)).slice(0, max);
    if (left.length < min) return [];
    for (const x of left) used.add(x._id);
    return left;
  };
  const dealRail = take(deals, RAIL_MIN);
  const freeRail = take(free, FREE_MIN);
  const full = picks > 0 && dealRail.length > 0 && (picks < THIN || dealRail.length < THIN || !!crowded);
  return { deals: dealRail, free: full ? [] : freeRail };
}
