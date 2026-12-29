// Which rows Entdecken's page has, and in what order (docs/tech/RANKING.md "What the user sees"). Pure: data in, rows out.
import type { FunctionReturnType } from 'convex/server';

import type { api } from '../../../convex/_generated/api';
import { dealFor } from '../../../convex/lib/age.ts';
import { isLate, openRank } from '../../../convex/lib/hours.ts';
import { frontOf, LESS, type Ranked, type Reason, type Viewer } from '../../../convex/lib/rank.ts';
import { endingSoon } from '../../../convex/lib/span.ts';
import { wallClock, type FeedRange } from '../../../convex/lib/time.ts';
import type { GuideCardData } from '../../components/guide';
import type { LinkCardData } from '../../components/link-card';
import { frontRails, mix, RAIL_MIN } from '../../utils/rails.ts';
import type { FeedItem, FeedPlace } from './event-card';

/** Most cards a rail shows: it is a plain row, not a virtualized list. With "Orte" picked the places become rows and all show. */
export const RAIL_MAX = 12;
/** How many places one step of the list loads: the rails and a quiet day's rows need the first, "Alle Places" asks for more as it is scrolled. */
export const PLACE_PAGE = 30;
// On a night without events: the best places, not a directory; "Alle Orte" ends the list.
const PLACES_LIST = 10;

/** A long run (an exhibition) on one of its many days, not its opening: a row of the day (`feed.list` with `long`). */
export const everyDay = (x: FeedItem) => x.longUntil != null && (x.endsAt != null || x.runsUntil != null);
/**
 * What may be a card of a rail, a pick or the lead: every event, but a long run only in its last 14 days
 * (`endingSoon`), where its card says "Nur noch bis 20.12." (`PickCard`). Otherwise it would fill the rails for months.
 */
export const inRail = (x: FeedItem, now: number) => !everyDay(x) || endingSoon(x.longUntil, now);

/** The page, top to bottom. Everything is a row of one list, so the timeline (every event of the day) stays virtualized. */
export type Row =
  | { type: 'context' }
  /** The announcement: a row of its own, so the list closes its gap when it is closed, as it does for the age card. */
  | { type: 'news' }
  /** `item` null: the Wochenend-Drop leads. */
  | { type: 'lead'; item: FeedItem | null }
  | { type: 'picks'; items: { item: FeedItem | FeedPlace; reason: Reason | undefined }[]; askAge: boolean }
  | { type: 'age' }
  /** "Mit Gruppen-Deal": the day's events with a deal, and the Places that have one that day without an event. */
  | { type: 'deals'; items: (FeedItem | FeedPlace)[] }
  /** "Kostenlos heute". */
  | { type: 'free'; items: FeedItem[] }
  /** "Im Kino": the cinemas' films of the day (src/screens/kino/rail.tsx; it draws nothing on a day without any). */
  | { type: 'kino' }
  /** Nothing on in this range: one line saying so, and when the next thing is. `shut`: at night, with nothing open either; `soon`: tomorrow's rail follows. */
  | { type: 'note'; shut: boolean; soon: boolean }
  /** Tomorrow's events, on a night with none. */
  | { type: 'soon'; items: FeedItem[] }
  /** "Bald": beyond the day strip (`feed.soon`). */
  | { type: 'later'; items: FeedItem[] }
  /** "Von der Redaktion": the house's curated lists (docs/tech/GUIDES.md), under the day and above "Bald". */
  | { type: 'guides'; items: GuideCardData[] }
  | { type: 'surprise' }
  // Under the evening's rows: "Nichts dabei?" leads into an invitation of one's own (docs/tech/INVITATIONS.md).
  | { type: 'gather' }
  /** "Von Leuten": people's invitations we said yes to showing (docs/tech/INVITATIONS.md "In mitda zeigen"). */
  | { type: 'open'; items: FunctionReturnType<typeof api.gatherings.open> }
  /** "Aus Chemnitz": press and posts admins put in the feed (docs/tech/LINKS.md). */
  | { type: 'links'; items: LinkCardData[] }
  /** `places`: the heading of the places, which offers "In der Nähe". */
  | { type: 'header'; title: string; places?: boolean }
  | { type: 'group'; title: string }
  | { type: 'row'; item: FeedItem | FeedPlace }
  /** The desk's list column: the rows that follow each other, as the compact rows of one card. */
  | { type: 'set'; items: (FeedItem | FeedPlace)[] }
  | { type: 'places'; items: FeedPlace[] }
  /** The end of a capped places list: all of them ("Orte" picked). */
  | { type: 'more' }
  | { type: 'empty' };

/** The desk: rows that follow each other become one card of compact rows. */
export const fold = (rows: Row[]) =>
  rows.reduce<Row[]>((out, row) => {
    const last = out.at(-1);
    if (row.type === 'row' && last?.type === 'set') last.items.push(row.item);
    else out.push(row.type === 'row' ? { type: 'set', items: [row.item] } : row);
    return out;
  }, []);

