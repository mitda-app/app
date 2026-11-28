// Which changes to an event people are told about (docs/tech/SOCIAL.md "Changes to events"). Pure.
import { wallClock } from './time.ts';

export const DEBOUNCE_MS = 10 * 60_000; // changes within this window become one notice
const MOVED_MS = 30 * 60_000; // a start that moves by less is silent
const DAY = 86_400_000;

/** What people last knew about an event. */
export type Known = { startsAt: number; placeId?: string; cancelled: boolean };

export type Change = { kind: 'event.cancelled' | 'event.moved' | 'event.newPlace'; time: boolean; place: boolean };

/** The one notice for going from `known` to `now`, or null when there is nothing to tell (also when it is back where it was). */
export function changeOf(known: Known, now: Known): Change | null {
  if (now.cancelled) return known.cancelled ? null : { kind: 'event.cancelled', time: false, place: false };
  const time = Math.abs(now.startsAt - known.startsAt) >= MOVED_MS;
  const place = now.placeId !== known.placeId;
  if (!time && !place) return null; // un-cancelling alone is not a notice
  return { kind: time ? 'event.moved' : 'event.newPlace', time, place };
}

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/** "Fr 21:00" in the city's time; with the date ("Fr 4.12. 21:00") once the weekday alone could mean another week. */
export function whenLabel(startsAt: number, now: number, tz: string) {
  const w = wallClock(startsAt, tz);
  const near = startsAt - now < 6 * DAY && startsAt > now - DAY;
  return `${WEEKDAYS[w.weekday - 1]} ${near ? '' : `${w.d}.${w.m}. `}${w.h}:${String(w.min).padStart(2, '0')}`;
}
