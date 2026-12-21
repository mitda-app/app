// Einladungen (docs/tech/INVITATIONS.md): what a person starts themselves. Pure rules, shared by server and app.
import { ConvexError } from 'convex/values';

import { isEmail } from './loginCode.ts';
import { text } from './manage.ts';
import { checkPublicName } from './names.ts';
import { isOver, saneAt } from './plan.ts';
import { DAY } from './time.ts';

/** The event categories a person can pick: ours, without the kinds of place (bar, club, beer garden, café). */
export const GATHER_CATEGORIES = ['party', 'games', 'food', 'sport', 'music', 'film', 'play', 'park', 'quiz', 'museum', 'market', 'comedy'] as const;
export type GatherCategory = (typeof GATHER_CATEGORIES)[number];

export const ANSWERS = ['yes', 'maybe', 'no'] as const;
export type Answer = (typeof ANSWERS)[number];
export const isAnswer = (s: string): s is Answer => (ANSWERS as readonly string[]).includes(s);

/** How many answers one invitation takes: a party, not a festival. */
export const MAX_REPLIES = 60;
/** A private address is deleted this long after the start; the invitation itself goes with the plans (`PLAN_KEEP_MS`). */
export const ADDRESS_KEEP_MS = 2 * DAY;

export type WhereIn = { kind: 'place'; placeId: string } | { kind: 'spot'; label: string } | { kind: 'home'; address: string };

export const checkTitle = (raw: string) => checkPublicName(text(raw, 2, 60, 'title 2–60 chars'));
export const checkNote = (raw: string | undefined) => (raw?.trim() ? checkPublicName(text(raw, 1, 200, 'note max 200 chars')) : undefined);
export function checkCategory(raw: string): GatherCategory {
  if (!(GATHER_CATEGORIES as readonly string[]).includes(raw)) throw new ConvexError('unknown category');
  return raw as GatherCategory;
}
/** Start and optional end: not past, at most 90 days ahead (`saneAt`), the end after the start and within two days of it. */
export function checkTimes(startsAt: number, endsAt: number | undefined, now: number) {
  if (!saneAt(startsAt, now)) throw new ConvexError('bad time');
  if (endsAt !== undefined && !(endsAt > startsAt && endsAt <= startsAt + 2 * DAY)) throw new ConvexError('bad time');
  return { startsAt, endsAt };
}
/** A spot's or a home's words, trimmed and bounded. A place is checked against the database by the caller. */
export function checkWhere(where: WhereIn): WhereIn {
  if (where.kind === 'spot') return { kind: 'spot', label: checkPublicName(text(where.label, 2, 80, 'where 2–80 chars')) };
  // An address is private and holds a street: the name check's "no contact" rule would refuse it.
  if (where.kind === 'home') return { kind: 'home', address: text(where.address, 5, 120, 'address 5–120 chars') };
  return where;
}

type Reply = { guestToken: string; displayName: string; answer: Answer };

/** Names per answer, in the order they came. `going` counts the host too: the group a deal would see. */
export function replyTally(replies: readonly Reply[]) {
  const names = (answer: Answer) => replies.filter((r) => r.answer === answer).map((r) => r.displayName);
  const yes = names('yes');
  return { yes, maybe: names('maybe'), no: names('no'), going: yes.length + 1 };
}

/**
 * What a viewer may read (owner, 2026-12-14): the host everything; a guest who said yes the address and the names;
 * everyone else neither. A guest the host took out is back to knowing nothing.
 */
export function sees(viewer: { mine: boolean; answer: Answer | null; removed: boolean }) {
  const inside = viewer.mine || (viewer.answer === 'yes' && !viewer.removed);
  return { address: inside, names: inside };
}

/** Open for answers: not cancelled and its start not long past (`isOver`, as a plan's evening). */
export const takesReplies = (g: { status: string; startsAt: number }, now: number) => g.status === 'open' && !isOver(g.startsAt, now);

export type Publish = 'asked' | 'public' | 'declined';
/** We need this long to look at a request: nothing that starts sooner can ask to be shown (docs/tech/INVITATIONS.md). */
export const PUBLISH_LEAD_MS = 2 * DAY;
/** Strangers at a home: fewer than an invitation by link takes. */
export const HOME_SEATS = 30;

export type RequestIn = { district?: string; maxGuests: number; adultsOnly: boolean; homeConsent?: boolean; hostAdult: boolean; contact: { name: string; email: string; phone?: string } };
/**
 * "In Entdecken zeigen": what the host hands us with the request, checked. The host is of age and says so; at a home
 * they name the part of town (the listing's place) and agree that whoever says yes reads the address. The contact is
 * ours alone. Returns what is stored.
 */
export function checkRequest(r: RequestIn, home: boolean, now: number) {
  if (!r.hostAdult) throw new ConvexError('adults only');
  if (home && !r.homeConsent) throw new ConvexError('no consent');
  if (!Number.isInteger(r.maxGuests) || r.maxGuests < 2 || r.maxGuests > (home ? HOME_SEATS : MAX_REPLIES)) throw new ConvexError('bad seats');
  const email = r.contact.email.trim();
  if (!isEmail(email)) throw new ConvexError('bad email');
  const phone = r.contact.phone?.trim();
  return {
    district: home ? checkPublicName(text(r.district ?? '', 2, 40, 'district 2–40 chars')) : undefined,
    maxGuests: r.maxGuests,
    adultsOnly: r.adultsOnly,
    homeConsentAt: home ? now : undefined,
    contact: { name: text(r.contact.name, 2, 60, 'name 2–60 chars'), email, phone: phone ? text(phone, 5, 30, 'phone 5–30 chars') : undefined },
  };
}
/** A public listing needs words a stranger can decide by. */
export const checkDescription = (raw: string) => checkPublicName(text(raw, 20, 200, 'description 20–200 chars'));
/**
 * Where "In mitda zeigen" stands after the host's change. `ask` true: asked for (what is public stays public, a no can
 * be asked again); false: taken back. `rewritten`: the words or the place changed, so what we looked at is not what
 * stands there any more and a public one waits for us again.
 */
export function publishAfter(now: Publish | undefined, ask: boolean | undefined, rewritten: boolean): Publish | undefined {
  if (ask === false) return undefined;
  if (ask === true) return now === 'public' && !rewritten ? 'public' : 'asked';
  return now === 'public' && rewritten ? 'asked' : now;
}

/** A change the people who said yes or maybe must hear of: the start moved by 30 minutes or more, or the place changed. */
export const isNews = (before: { startsAt: number; where: string }, after: { startsAt: number; where: string }) =>
  Math.abs(before.startsAt - after.startsAt) >= 30 * 60_000 || before.where !== after.where;
