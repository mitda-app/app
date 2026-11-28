// "In den Kalender" on the web: one event as an iCalendar file (RFC 5545). No imports: runs under node:test.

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
};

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
    `DESCRIPTION:${text(e.url)}`,
    `URL:${e.url}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
