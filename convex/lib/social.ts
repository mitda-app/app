// Social rules shared by rounds, crew, follows and lists (docs/tech/SOCIAL.md). Pure: no server imports.
import { ConvexError } from 'convex/values';

import { ageAt } from './age.ts';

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

/** May a birth date be set, given the first one ever given? Only if both put the person in the same pool now. */
export const samePool = (locked: { year: number; month: number } | undefined, next: { year: number; month: number }, now: number) =>
  !locked || isAdult(ageAt(locked, now)) === isAdult(ageAt(next, now));

/** "Auch solo": the event says so, or its place carries the tag. */
export const isSolo = (event: { solo?: boolean } | null, place: { tags: string[] } | null) =>
  !!event?.solo || !!place?.tags.includes('solo');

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
  return title;
}

type Item = { kind: 'event' | 'place'; id: string };
const same = (a: Item, b: Item) => a.kind === b.kind && a.id === b.id;
export const hasItem = (items: Item[], item: Item) => items.some((i) => same(i, item));

/** Adds the item (newest first) or takes it out. Throws when a full list would grow. */
export function toggleItem(items: Item[], item: Item) {
  if (hasItem(items, item)) return items.filter((i) => !same(i, item));
  if (items.length >= LIST_MAX_ITEMS) throw new ConvexError('list full');
  return [item, ...items];
}
