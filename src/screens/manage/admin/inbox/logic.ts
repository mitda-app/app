// The admin inbox's pure parts (docs/tech/ADMIN.md "Inbox"): the list without decided entries, which entry comes next,
// the keyboard map, and the time words of a row. Run: node --test src/screens/manage/admin/inbox/logic.test.ts
import { DAY, HOUR, MIN } from '../../../../../convex/lib/time.ts';

type List<E> = { entries: E[]; counts: Record<string, number>; clear: boolean };

/** The list without the entries `gone` matches (an optimistic decision): counts and "alles erledigt" follow. `look` never blocks it. */
export function without<L extends List<{ key: string; lane: string }>>(list: L, gone: (e: L['entries'][number]) => boolean): L {
  const removed = list.entries.filter(gone);
  if (removed.length === 0) return list;
  const counts: Record<string, number> = { ...list.counts };
  for (const e of removed) counts[e.lane] = Math.max(0, (counts[e.lane] ?? 0) - 1);
  return { ...list, entries: list.entries.filter((e) => !gone(e)), counts, clear: Object.entries(counts).every(([lane, n]) => lane === 'look' || n === 0) };
}

/** After `current` is decided: the entry after it, else the one before (it was the last), else nothing. */
export function nextKey(keys: readonly string[], current: string) {
  const i = keys.indexOf(current);
  if (i === -1) return keys[0];
  return keys[i + 1] ?? keys[i - 1];
}

/** J / K: one step down or up, stopping at the ends; nothing picked yet = the first. */
export function step(keys: readonly string[], current: string | undefined, by: 1 | -1) {
  const i = current === undefined ? -1 : keys.indexOf(current);
  if (i === -1) return keys[0];
  return keys[Math.min(keys.length - 1, Math.max(0, i + by))];
}

export type KeyAction = 'next' | 'prev' | 'approve' | 'return' | 'edit' | 'seen' | 'help';
const KEYS: Record<string, KeyAction> = { j: 'next', k: 'prev', a: 'approve', r: 'return', e: 'edit', s: 'seen', '?': 'help' };

/** The inbox shortcut a key press stands for. Never with Ctrl, Cmd or Alt (the browser's and the OS's own). */
export function keyAction(e: { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean }): KeyAction | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  return KEYS[e.key.toLowerCase()] ?? null;
}

/** Someone is typing (a reason, a reply): shortcuts stay off. */
export function typing(target: { tagName?: string; isContentEditable?: boolean } | null) {
  return !!target && (target.isContentEditable === true || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName ?? ''));
}

/** How long an entry waits, as a key under `manage.inbox.waited` plus its count. */
export function waited(since: number, now: number): { key: 'now' | 'minutes' | 'hours' | 'days'; count: number } {
  const d = Math.max(0, now - since); // a device clock behind the server must not show the future
  if (d < MIN) return { key: 'now', count: 0 };
  if (d < HOUR) return { key: 'minutes', count: Math.floor(d / MIN) };
  if (d < DAY) return { key: 'hours', count: Math.floor(d / HOUR) };
  return { key: 'days', count: Math.floor(d / DAY) };
}

const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);

/**
 * When an entry matters, in calendar days from today (device time): `today`, `tomorrow`, or `days` with a count up to
 * a week. null: no date, already past, or further out (nothing to hurry for).
 */
export function dueIn(due: number | null, now: number): { key: 'today' | 'tomorrow' | 'days'; count: number } | null {
  if (due === null || due < now) return null;
  const days = Math.round((midnight(due) - midnight(now)) / DAY); // round: a day with a clock change is 23 or 25 hours
  if (days === 0) return { key: 'today', count: 0 };
  if (days === 1) return { key: 'tomorrow', count: 1 };
  return days < 7 ? { key: 'days', count: days } : null;
}
