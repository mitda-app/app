// Join requests (docs/tech/MANAGE.md "Public join form"). Pure, so node:test loads it.
import { fold } from './search.ts';
import { HOUR } from './time.ts';

type Listed = { _id: string; cityId: string; name: string; address: string; status: string };

const plain = (name: string) => fold(name).replace(/[^a-z0-9]/g, '');

/** A published place in the city with the request's name, ignoring case, accents and punctuation. */
export function sameName<P extends Listed>(places: P[], cityId: string, name: string) {
  const want = plain(name);
  const hit = want.length >= 3 && places.find((p) => p.cityId === cityId && p.status === 'published' && plain(p.name) === want);
  return hit ? { placeId: hit._id as P['_id'], name: hit.name, address: hit.address } : undefined;
}

/** How long after sending the lead flow on /for-places may still add a name, a phone number and a note (`requests.more`). */
export const FOLLOW_UP_MS = HOUR;

/** Whether `requests.more` may still add to this request: it waits, it is this address's, and it was just sent. */
export function followUpOpen(row: { status: string; email?: string; _creationTime: number } | null, email: string, now: number) {
  return !!row && row.status === 'pending' && !!row.email && row.email === email && now - row._creationTime < FOLLOW_UP_MS;
}

const FIRST_EVENT = 'Erstes Event: ';
/** The message of an organizer without a Place (`requests.organizer`): the event it wants to post first. */
export const firstEvent = (title: string) => (title ? FIRST_EVENT + title : undefined);
/** A note added later (`requests.more`) keeps that first line and replaces the rest. */
export function addNote(old: string | undefined, note: string) {
  const [line] = (old ?? '').split('\n');
  return line.startsWith(FIRST_EVENT) ? `${line}\n${note}` : note;
}

/** What guests miss on a listed place (the lead flow shows it to its owner): of `placeGaps`, only what a guest sees. */
export function guestGaps(gaps: readonly { key: string }[]) {
  const seen = { hours: 'hours', hoursDays: 'hours', picture: 'picture', description: 'description' } as Record<string, 'hours' | 'picture' | 'description'>;
  return [...new Set(gaps.flatMap((g) => seen[g.key] ?? []))];
}
