// The announcement builder's draft (announcements.tsx): what a new one starts from, time as choices instead of dates,
// and the fields a save sends. Pure (docs/tech/ANNOUNCEMENTS.md "Builder").
import type { Art, Audience, COUNT_STYLES, Texts } from '@convex/lib/announce';
// Not from convex/lib/time: this file runs under node's test runner, which knows no path alias for values.
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

type Style = (typeof COUNT_STYLES)[number];
export type StartMode = 'now' | 'tonight' | 'tomorrow' | 'date';
export type EndMode = 'count' | 'day' | 'week' | 'date';
type Words = { title: string; body: string; button: string; url: string };

export type Draft = Words & {
  audience: Audience;
  /** '' = every region. */
  citySlug: string;
  minVersion: string;
  belowVersion: string;
  /** '' = with or without an account. */
  account: '' | 'yes' | 'no';
  art: string;
  counts: boolean;
  to: number;
  style: Style;
  after: Words;
  start: { mode: StartMode; at: number };
  end: { mode: EndMode; at: number };
  closable: boolean;
  push: boolean;
};

/** What "Neue Ankündigung" offers: each sets the drawing, the audience, the countdown and whether it can be closed. */
export const TEMPLATES = [
  { key: 'fest', art: 'clock', audience: 'guests', counts: true, closable: true, versioned: false },
  { key: 'news', art: 'crew', audience: 'guests', counts: false, closable: true, versioned: true },
  { key: 'notice', art: 'stop', audience: 'guests', counts: false, closable: false, versioned: false },
  { key: 'venues', art: 'shop', audience: 'venues', counts: false, closable: true, versioned: false },
] as const satisfies readonly { key: string; art: Art; audience: Audience; counts: boolean; closable: boolean; versioned: boolean }[];
export type Template = (typeof TEMPLATES)[number];

/** The pages a button can lead to, per audience. `~` stands for the venue (lib/announce.ts `VENUE_ROOT`). */
export const PAGES = {
  guests: [
    ['feed', '/'],
    ['map', '/map'],
    ['plans', '/plans'],
    ['drop', '/drop'],
    ['lists', '/lists'],
    ['surprise', '/surprise'],
    ['notifications', '/notifications'],
  ],
  venues: [
    ['today', '/manage/~'],
    ['costs', '/manage/~/costs'],
    ['messages', '/manage/~/messages'],
  ],
} as const;
export const pageOf = (url: string) => [...PAGES.guests, ...PAGES.venues].find(([, path]) => path === url)?.[0];

const NO_WORDS: Words = { title: '', body: '', button: '', url: '' };
const words = (t: Texts | undefined): Words => ({ title: t?.title ?? '', body: t?.body ?? '', button: t?.button ?? '', url: t?.url ?? '' });

/** Today 18:00 and tomorrow 09:00 on this device's clock (the admin sits in the region's time). */
export function startAt(mode: StartMode, now: number, at = now) {
  if (mode === 'date') return at;
  if (mode === 'now') return now;
  const d = new Date(now);
  return mode === 'tonight' ? d.setHours(18, 0, 0, 0) : new Date(d.setDate(d.getDate() + 1)).setHours(9, 0, 0, 0);
}
/** "Heute, 18 Uhr" is only a choice while it is still ahead. */
export const startModes = (now: number): StartMode[] => ['now', ...(startAt('tonight', now) > now ? (['tonight'] as const) : []), 'tomorrow', 'date'];

/** When it ends: with the countdown, a day after it (or after the start, without one), a week after the start, or a date. */
export function endAt(end: Draft['end'], startsAt: number, to: number | undefined) {
  if (end.mode === 'count' && to !== undefined) return to;
  if (end.mode === 'week') return startsAt + 7 * DAY;
  if (end.mode === 'date') return end.at;
  return (to ?? startsAt) + DAY;
}
/** A stored end as the choice it was, so the chips of a saved announcement still say it in words. */
export const endModeOf = (endsAt: number, startsAt: number, to: number | undefined): EndMode =>
  to !== undefined && endsAt === to ? 'count' : endsAt === (to ?? startsAt) + DAY ? 'day' : endsAt === startsAt + 7 * DAY ? 'week' : 'date';
export const endModes = (counts: boolean): EndMode[] => (counts ? ['count', 'day', 'week', 'date'] : ['day', 'week', 'date']);

type Stored = Texts & {
  audience: Audience;
  citySlug: string | null;
  minVersion?: string;
  belowVersion?: string;
  account?: 'yes' | 'no';
  art: string;
  countdown?: { to: number; style: Style; after?: Texts };
  startsAt: number;
  endsAt: number;
  closable: boolean;
  push: boolean;
};

/** A saved announcement as a draft. */
export function draftOf(a: Stored): Draft {
  return {
    ...words(a),
    audience: a.audience,
    citySlug: a.citySlug ?? '',
    minVersion: a.minVersion ?? '',
    belowVersion: a.belowVersion ?? '',
    account: a.account ?? '',
    art: a.art,
    counts: !!a.countdown,
    to: a.countdown?.to ?? a.startsAt + 7 * DAY,
    style: a.countdown?.style ?? 'number',
    after: words(a.countdown?.after),
    start: { mode: 'date', at: a.startsAt },
    end: { mode: endModeOf(a.endsAt, a.startsAt, a.countdown?.to), at: a.endsAt },
    closable: a.closable,
    push: a.push,
  };
}

/** A new one from a template: for the admin's region, from now, a week to its countdown. `version`: this build's, for news about what is new in it. */
export function draftFrom(t: Template, now: number, citySlug: string, version: string | undefined): Draft {
  // On the hour: a countdown to "20:00", not to "19:43".
  const to = Math.ceil((now + 7 * DAY) / HOUR) * HOUR;
  return { ...NO_WORDS, audience: t.audience, citySlug, minVersion: t.versioned ? (version ?? '') : '', belowVersion: '', account: '', art: t.art, counts: t.counts, to, style: 'number', after: NO_WORDS, start: { mode: 'now', at: now }, end: { mode: t.counts ? 'day' : 'week', at: now + 7 * DAY }, closable: t.closable, push: false };
}

/** "Wie letztes Mal": an old one again, moved so it starts now; its lengths stay. The push is asked again. */
export function copyOf(a: Stored, now: number): Draft {
  const shift = now - a.startsAt;
  const d = draftOf(a);
  return { ...d, to: d.to + shift, start: { mode: 'now', at: now }, end: { ...d.end, at: d.end.at + shift }, push: false };
}

const clean = (s: string) => s.trim() || undefined;
const texts = (w: Words): Texts => ({ title: w.title, body: clean(w.body), button: clean(w.button), url: clean(w.url) });

/** What `save` gets (without id, region and status). The closing texts count once they have a title. */
export function fieldsOf(d: Draft, now: number) {
  const startsAt = startAt(d.start.mode, now, d.start.at);
  const countdown = d.counts ? { to: d.to, style: d.style, after: d.after.title.trim() ? texts(d.after) : undefined } : undefined;
  return { ...texts(d), audience: d.audience, art: d.art, minVersion: clean(d.minVersion), belowVersion: clean(d.belowVersion), account: d.audience === 'guests' && d.account ? d.account : undefined, countdown, startsAt, endsAt: endAt(d.end, startsAt, countdown?.to), closable: d.closable, push: d.push };
}
