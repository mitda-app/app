// The admin inbox's pure parts (docs/tech/ADMIN.md "Inbox"): the list without decided entries, which entry comes next,
// the keyboard map, and the time words of a row. Run: node --test src/screens/manage/admin/inbox/logic.test.ts
import { DAY, HOUR, MIN } from '../../../../../convex/lib/time.ts';

/** The lanes as the screen shows them: the server's, plus what the sources found and ask (composed on the client, ../index.tsx). */
// The server's `message` lane is not one: conversations have their own desk (../talk.tsx), with the open ones first.
export const VIEW_LANES = ['report', 'request', 'review', 'find', 'look', 'mail'] as const;
export type ViewLane = (typeof VIEW_LANES)[number];

/** What an entry is about: the list's filter chips, in their order (owner, 2026-12-27). Reports, requests and mails are a lane and a topic in one. */
export const TOPICS = ['event', 'place', 'deal', 'request', 'report', 'gathering', 'giveaway', 'source', 'mail'] as const;
export type Topic = (typeof TOPICS)[number];
export const isTopic = (view: string): view is Topic => TOPICS.some((x) => x === view);

/** What the list can show: a topic, everything, the new places with nothing missing (`complete`), or a lane (a link from "Heute" or Quellen; it has no chip of its own). */
export type InboxView = Topic | ViewLane | 'all' | 'complete';

/** The view an address names (`?lane=`); anything else is all of them. */
export const viewLane = (param: string | undefined): InboxView => (param === 'complete' ? param : ([...TOPICS, ...VIEW_LANES].find((l) => l === param) ?? 'all'));

/** Whether a view can show what the finds queries bring (questions, found places, categories, repairs). */
export const showsFinds = (view: InboxView) => ['all', 'complete', 'find', 'event', 'place', 'source'].includes(view);

/**
 * The main decision a swipe on a row stands for, where it needs no second look; null: open the entry.
 * `ask`: every question has its own answers. An event with gaps is approved in its tile, which names them and asks first.
 */
export function swipeOf(e: { lane: string; kind: string; card: object }): 'check' | 'seen' | 'awareness' | 'approve' | null {
  if (e.kind === 'ask' || e.kind === 'category' || e.kind === 'repair') return null;
  if (e.kind === 'foundPlace') return 'check';
  const item = e.kind === 'event' || e.kind === 'deal' || e.kind === 'series';
  if (e.lane === 'look') return item || e.kind === 'place' ? 'seen' : null;
  if (e.lane !== 'review') return null;
  // Something flagged: its card says what first.
  if (flagOf(e)) return null;
  if (e.kind === 'awareness') return 'awareness';
  if (e.kind === 'event' && lacks(e.card as Parameters<typeof lacks>[0]).length > 0) return null;
  // The gate or "Lohnt sich das?" doubts it: its card says why first.
  if (doubtOf(e)) return null;
  // Several dates: the card shows which go live (one may be taken out first).
  if (e.kind === 'event' && 'dates' in e.card && (e.card.dates as unknown[]).length > 1) return null;
  return item || e.kind === 'placeChange' ? 'approve' : null;
}

/** What "Mehrere freigeben" may take: approved with a swipe, and no new name or address of a Place (an identity check, never in passing). */
export const bulkable = (e: { lane: string; kind: string; card: object }) => swipeOf(e) === 'approve' && e.kind !== 'placeChange';

// Entered by a venue or by us; anything else was read from a source (docs/tech/FINDS.md).
const OWN_SOURCES = ['organizer', 'manual', 'sample'];
type Laned = { lane: string; kind: string; card: object };

/** What the gate has against a waiting found event (convex/lib/judge.ts `DOUBTS`), or "Lohnt sich das?" against what someone sent us (convex/lib/worth.ts), or null. */
export const doubtOf = (e: { card: object }) => {
  const { gate, worth } = e.card as { gate?: { doubt?: string | null } | null; worth?: { doubt?: string | null } | null };
  return gate?.doubt ?? worth?.doubt ?? null;
};

/** What the moderation has against an entry, the worst first (convex/lib/moderation.ts `FLAGS`), or null. */
export const flagOf = (e: { card: object }) => (e.card as { look?: { kinds: readonly string[] } | null }).look?.kinds[0] ?? null;

/** A waiting event a source found: nobody sent it, so it is discarded, not returned, and it sits in the Funde lane. */
export const isFound = (e: Laned) => e.kind === 'event' && e.lane === 'review' && 'source' in e.card && !OWN_SOURCES.includes(String(e.card.source));
export const laneOf = (e: Laned) => (isFound(e) ? 'find' : e.lane) as ViewLane;

