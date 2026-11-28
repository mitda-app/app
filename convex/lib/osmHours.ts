// OpenStreetMap `opening_hours` → our week (docs/tech/DATA_MODEL.md#opening-hours). Pure.
// Reads the common subset only and returns null for everything else: no hours are better than guessed ones.
import type { Range } from './hours.ts';

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const DAY = '(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)';
const TIME = '\\d{1,2}:\\d{2}';
const RULE = new RegExp(
  `^(${DAY}(?:-${DAY})?(?:,\\s*${DAY}(?:-${DAY})?)*)?\\s*(off|closed|${TIME}\\s*-\\s*${TIME}(?:,\\s*${TIME}\\s*-\\s*${TIME})*)$`,
);

function range(text: string): Range | null {
  const [from, to] = text.split('-').map((part) => {
    const [h, m] = part.trim().split(':').map(Number);
    // "26:00" = 02:00 the next day
    return h <= 48 && m < 60 ? (h * 60 + m) % 1440 : null;
  });
  // Same start and end only as "00:00-24:00" (all day); anything else is a typo.
  return from === null || to === null || (from === to && from !== 0) ? null : { from, to };
}

/** Mon … Sun, or null when any part is beyond the subset (months, weeks, "sunrise", open end, comments …). */
export function parseOpeningHours(value: string): Range[][] | null {
  const text = value.trim();
  if (text === '24/7') return DAYS.map(() => [{ from: 0, to: 0 }]);
  const week: Range[][] = DAYS.map(() => []);
  for (const raw of text.split(';')) {
    const rule = raw.trim();
    if (!rule) continue;
    const m = RULE.exec(rule);
    if (!m) return null;
    const closed = m[2] === 'off' || m[2] === 'closed';
    const ranges = closed ? [] : m[2].split(',').map(range);
    if (ranges.some((r) => r === null)) return null;
    const days = new Set<number>();
    let holiday = false;
    for (const part of (m[1] ?? 'Mo-Su').split(',')) {
      const [a, b = a] = part.trim().split('-');
      if (a === 'PH' || b === 'PH') {
        // We keep no holiday calendar: "PH off" and "Su,PH …" are dropped, a holiday range is beyond us.
        if (a !== b) return null;
        holiday = true;
        continue;
      }
      for (let d = DAYS.indexOf(a); ; d = (d + 1) % 7) {
        days.add(d);
        if (d === DAYS.indexOf(b)) break;
      }
    }
    if (holiday && days.size === 0 && !closed) return null;
    // A later rule replaces the whole day, as in OSM.
    for (const d of days) week[d] = ranges as Range[];
  }
  return week.some((day) => day.length > 0) ? week : null;
}

const norm = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '');

/** Loose name match: the same once case, accents, spaces and punctuation are gone, or one contains the other ("Weltecho" ~ "Café Weltecho"). */
export function nameMatches(a: string, b: string) {
  const [x, y] = [norm(a), norm(b)];
  if (!x || !y) return false;
  return x === y || (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x)));
}

/** Metres between two coordinates (equirectangular, fine for a few hundred metres). */
export function metres(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  return Math.sqrt(x * x + y * y) * 6_371_000;
}
