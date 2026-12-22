// The admins' daily digest (docs/tech/ADMIN.md "Digest"). Pure: what goes into the push line and whether to send it.
import { DAY } from './time.ts';
import type { Stage } from './journey.ts';

/** A day with fewer published events than this looks thin (the "Zahlen" coverage bars use the same). */
export const THIN = 3;
/** Stuck for longer than this many days is worth a line. */
export const STUCK_AFTER = 2;

export type Lanes = { requests: number; review: number; placeChanges: number; awareness: number; messages: number; reports: number; mail: number; repairs: number; guesses: number; flags: number };
export type Stuck = { name: string; stage: Stage; days: number };
export type Day = { date: string; count: number }; // date: 'YYYY-MM-DD', city-local

/** Whole days since `at`. */
export const daysSince = (now: number, at: number) => Math.max(0, Math.floor((now - at) / DAY));

export const totalOf = (lanes: Lanes) => Object.values(lanes).reduce((a, b) => a + b, 0);

/** The days among `days` that look thin, as German weekday names, each once. */
export function thinDays(days: Day[]) {
  const names = days.filter((d) => d.count < THIN).map((d) => WEEKDAYS[new Date(`${d.date}T12:00:00Z`).getUTCDay()]);
  return [...new Set(names)];
}
const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

/** Venues not live yet, longest at their stage first; `at` = since when. Ties by name. */
export function stuckFirst<T extends { name: string; stage: Stage | null; at: number }>(venues: T[]) {
  const stuck = (v: T) => v.stage !== null && v.stage !== 'live';
  return [...venues].sort((a, b) => Number(stuck(b)) - Number(stuck(a)) || (stuck(a) ? a.at - b.at : 0) || a.name.localeCompare(b.name, 'de'));
}

/** One German line for the push, or null when there is nothing to say (nothing waits, nobody stuck, no thin day). */
export function digestLine(lanes: Lanes, stuck: Stuck[], thin: string[]) {
  const total = totalOf(lanes);
  const longest = stuck.find((s) => s.days > STUCK_AFTER);
  const parts = [
    total > 0 && `${total} ${total === 1 ? 'wartet' : 'warten'} auf dich`,
    longest && `${longest.name} hängt seit ${longest.days} Tagen`,
    thin.length === 1 && `${thin[0]} ist dünn`,
    thin.length === 2 && `${thin[0]} und ${thin[1]} sind dünn`,
    thin.length > 2 && `${thin.length} Tage sind dünn`,
  ].filter((p): p is string => !!p);
  return parts.length > 0 ? parts.join(' · ') : null;
}
