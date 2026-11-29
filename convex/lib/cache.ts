// Per-run document cache: rows of one list share places, organizers and users, so each is read once.
import type { Doc, Id, TableNames } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';

/** `get` that reads each document once per function run. */
export function cached(ctx: QueryCtx) {
  const cache = new Map<string, Promise<unknown>>();
  return <T extends TableNames>(id: Id<T> | undefined | null) => {
    if (!id) return Promise.resolve(null);
    if (!cache.has(id)) cache.set(id, ctx.db.get(id));
    return cache.get(id) as Promise<Doc<T> | null>;
  };
}
