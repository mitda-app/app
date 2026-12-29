// Pure pieces of a conversation (docs/tech/ADMIN.md "Conversations"): the `?about=` param, day groups, where an item opens.
import { fromWallClock, localDate, wallClock } from '../../../../convex/lib/time.ts';

/** We are Felix and Leon to a venue ("Was kostet mitda?" shows the same two). */
export const TEAM = ['Felix', 'Leon'];

export const ABOUT_KINDS = ['event', 'deal', 'series', 'place', 'request'] as const;
/** The item a message is about. */
export type About = { kind: (typeof ABOUT_KINDS)[number]; id: string; title: string };

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v);

/** `?about=<kind>:<id>&title=…` (a form's "Frage dazu stellen") → the item, or undefined for anything malformed. Same limits as convex/threads.ts. */
export function parseAbout(about: unknown, title: unknown): About | undefined {
  const a = one(about);
  const name = one(title);
  if (typeof a !== 'string' || typeof name !== 'string') return undefined;
  const at = a.indexOf(':');
  const kind = a.slice(0, at) as About['kind'];
  const id = a.slice(at + 1);
  if (at < 1 || !ABOUT_KINDS.includes(kind) || !/^[\w-]{1,64}$/.test(id) || !name.trim()) return undefined;
  return { kind, id, title: name.trim().slice(0, 200) };
}

/** Messages (oldest first) grouped by their calendar day in `tz`, for the day separators. */
export function byDay<T extends { _creationTime: number }>(items: readonly T[], tz: string) {
  const days: { day: string; items: T[] }[] = [];
  for (const m of items) {
    const day = localDate(m._creationTime, tz);
    if (days.at(-1)?.day === day) days.at(-1)!.items.push(m);
    else days.push({ day, items: [m] });
  }
  return days;
}

/** 'today' / 'yesterday' for a day of `byDay` seen at `now`, else null (show the date). */
export function dayName(day: string, now: number, tz: string): 'today' | 'yesterday' | null {
  if (day === localDate(now, tz)) return 'today';
  const w = wallClock(now, tz);
  return day === localDate(fromWallClock(w.y, w.m, w.d - 1, 12, tz), tz) ? 'yesterday' : null;
}

/** Every message seen so far, once each, oldest first: live first page, older pages and what scrolled out of the first. */
export function mergeMessages<T extends { _id: string; _creationTime: number }>(...lists: readonly (readonly T[])[]) {
  const all = new Map<string, T>();
  for (const list of lists) for (const m of list) all.set(m._id, m);
  return [...all.values()].sort((a, b) => a._creationTime - b._creationTime);
}

/**
 * Where an attached item opens. Venue side (`org` = its id): the item's own form, a request the join page.
 * Admin side: the admin place form, a request the inbox, anything else the venue's form (admins may act as the venue);
 * null when that needs a venue and there is none.
 */
export function aboutPath(a: { kind: string; id: string }, side: { admin: boolean; org?: string }): string | null {
  if (a.kind === 'request') return side.admin ? '/manage/admin/inbox' : '/manage/join';
  if (side.admin && a.kind === 'place') return `/manage/admin/place/${a.id}`;
  return side.org ? `/manage/${side.org}/${a.kind}/${a.id}` : null;
}

/** Links and mail addresses in a plain text, for `split` (every second part is one). The mark that ends a sentence is not part of the link before it. */
export const URL_RE = /(https?:\/\/[^\s<>"')\]]*[^\s<>"')\].,;:!?]|www\.[^\s<>"')\]]*[^\s<>"')\].,;:!?]|[\w.+-]+@[\w-]+\.[\w.-]*[\w-])/g;

const RUN_GAP = 5 * 60_000; // a pause longer than this starts a new run, with its own time

/**
 * Messages of one day (oldest first) in runs: what one person wrote in a row, close together, reads as one block with one
 * name, one picture and one time. A system line and a mail (a letter) always stand alone.
 */
export function runs<T extends { _creationTime: number; from: string; via: string; author?: string }>(items: readonly T[]) {
  const out: T[][] = [];
  for (const m of items) {
    const run = out.at(-1);
    const last = run?.at(-1);
    const joins = last && m.from !== 'system' && m.via !== 'mail' && last.via !== 'mail' && last.from === m.from && last.author === m.author && m._creationTime - last._creationTime <= RUN_GAP;
    if (joins) run!.push(m);
    else out.push([m]);
  }
  return out;
}
