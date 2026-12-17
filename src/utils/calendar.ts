import { CITY_TZ } from '@convex/lib/time';

import { ALARM_MIN, notesFor, type CalendarEntry } from './ics';

/**
 * "In den Kalender" on iOS and Android: the system's own new-event editor, filled in. The person saves it there, so the
 * app needs no calendar permission (iOS 17+; Android fires the insert intent). Web: calendar.web.ts.
 * Imported on press: a dev build from before expo-calendar has no native module, and only this button should fail there.
 */
/** Resolves to the toast's words once the entry is known to be in (iOS says so; Android's calendar app answers itself). */
export async function addToCalendar(e: CalendarEntry): Promise<'calendar.added' | 'calendar.file' | undefined> {
  // The root import is SDK 58's object API, which needs a calendar (and so the permission) first.
  const { createEventInCalendarAsync } = await import('expo-calendar/legacy');
  const { action } = await createEventInCalendarAsync({
    title: e.title,
    startDate: new Date(e.startsAt),
    endDate: new Date(e.endsAt),
    location: e.location,
    notes: notesFor(e),
    // shortcut: iOS only. Android's insert intent carries no reminder (the calendar app applies the person's own default); insert the event ourselves, with the permission, if that ever matters.
    alarms: [{ relativeOffset: -ALARM_MIN }],
    timeZone: CITY_TZ, // the city's, as in src/utils/format.ts
  });
  return action === 'saved' ? 'calendar.added' : undefined;
}