/** The one topic an entry is under. */
export function topicOf(e: Laned): Topic {
  const card = e.card as { kind?: string; of?: string };
  switch (e.kind) {
    case 'event':
    case 'series':
    case 'category':
      return 'event';
    case 'place':
    case 'placeChange':
    case 'page':
    case 'foundPlace':
      return 'place';
    case 'deal':
    case 'gathering':
    case 'giveaway':
      return e.kind;
    case 'repair':
      return 'source';
    // A question, a sign or a flagged text belongs to the thing it is about.
    case 'ask':
    case 'awareness':
      return card.kind === 'place' ? 'place' : 'event';
    case 'moderation':
      return card.of === 'place' || card.of === 'deal' ? card.of : 'event';
    default:
      return e.lane as 'report' | 'request' | 'mail';
  }
}

export type Origin = { key: 'venue' | 'manual' | 'sample' | 'form' | 'person' | 'maps' | 'osm' | 'found' | 'ours'; source?: string };

/**
 * Where an entry comes from (owner, 2026-12-21): a Place entered it itself, we made it by hand, someone filled in a
 * form, or a source was read, and which one. null: its kind says it already (a report, a mail).
 */
export function originOf(e: Laned): Origin | null {
  const card = e.card as { source?: unknown };
  switch (e.kind) {
    case 'event': {
      const source = String(card.source ?? 'organizer');
      return source === 'organizer' ? { key: 'venue' } : source === 'manual' || source === 'sample' ? { key: source } : { key: 'found', source };
    }
    case 'deal':
    case 'series':
    case 'place':
    case 'placeChange':
    case 'page':
    case 'awareness':
    case 'giveaway':
    case 'moderation':
      return { key: 'venue' };
    case 'join':
    case 'claim':
      return { key: 'form' };
    case 'gathering':
      return { key: 'person' };
    case 'foundPlace':
      return { key: 'osm' };
    case 'category':
      return { key: 'found', source: String((card as { event?: { source?: string } }).event?.source ?? '') };
    case 'ask': {
      // No source: two entries of ours that look like one.
      const s = card.source as { name: string; kind?: string } | null | undefined;
      return !s ? { key: 'ours' } : s.kind === 'maps' || s.kind === 'osm' ? { key: s.kind } : { key: 'found', source: s.name };
    }
    default:
      return null;
  }
}

/** The server's counts as the screen's: found events leave `review` for `find`, with the sources' questions and found places. */
export function viewCounts(counts: Record<string, number>, foundEvents: number, asks: number, places: number) {
  return { ...Object.fromEntries(VIEW_LANES.map((l) => [l, counts[l] ?? 0])), review: Math.max(0, (counts.review ?? 0) - foundEvents), find: foundEvents + asks + places } as Record<ViewLane, number>;
}

/** What the feed would show a hole for, read off the row's own data (the open tile knows every fact). */
export function lacks(e: { placeId: unknown; categories: readonly unknown[]; isFree: boolean; priceMin: number | null; image: unknown }) {
  return ([!e.placeId && 'place', e.categories.length === 0 && 'categories', !e.isFree && e.priceMin === null && 'price', !e.image && 'picture'] as const).filter((x) => x !== false);
}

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

export type KeyAction = 'next' | 'prev' | 'approve' | 'return' | 'edit' | 'seen' | 'first' | 'second' | 'help';
const KEYS: Record<string, KeyAction> = { j: 'next', k: 'prev', a: 'approve', r: 'return', e: 'edit', s: 'seen', 1: 'first', 2: 'second', '?': 'help' };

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

/** An address as a line has room for it: "kulturhaus.de/programm"; beside another of the same host (`beside`) only what differs, "…/veranstaltungen". */
export function shortUrl(url: string, beside?: string) {
  const bare = (u: string) => u.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  const [host] = bare(url).split('/');
  return beside && bare(beside).split('/')[0] === host ? `…${bare(url).slice(host.length) || '/'}` : bare(url);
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

/** `text` in pieces, the marked ones apart, for a flagged text's card (here, not in convex/lib/moderation.ts: that one brings the model's SDK). Longer marks win over ones inside them. */
export function marked(text: string, marks: readonly string[]): { text: string; mark: boolean }[] {
  const list = marks.filter((m) => m && text.includes(m)).sort((a, b) => b.length - a.length);
  if (list.length === 0) return [{ text, mark: false }];
  const re = new RegExp(`(${list.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`);
  return text.split(re).flatMap((piece, i) => (piece ? [{ text: piece, mark: i % 2 === 1 }] : []));
}
