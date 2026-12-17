import { icsFor, type CalendarEntry } from './ics';

/** "In den Kalender" on the web: an .ics file made here in the browser, which the system's calendar opens. */
export async function addToCalendar(e: CalendarEntry): Promise<'calendar.added' | 'calendar.file' | undefined> {
  const href = URL.createObjectURL(new Blob([icsFor(e)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = `${e.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'mitda'}.ics`;
  a.click();
  // After the click has started the download.
  setTimeout(() => URL.revokeObjectURL(href), 1000);
  return 'calendar.file';
}
