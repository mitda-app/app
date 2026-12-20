// The Kino filters' logic (src/screens/kino/filters.ts holds the store): pure, so it is tested.
import { CITY_TZ, wallClock } from '../../../convex/lib/time.ts';

export type Mood = 'big' | 'laugh' | 'kids';
export const MOODS: Mood[] = ['big', 'laugh', 'kids'];
/** Before 18 Uhr, 18 to 20 Uhr, from 20 Uhr (and what runs past midnight). */
export type Slot = 'early' | 'mid' | 'late';
export const SLOTS: Slot[] = ['early', 'mid', 'late'];
/** "Unter 2 Stunden", in minutes. */
const SHORT = 120;

/** `moods`: any of them, none = all. `slot`: one at a time. `short`, `ov`: on or not there. */
export type KinoFilters = { moods: Mood[]; slot?: Slot; short?: true; ov?: true };

/** Which slot a start falls in, by the region's clock: the programme's day runs to 06:00, so 0:30 is late. */
export function slotOf(ms: number, tz = CITY_TZ): Slot {
  const { h } = wallClock(ms, tz);
  if (h < 6 || h >= 20) return 'late';
  return h < 18 ? 'early' : 'mid';
}

type Filmish = { moods: readonly string[]; minutes: number | null; showings: readonly { startsAt: number; ov: boolean }[] };

/** The films that fit, each with only the showings that do (the time of day, OV); a film with none left is out. */
export function applyKinoFilters<F extends Filmish>(films: readonly F[], f: KinoFilters, tz?: string): F[] {
  return films.flatMap((film) => {
    if (f.moods.length && !f.moods.some((m) => film.moods.includes(m))) return [];
    if (f.short && !(film.minutes && film.minutes < SHORT)) return [];
    const showings = film.showings.filter((s) => (!f.ov || s.ov) && (!f.slot || slotOf(s.startsAt, tz) === f.slot));
    return showings.length ? [{ ...film, showings }] : [];
  });
}
