// The rules of the admin's one list (./list.tsx) that need no screen: search, filter, sort, groups. Pure, tested.
import { matches } from '../../../../convex/lib/search.ts';

export type Sortable = string | number | null | undefined;
export type Arranged = { title: string; line?: string; find?: string; tags?: readonly string[]; group?: string; sort?: readonly Sortable[] };
export type Sort = { col: number; dir: 1 | -1 };

/** What a column sorts by: the row's own `sort` value, else its words (the title, the line). */
const valueOf = (item: Arranged, col: number): Sortable => item.sort?.[col] ?? (col === 0 ? item.title : col === 1 ? item.line : undefined);

/** Smaller first, words as a German dictionary has them; a row without a value stays last either way. */
function compare(a: Sortable, b: Sortable, dir: 1 | -1) {
  const [noA, noB] = [a == null || a === '', b == null || b === ''];
  if (noA || noB) return Number(noA) - Number(noB);
  return dir * (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'de', { numeric: true }));
}

/** The rows to show: those with every word of `text` and the `tag`, in their own order (the group `first` on top) or by a column. */
export function arrange<T extends Arranged>(items: readonly T[], { text = '', tag, sort, first }: { text?: string; tag?: string; sort?: Sort; first?: string }): T[] {
  const rows = items.filter((i) => (!tag || i.tags?.includes(tag)) && matches(text, [i.title, i.line, i.find]));
  if (sort) return rows.sort((a, b) => compare(valueOf(a, sort.col), valueOf(b, sort.col), sort.dir));
  return first ? rows.sort((a, b) => Number(b.group === first) - Number(a.group === first)) : rows;
}

/** A tap on a column's head: up, down, back to the list's own order. */
export const nextSort = (sort: Sort | undefined, col: number): Sort | undefined => (sort?.col !== col ? { col, dir: 1 } : sort.dir === 1 ? { col, dir: -1 } : undefined);

/** Neighbours of one group together, in the rows' order. */
export function grouped<T extends Arranged>(rows: readonly T[]): { name: string | undefined; rows: T[] }[] {
  const groups: { name: string | undefined; rows: T[] }[] = [];
  for (const r of rows) {
    const last = groups.at(-1);
    if (last && last.name === r.group) last.rows.push(r);
    else groups.push({ name: r.group, rows: [r] });
  }
  return groups;
}
