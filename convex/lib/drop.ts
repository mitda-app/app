// Pure logic for the Wochenend-Drop (convex/drop.ts). Limits: docs/tech/MANAGE.md.
import { ConvexError } from 'convex/values';

import { fromWallClock, wallClock } from './time.ts';

export type DropItem = { kind: 'event' | 'place'; id: string; blurb: string };
export type DropInput = { title: string; intro?: string; items: DropItem[]; publishAt: number };

export const MAX_ITEMS = 7;
/** How long the app shows a published drop. */
export const DROP_TTL_MS = 7 * 24 * 60 * 60_000;

/** The next Thursday 17:00 in `tz`, strictly after `now`. */
export function nextSlot(now: number, tz: string) {
  const w = wallClock(now, tz);
  const days = (4 - w.weekday + 7) % 7;
  const slot = fromWallClock(w.y, w.m, w.d + days, 17, tz);
  return slot > now ? slot : fromWallClock(w.y, w.m, w.d + days + 7, 17, tz);
}

/** Checked drop fields; throws a ConvexError code. `intro` is always present (undefined = unset), so a patch clears it. */
export function checkDrop(d: DropInput) {
  const title = d.title.trim().replace(/\s+/g, ' ');
  if (title.length < 1 || title.length > 80) throw new ConvexError('bad title');
  const intro = d.intro?.trim() || undefined;
  if (intro && intro.length > 400) throw new ConvexError('bad intro');
  if (!Number.isSafeInteger(d.publishAt) || d.publishAt <= 0) throw new ConvexError('bad date');
  if (d.items.length < 1 || d.items.length > MAX_ITEMS) throw new ConvexError('bad items');
  const items = d.items.map((i) => ({ kind: i.kind, id: i.id, blurb: i.blurb.trim() }));
  if (items.some((i) => i.blurb.length > 200)) throw new ConvexError('bad blurb');
  if (new Set(items.map((i) => `${i.kind}:${i.id}`)).size !== items.length) throw new ConvexError('duplicate item');
  return { title, intro, items, publishAt: d.publishAt };
}

// shortcut: events without an end count as over 6 h after the start; store endsAt everywhere to drop the guess
const OPEN_END_MS = 6 * 60 * 60_000;
export function eventOver(event: { startsAt: number; endsAt?: number }, at: number) {
  return (event.endsAt ?? event.startsAt + OPEN_END_MS) <= at;
}
