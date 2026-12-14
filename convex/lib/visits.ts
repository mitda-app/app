// "Wie war's?" (docs/tech/VISITS.md): what counts as a sign that someone was somewhere, which night it belongs to, and
// which of them are asked about. Pure: no server imports.
import { v } from 'convex/values';

import { metersTo, type LatLng, type Site } from '../../src/utils/near.ts';
import { owns } from './plan.ts';
import { addDays } from './series.ts';
import { endOf, fromWallClock, HOUR, localDate, nightOf } from './time.ts';

/**
 * Why we think someone was there, strongest first: a deal activated at the venue, the phone was there, a round, a fixed
 * plan, a Heimweg reminder, a calendar entry, a save. No proof needed: any one of them gives the card. `away` is the
 * phone being clearly elsewhere while it ran: it outranks every guess below it and takes the card away.
 */
export const HINTS = ['redeem', 'near', 'away', 'round', 'plan', 'home', 'calendar', 'saved'] as const;
export type Hint = (typeof HINTS)[number];
export const hintV = v.union(...HINTS.map((h) => v.literal(h)));

/** The four answers. `absent` = "War nicht da" (and "Fand nicht statt", which also files a report). */
export const RATINGS = ['super', 'okay', 'no', 'absent'] as const;
export type Rating = (typeof RATINGS)[number];
export const ratingV = v.union(...RATINGS.map((r) => v.literal(r)));

export const KEEP_DAYS = 7; // a card nobody answers goes after a week
export const MAX_CARDS = 3;
export const NEAR_M = 200;
/** Farther than this from the place (its edge, for a big site) is clearly not there. */
export const AWAY_M = 2000;
/** City-local hours of the morning job: at 05:00 it reads what the night leaves behind (Heimweg reminders go from 06:00), at 11:00 again, then asks. */
export const COLLECT_HOURS: readonly number[] = [5, 11];
export const PUSH_HOUR = 11;

/** The hints that show the person was there. The others are interest: their card first asks "Warst du dabei?". */
export const sure = (hint: Hint) => hint === 'redeem' || hint === 'near';
/** Only a sure hint gives the morning push: a wrong guess should not wake anyone. */
export const pushes = sure;
/** A row that gives a card: `away` never does. */
export const asks = (hint: Hint) => hint !== 'away';

const rank = (hint: Hint) => HINTS.indexOf(hint);
export const stronger = (a: Hint, b: Hint) => (rank(a) <= rank(b) ? a : b);

type Thing = { eventId?: string | null; placeId?: string | null };
/** What a visit is about: the event, or the place itself when there was none. */
export const thingKey = (t: Thing) => t.eventId ?? t.placeId ?? '';

/** The night the morning job is about: the one about to end at 05:00, the one that ended at 11:00 (both: yesterday's date). */
export const jobNight = (now: number, tz: string) => addDays(localDate(now, tz), -1);

/** [from, to) of a night: 06:00 of its date to 06:00 of the next (as `feedWindow`). */
export function nightBounds(day: string, tz: string): [number, number] {
  const [y, m, d] = day.split('-').map(Number);
  return [fromWallClock(y, m, d, 6, tz), fromWallClock(y, m, d + 1, 6, tz)];
}

/** A night can be asked about once it is over, for KEEP_DAYS days. */
export function askable(day: string, now: number, tz: string) {
  const tonight = nightOf(now, tz);
  return day < tonight && day >= addDays(tonight, -KEEP_DAYS);
}

export const isYesterday = (day: string, now: number, tz: string) => day === addDays(nightOf(now, tz), -1);

/** One entry per key: the one with the strongest hint (the first of equals). */
export function dedupe<T extends { hint: Hint }>(list: readonly T[], keyOf: (x: T) => string): T[] {
  const best = new Map<string, T>();
  for (const x of list) {
    const have = best.get(keyOf(x));
    if (!have || rank(x.hint) < rank(have.hint)) best.set(keyOf(x), x);
  }
  return [...best.values()];
}

/** The order of the cards: surest first, then the newest night. The key last, so the order never flips between two reads. */
export const byEvidence = <T extends Thing & { hint: Hint; day: string }>(a: T, b: T) =>
  rank(a.hint) - rank(b.hint) || b.day.localeCompare(a.day) || thingKey(a).localeCompare(thingKey(b));

