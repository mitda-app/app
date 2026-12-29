// Which changes to an event people are told about (docs/tech/SOCIAL.md "Changes to events"). Pure.
import { dateTimeIn, DAY, MIN, whenIn } from './time.ts';

export const DEBOUNCE_MS = 10 * MIN; // changes within this window become one notice
export const MOVED_MS = 30 * MIN; // a start that moves by less is silent

/** Not happening for guests: cancelled, or taken away (hidden by us, or in the bin). A plan that holds it hears the same either way. */
export const isOff = (e: { status: string }) => e.status === 'cancelled' || e.status === 'hidden';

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

/** "Fr., 21:00" in the city's time; with the date ("Fr., 04.12. 21:00") once the weekday alone could mean another week. */
export function whenLabel(startsAt: number, now: number, tz: string, lang: 'de' | 'en' = 'de') {
  const near = startsAt - now < 6 * DAY && startsAt > now - DAY;
  return near ? whenIn(startsAt, tz, lang) : dateTimeIn(startsAt, tz, lang);
}
