// The list editor's rules that need no screen (guides.tsx). Pure, tested.
import { DAY } from '../../../../convex/lib/time.ts';

/** A published list nobody checked for this long says so in the admin's list: about three months. */
export const STALE_AFTER = 90 * DAY;

/** A published list whose last check is too long ago. A draft is never stale: no guest reads it. */
export const isStale = (guide: { status: 'draft' | 'published'; checkedAt: number }, now: number) => guide.status === 'published' && now - guide.checkedAt > STALE_AFTER;

/** `list` with the entry at `from` moved to `to`. */
export function moved<T>(list: readonly T[], from: number, to: number) {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

const AUTHOR = 'author-';
/** The address of an author's editor inside the lists' route: `/manage/admin/guides/author-<id|new>`. */
export const authorPath = (id: string) => AUTHOR + id;
const IDEA = 'idea-';
const THIN = 'thin-';
/** The address of a suggestion, and of a theme we know too little for (by its key), in the same route. */
export const ideaPath = (id: string) => IDEA + id;
export const thinPath = (key: string) => THIN + key;
/** What the route's `id` names: a list or an author (either may be `new`), a suggestion or a theme. */
export function paneOf(id: string) {
  for (const [prefix, kind] of [[AUTHOR, 'author'], [IDEA, 'idea'], [THIN, 'thin']] as const) if (id.startsWith(prefix)) return { kind, id: id.slice(prefix.length) };
  return { kind: 'guide' as const, id };
}