/** The cards to show: one per thing and night, surest first, at most MAX_CARDS. */
export function pick<T extends Thing & { hint: Hint; day: string }>(candidates: readonly T[]): T[] {
  return dedupe(candidates, (c) => `${thingKey(c)}|${c.day}`)
    .sort(byEvidence)
    .slice(0, MAX_CARDS);
}

type Plan = { creatorId?: string; creatorGuest?: string; winnerId?: string; winnerPlaceId?: string };
type Vote = { userId?: string; guestToken: string; eventId?: string; placeId?: string };
const forWinner = (plan: Plan) => (vote: Vote) => (plan.winnerId ? vote.eventId === plan.winnerId : !!plan.winnerPlaceId && vote.placeId === plan.winnerPlaceId);

/** Everyone with an account a fixed plan speaks for: its planner and whoever voted for what won. */
export function planGoers<U extends string>(plan: Plan & { creatorId?: U }, votes: readonly (Vote & { userId?: U })[]): U[] {
  const ids = [plan.creatorId, ...votes.filter(forWinner(plan)).map((vote) => vote.userId)];
  return [...new Set(ids.filter((id): id is U => id !== undefined))];
}

/** The same for one viewer, who may have no account: the device that made the plan or voted counts too. */
export function wentAlong(plan: Plan, votes: readonly Vote[], me: { userId?: string | null; guestToken?: string }) {
  const mine = (vote: Vote) => (!!me.guestToken && vote.guestToken === me.guestToken) || (!!me.userId && vote.userId === me.userId);
  return owns(plan, { userId: me.userId ?? null, guestToken: me.guestToken }) || votes.some((vote) => mine(vote) && forWinner(plan)(vote));
}

type Timed = { startsAt: number; endsAt?: number | null };
/** From half an hour before the start until the end: when being there means being at the event. */
export const duringEvent = (event: Timed, now: number) => now >= event.startsAt - HOUR / 2 && now <= endOf(event);

/** The location hint, decided on the device: the phone is at the place while the event runs. The position itself goes nowhere. */
export const wasNear = (event: Timed, site: Site, pos: LatLng, now: number) => duringEvent(event, now) && metersTo(pos, site) <= NEAR_M;

/**
 * When being far away means not being there: from the start until halfway to the end. Before it the person may still be
 * on the way, after it they may have left.
 */
export const awayWindow = (event: Timed, now: number) => now >= event.startsAt && now <= (event.startsAt + endOf(event)) / 2;

/** The other location hint: the phone is clearly elsewhere in the first half of the event. Decided on the device too. */
export const wasAway = (event: Timed, site: Site, pos: LatLng, now: number) => awayWindow(event, now) && metersTo(pos, site) > AWAY_M;

/** A row that says the person was there: they answered (anything but "War nicht da"), or the sign was sure and nobody said otherwise. */
export const wasThere = (row: { hint: Hint; rating?: Rating }) => (row.rating ? row.rating !== 'absent' : sure(row.hint));

type Been = { placeId?: string | null; eventId?: string | null; day: string; hint: Hint; rating?: Rating };

/**
 * "Dein Revier" in Konto: the places someone was at, the one they were at last first. Per place: on how many nights,
 * the last night, the last event they were at there (`lastEvent`, none after only a deal or a plan to the place
 * itself), and whether any night there was "War super". `nights`: nights out in all; `deals`: group deals activated.
 */
export function revierOf<R extends Been>(rows: readonly R[]) {
  const there = rows.filter((r) => wasThere(r) && r.placeId).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
  const places = new Map<string, { placeId: string; days: Set<string>; lastDay: string; lastEvent: R | null; loved: boolean }>();
  for (const row of there) {
    const p = places.get(row.placeId!) ?? { placeId: row.placeId!, days: new Set<string>(), lastDay: row.day, lastEvent: null, loved: false };
    p.days.add(row.day);
    p.lastEvent ??= row.eventId ? row : null;
    p.loved ||= row.rating === 'super';
    places.set(p.placeId, p);
  }
  return {
    places: [...places.values()].map(({ days, ...p }) => ({ ...p, nights: days.size })),
    nights: new Set(there.map((r) => r.day)).size,
    deals: there.filter((r) => r.hint === 'redeem').length,
  };
}