type Input = {
  range: FeedRange;
  now: number;
  /** The region's time zone. */
  tz: string;
  kind: 'all' | 'events' | 'places';
  dealsOnly: boolean;
  freeOnly: boolean;
  events: FeedItem[] | undefined;
  places: FeedPlace[] | undefined;
  /** Tomorrow's events, on a night with none. */
  next: FeedItem[] | undefined;
  /** Beyond the day strip (`feed.soon`). */
  later: FeedItem[] | undefined;
  guides: GuideCardData[] | undefined;
  links: LinkCardData[] | undefined;
  open: FunctionReturnType<typeof api.gatherings.open> | undefined;
  /** Films in the cinemas that day. */
  films: number;
  hasDrop: boolean;
  showNews: boolean;
  askAge: boolean;
  desk: boolean;
  age: number | undefined;
  knowsTaste: boolean;
  scores: ReadonlyMap<string, Ranked>;
  less: Viewer['less'];
  /** The two headings and the timeline's groups in words, so nothing here needs the language. */
  placesTitle: string;
  timelineTitle: string;
  groupOf: (startsAt: number) => string;
};

/** `openRank` of a Place at `now`: 0 and 1 open or opening later, 2 hours unknown, more is closed. */
const rankAt = ({ now, tz }: Input) => {
  const at = wallClock(now, tz);
  return (x: FeedPlace) => openRank(x.hours, at, x.setting === 'outdoor');
};

/**
 * What suits the viewer first (docs/tech/RANKING.md "Places"), within what works now: open first, closed last (as
 * the server ranks them). The score holds the way there (`nearness`) and the rain. A muted Place goes down.
 * Page by page, as the server ranked them: a page that loads later ("Alle Places") never reorders the ones above it.
 */
function placesInOrder(input: Input) {
  const { scores, less } = input;
  const all = input.places ?? [];
  const rankOf = rankAt(input);
  const fit = (x: FeedPlace) => (scores.get(x._id)?.score ?? 1) * (less?.places.includes(x._id) ? LESS : 1);
  return Array.from({ length: Math.ceil(all.length / PLACE_PAGE) }, (_, i) => all.slice(i * PLACE_PAGE, (i + 1) * PLACE_PAGE)).flatMap((page) =>
    [...page].sort((a, b) => rankOf(a) - rankOf(b) || fit(b) - fit(a)),
  );
}

/** What may stand on "Mit Gruppen-Deal". With the filter on, every card has a deal: the rail would repeat the list. */
function dealsOf({ kind, dealsOnly, age }: Input, e: FeedItem[], p: FeedPlace[]) {
  const hasDeal = (x: FeedItem | FeedPlace) => !!(x.deal && dealFor(x.deal, age)?.deal.firstTier);
  const events = dealsOnly ? [] : e.filter((x) => !everyDay(x) && hasDeal(x));
  // A bar with a deal that day and no event (the weak-night deal). Not one whose event carries the deal already,
  // and not with "Places" picked: there they are the rows.
  const withEvent = new Set<string | undefined>(events.map((x) => x.place?._id));
  return { events, places: dealsOnly || kind === 'places' ? [] : p.filter((x) => hasDeal(x) && !withEvent.has(x._id)) };
}

/** "Bald": an exhibition only in its last two weeks ("Nur noch bis …"), as on every rail. */
function laterRail({ later, now }: Input): Row[] {
  const items = (later ?? []).filter((x) => inRail(x, now));
  return items.length >= RAIL_MIN ? [{ type: 'later', items }] : [];
}
const guideRail = ({ guides }: Input): Row[] => (guides?.length ? [{ type: 'guides', items: guides.slice(0, RAIL_MAX) }] : []);

/** The page's rows, once everything it waits for is there. */
export function feedRows(input: Input): Row[] {
  const e = input.events ?? [];
  const p = placesInOrder(input);
  const dropLead: Row[] = input.hasDrop ? [{ type: 'lead', item: null }] : [];
  if (e.length === 0 && p.length === 0) return [...dropLead, { type: 'empty' }];
  // One poster at a time: the announcement waits for the welcome card to go.
  const top: Row[] = [...(input.showNews ? [{ type: 'news' } as const] : []), { type: 'context' }, ...dropLead];
  return [...top, ...(e.length === 0 && input.kind !== 'places' ? quietDay(input, p) : fullDay(input, e, p))];
}

/**
 * Nothing on (late, or a quiet day): the note says "these places work anyway", so the places follow it, the deals
 * first. "Bald" rises to just under the note. Then tomorrow, the age question, Überrasch mich and the links.
 */
