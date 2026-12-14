// The list editor's rules that need no screen (guides.tsx). Pure, tested.

const DAY = 24 * 60 * 60 * 1000;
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
/** What the route's `id` names: a list or an author; either may be `new`. */
export const paneOf = (id: string) => (id.startsWith(AUTHOR) ? { kind: 'author' as const, id: id.slice(AUTHOR.length) } : { kind: 'guide' as const, id });
