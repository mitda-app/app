// Social rules shared by rounds, crew, follows and lists (docs/tech/SOCIAL.md). Pure: no server imports.
import { ConvexError } from 'convex/values';

import { ageAt } from './age.ts';
import { checkPublicName } from './names.ts';
import { endOf, HOUR, MIN } from './time.ts';

/** "Lena Schmidt" → "Lena": strangers and crew only ever see a first name. */
export const firstName = (name: string | undefined) => name?.trim().split(/\s+/)[0] || '';

/** Age from a user's birth month + year, or undefined when they never answered. */
export function ageOf(user: { birthYear?: number; birthMonth?: number }, now: number) {
  return user.birthYear && user.birthMonth ? ageAt({ year: user.birthYear, month: user.birthMonth }, now) : undefined;
}

/**
 * The two age pools of open rounds never mix: under-18s only meet under-18s, adults only adults.
 * Unknown age is in neither pool.
 */
export const isAdult = (age: number) => age >= 18;

/**
 * People-to-people features (rounds, the crew and its signals) start at 14 (owner, 2026-12-07; docs/tech/AGE.md rule 11).
 * Someone who says they are younger keeps the rest of the app. Unknown age is not too young: the crew never asked for one.
 */
export const MEET_MIN_AGE = 14;
export const tooYoung = (user: { birthYear?: number; birthMonth?: number }, now: number) => (ageOf(user, now) ?? MEET_MIN_AGE) < MEET_MIN_AGE;

/** Where someone stands in a round. */
export type InRound = 'host' | 'accepted' | 'pending' | null;
/**
 * What taking someone out of your crew does to a round the two share (`mine`: the one who removes). 'kick': my round,
 * they go. 'decline': their request can't be accepted any more, they get the usual no. 'leave': I go (or my request
 * does). In a third person's round it is the remover who leaves: otherwise removing someone would be a way to throw
 * them out of any round. Two open requests wait: whoever is accepted second is declined then (`rounds.answer`).
 */
export function parting(mine: InRound, theirs: InRound): 'kick' | 'decline' | 'leave' | null {
  if (!mine || !theirs) return null;
  if (mine === 'host') return theirs === 'accepted' ? 'kick' : 'decline';
  if (theirs === 'host' || theirs === 'accepted') return 'leave';
  return mine === 'accepted' ? 'decline' : null;
}

/** Known to be under 16: no marketing push (docs/tech/AGE.md rule 8). Unknown age gets it. */
export const pushTooYoung = (user: { birthYear?: number; birthMonth?: number }, now: number) => (ageOf(user, now) ?? 16) < 16;

/** Taking someone out of your crew hides you from each other, either way round (rounds, crew, live signals). */
export const blocked = (a: { _id: string; crewRemoved?: string[] }, b: { _id: string; crewRemoved?: string[] }) =>
  !!a.crewRemoved?.includes(b._id) || !!b.crewRemoved?.includes(a._id);

/** Known to be under 18. Taking the birth date out again does not change it: the first one given still counts. */
export function isMinor(user: { birthYear?: number; birthMonth?: number; birthLocked?: { year: number; month: number } }, now: number) {
  const age = ageOf(user, now) ?? (user.birthLocked && ageAt(user.birthLocked, now));
  return age !== undefined && !isAdult(age);
}

type Asker = { _id: string; name?: string; bannedAt?: number; crewRemoved?: string[] } & Parameters<typeof isMinor>[0];
/**
 * May one of the two ask the other into the crew after voting together (convex/crew.ts `ask`)? Under-18s and everyone
 * else are not offered to each other (owner, 2026-12-25): whoever is on a forwarded vote link is a stranger. An unknown
 * age is on the adults' side, or leaving it out would be the way around. The crew link, handed over in person, stays.
 */
export const mayAsk = (a: Asker, b: Asker, now: number) =>
  a._id !== b._id && !blocked(a, b) && [a, b].every((u) => !u.bannedAt && !tooYoung(u, now) && !!firstName(u.name)) && isMinor(a, now) === isMinor(b, now);

/** May a birth date be set, given the first one ever given? Only if both put the person in the same pool now. */
export const samePool = (locked: { year: number; month: number } | undefined, next: { year: number; month: number }, now: number) =>
  !locked || isAdult(ageAt(locked, now)) === isAdult(ageAt(next, now));

/** "Auch solo": the event says so, or its place carries the tag. */
export const isSolo = (event: { solo?: boolean } | null, place: { tags: string[] } | null) =>
  !!event?.solo || !!place?.tags.includes('solo');

// --- Round v2 (2026-11-29): presets only, no free text, so nothing to moderate and safe for under-18s. ---