function quietDay(input: Input, p: FeedPlace[]): Row[] {
  const { range, now, tz, next, films, dealsOnly, freeOnly, askAge, links, placesTitle } = input;
  const rankOf = rankAt(input);
  const placeDeals = dealsOf(input, [], p).places.slice(0, RAIL_MAX);
  const dealRail = placeDeals.length >= RAIL_MIN;
  // Nothing twice: a place on the deal rail is not a row again.
  const rest = dealRail ? p.filter((x) => !placeDeals.includes(x)) : p;
  // At night only what is open now, still opens, or never told us its hours: "gehen trotzdem" is not true of the
  // rest (closed until the morning, parks). Nothing open at all: tomorrow comes up instead.
  const late = range === 'tonight' && isLate(wallClock(now, tz));
  const shut = late && !p.some((x) => rankOf(x) < 2);
  const works = shut ? [] : late ? rest.filter((x) => rankOf(x) <= 2) : rest;
  const soon = (next ?? []).filter((x) => inRail(x, now)).slice(0, RAIL_MAX);
  const soonRail: Row[] = soon.length ? [{ type: 'soon', items: soon }] : [];
  const list: Row[] = [{ type: 'note', shut, soon: soon.length > 0 }, ...(shut ? soonRail : [])];
  // Films still count on a night without events (their rail shows tomorrow's once tonight's are over).
  if (films > 0 && !dealsOnly && !freeOnly) list.push({ type: 'kino' });
  list.push(...laterRail(input), ...guideRail(input));
  if (dealRail) list.push({ type: 'deals', items: placeDeals });
  if (works.length > 0) list.push({ type: 'header', title: placesTitle, places: true });
  for (const place of works.slice(0, PLACES_LIST)) list.push({ type: 'row', item: place });
  if (rest.length > Math.min(works.length, PLACES_LIST)) list.push({ type: 'more' });
  if (!shut) list.push(...soonRail);
  if (askAge) list.push({ type: 'age' });
  list.push({ type: 'surprise' });
  // An admin switched each link on: one is enough for the rail.
  if (links?.length) list.push({ type: 'links', items: links });
  return list;
}

/** A day with events, or "Places" picked. */
function fullDay(input: Input, e: FeedItem[], p: FeedPlace[]): Row[] {
  const { range, kind, dealsOnly, freeOnly, films, hasDrop, askAge, desk, knowsTaste, scores, links, open, placesTitle, timelineTitle, groupOf } = input;
  const today = range === 'tonight';
  const rankOf = rankAt(input);
  const list: Row[] = [];
  // A long run is a row of the day, not a poster: it would fill the rails for months. On "Heute" a Place that is
  // open or opens later, not one about to close.
  const pickable = kind === 'places' ? [] : p.filter((x) => !today || rankOf(x) <= 1);
  const { top, picks } = frontOf<FeedItem, FeedPlace>(e.filter((x) => !everyDay(x)), pickable, (id) => scores.get(id), { lead: !hasDrop, explore: knowsTaste, placeOf: (x) => ('title' in x ? x.place?._id : x._id) });
  // With the age card "Für dich" is a rail from one pick on.
  const shownPicks = picks.length > 0 && picks.length + (askAge ? 1 : 0) >= RAIL_MIN ? picks : [];
  const deals = dealsOf(input, e, p);
  // Nothing twice across the lead and the rails, and at most three rails above the day (`frontRails`).
  const rails = frontRails({
    taken: [top?._id, ...shownPicks.map((x) => x.item._id)],
    picks: shownPicks.length,
    deals: mix(deals.places, deals.events),
    // "Kostenlos heute": only on "Heute", only what was entered as free, and not while the filter says so already.
    free: today && !freeOnly ? e.filter((x) => x.isFree && !everyDay(x)) : [],
    crowded: !!links?.length,
    max: RAIL_MAX,
  });
  // The desk has no poster: the top pick leads the picks' rows.
  const front = desk && top ? [{ item: top, reason: scores.get(top._id)?.reason }, ...shownPicks] : shownPicks;
  if (top && !desk) list.push({ type: 'lead', item: top });
  if (front.length > 0) list.push({ type: 'picks', items: front, askAge });
  // No rail to end: the age question stands on its own.
  else if (askAge) list.push({ type: 'age' });
  if (rails.deals.length > 0) list.push({ type: 'deals', items: rails.deals });
  if (rails.free.length > 0) list.push({ type: 'free', items: rails.free });
  if (films > 0 && !dealsOnly && !freeOnly && kind !== 'places') list.push({ type: 'kino' });
  list.push({ type: 'surprise' });
  if (links?.length) list.push({ type: 'links', items: links });
  if (e.length > 0) {
    list.push({ type: 'header', title: timelineTitle });
    let group = '';
    for (const event of e) {
      const g = groupOf(event.startsAt);
      if (g !== group) list.push({ type: 'group', title: (group = g) });
      list.push({ type: 'row', item: event });
    }
  }
  if (open?.length) list.push({ type: 'open', items: open });
  // Who read the whole evening and found nothing: start something yourself.
  if (e.length > 0) list.push({ type: 'gather' });
  list.push(...guideRail(input), ...laterRail(input));
  // A place on the deal rail is not on the places' rail again.
  const rest = p.filter((x) => !rails.deals.includes(x) && !shownPicks.some((pick) => pick.item === x));
  if (p.length > 0 && kind === 'places') {
    // Only places asked for: they are the list, as rows.
    list.push({ type: 'header', title: placesTitle, places: true });
    for (const place of p) list.push({ type: 'row', item: place });
  } else if (rest.length > 0) list.push({ type: 'places', items: rest.slice(0, RAIL_MAX) });
  return list;
}
