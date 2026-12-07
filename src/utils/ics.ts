// "In den Kalender" on the web: one event as an iCalendar file (RFC 5545). Runs under node:test.
import { clip } from './structured-data.ts';

export type CalendarEntry = {
  /** The event's id: the same event always gets the same UID, so a second download updates the entry instead of doubling it. */
  id: string;
  title: string;
  startsAt: number;
  endsAt: number;
  /** Place name and address. */
  location?: string;
  /** The public event link. */
  url: string;
  /** The venue's words about it, in the viewer's language. */
  description?: string;
};

/**
 * One reminder, this long before the start (Writers' Room 2026-12-07, no setting): time to get ready and get there.
 * A quarter of an hour is too late for a night out, the day before is noise.
 */
export const ALARM_MIN = 120;

/** The entry's notes: the description, shortened to a calendar's glance, a blank line, then the link. */
export const notesFor = (e: Pick<CalendarEntry, 'description' | 'url'>) => (e.description ? `${clip(e.description, 600)}\n\n${e.url}` : e.url);

/** 1767294000000 → "20260101T190000Z" */
const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
/** TEXT values: backslash, semicolon and comma are escaped, a line break becomes "\n". */
const text = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/**
 * shortcut: lines are not folded at 75 bytes (a SHOULD in the RFC; Apple, Google and Outlook read long lines); fold when
 * a calendar turns one down.
 */
export function icsFor(e: CalendarEntry, stamp = Date.now()) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//mitda//mitda.de//DE',
    'BEGIN:VEVENT',
    `UID:${e.id}@mitda.de`,
    `DTSTAMP:${utc(stamp)}`,
    `DTSTART:${utc(e.startsAt)}`,
    `DTEND:${utc(e.endsAt)}`,
    `SUMMARY:${text(e.title)}`,
    ...(e.location ? [`LOCATION:${text(e.location)}`] : []),
    `DESCRIPTION:${text(notesFor(e))}`,
    `URL:${e.url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${text(e.title)}`,
    `TRIGGER:-PT${ALARM_MIN}M`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