/** Who we are, up to three on a round. Keys: t('social.rounds.tag.<key>'). */
export const ROUND_TAGS = ['students', 'firstTime', 'newInTown', 'dance', 'chill', 'preDrinks', 'music', 'afterWork'] as const;
export const ROUND_TAGS_MAX = 3;
/** Nothing about drinking beforehand in the under-18 pool: neither the tag nor a bar to meet in (`meet: 'place'`). */
export const tagsFor = (adult: boolean) => ROUND_TAGS.filter((t) => adult || t !== 'preDrinks');
/** Where the round meets. 'place': a place nearby to pre-drink (`meetPlaceId`). */
export const MEET_SPOTS = ['entrance', 'bar', 'place'] as const;
/** Minutes before the event's start. */
export const MEET_LEADS = [0, 15, 30, 60, 90] as const;
export const MEET_LEAD_DEFAULT = 15;
/** "Wir tragen was Gelbes": a colour, so people find each other. */
export const SIGNS = ['pink', 'yellow', 'green', 'blue', 'red', 'white', 'black'] as const;
/** The quick messages of the night. 'where' asks; the others say where someone is. 'home': "Bin daheim" (2026-12-01). */
export const SAYS = ['onWay', 'here', 'late', 'where', 'cantMake', 'home'] as const;
export type Say = (typeof SAYS)[number];
export type MeetSpot = (typeof MEET_SPOTS)[number];

const oneOf = <T extends readonly string[]>(list: T, value: string): value is T[number] => (list as readonly string[]).includes(value);

/** Cleans a round's tags: known keys of its pool only, no repeats, at most three. Throws on anything else. */
export function checkTags(tags: string[], adult: boolean) {
  const clean = [...new Set(tags)];
  if (clean.length > ROUND_TAGS_MAX || !clean.every((t) => oneOf(tagsFor(adult), t))) throw new ConvexError('bad tags');
  return clean;
}

/** The host's meeting point. Throws on unknown values; 'place' needs a place, only 'place' takes one, and only adults get it. */
export function checkMeet(m: { meet?: string; meetLead?: number; sign?: string | null; hasPlace: boolean; adult: boolean }) {
  if (m.meet !== undefined && (!oneOf(MEET_SPOTS, m.meet) || (m.meet === 'place') !== m.hasPlace || (m.meet === 'place' && !m.adult))) throw new ConvexError('bad meet');
  if (m.meetLead !== undefined && !(MEET_LEADS as readonly number[]).includes(m.meetLead)) throw new ConvexError('bad meet');
  if (m.sign != null && !oneOf(SIGNS, m.sign)) throw new ConvexError('bad sign');
}

export const isSay = (say: string): say is Say => oneOf(SAYS, say);

/** When the round meets: the lead before the event's start. Rounds from before v2 have none: 15 minutes. */
export const meetAtOf = (startsAt: number, meetLead: number | undefined) => startsAt - (meetLead ?? MEET_LEAD_DEFAULT) * MIN;

/**
 * Quick messages count on the night only: from 6 hours before the meeting to 6 hours after. "Bin daheim" from the
 * meeting to 14 hours after, because people get home late (a club night that starts at 23:00 ends after sunrise).
 */
export const sayOpen = (meetAt: number, now: number, say?: Say) =>
  say === 'home' ? now >= meetAt && now <= meetAt + 14 * HOUR : now >= meetAt - 6 * HOUR && now <= meetAt + 6 * HOUR;

/** From when "Bin daheim" leads the quick messages: the event's end, at the latest 3 hours after its start. */
export const homeFrom = (e: { startsAt: number; endsAt?: number | null }) => Math.min(endOf(e), e.startsAt + 3 * HOUR);

export const ROUND_MAX_GROUP = 10;
export const ROUND_MAX_SPOTS = 6;

export function checkRound(groupSize: number, spots: number) {
  if (!Number.isInteger(groupSize) || groupSize < 1 || groupSize > ROUND_MAX_GROUP) throw new ConvexError('bad group');
  if (!Number.isInteger(spots) || spots < 1 || spots > ROUND_MAX_SPOTS) throw new ConvexError('bad spots');
}

/** How many people are still missing for a deal tier ("Noch 2 bis zur Freirunde"); 0 = reached. */
export const missingFor = (minGroupSize: number, people: number) => Math.max(0, minGroupSize - people);

export const LIST_MAX_ITEMS = 50;
export const LISTS_MAX = 20;
export const DEFAULT_LIST = 'Gemerkt';

export function checkListTitle(raw: string) {
  const title = raw.trim().replace(/\s+/g, ' ');
  if (title.length < 1 || title.length > 40) throw new ConvexError('bad title');
  return checkPublicName(title);
}

type Item = { kind: 'event' | 'place'; id: string };
const same = (a: Item, b: Item) => a.kind === b.kind && a.id === b.id;
export const hasItem = (items: Item[], item: Item) => items.some((i) => same(i, item));

/**
 * The saves a list still shows. `ends[i]` is when item i is over (an event: `overAt`, its end for a long run), null
 * (a place, never over) or undefined (gone). Dropped before every new save, so the cap counts what the person can see.
 */
export const currentItems = <T>(items: T[], ends: (number | null | undefined)[], now: number) =>
  items.filter((_, i) => {
    const at = ends[i];
    return at !== undefined && (at === null || at >= now);
  });

/** Adds the item (newest first) or takes it out. Throws when a full list would grow. */
export function toggleItem(items: Item[], item: Item) {
  if (hasItem(items, item)) return items.filter((i) => !same(i, item));
  if (items.length >= LIST_MAX_ITEMS) throw new ConvexError('list full');
  return [item, ...items];
}
