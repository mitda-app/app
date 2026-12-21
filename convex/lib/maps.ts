// What Google Maps shows, as scripts/maps-browser.mjs reports it, turned into our facts (docs/tech/FINDS.md "Google Maps").
// Pure, so node:test loads it.
import type { Range } from './hours.ts';
import { CITY_TZ, fromWallClock, HOUR, wallClock } from './time.ts';

/** Google's place id ('0x…:0x…', the find's key) as a link that opens that place. */
export const mapsPlaceUrl = (key: string) => `https://www.google.com/maps/place/data=!4m2!3m1!1s${encodeURIComponent(key)}`;

// Google's category labels (German) → our place kinds, first hit wins. Anything else is no place of ours ("Hotel", "Supermarkt").
const KINDS: [RegExp, string][] = [
  [/biergarten/i, 'beergarden'],
  [/diskothek|nachtclub|tanzlokal|club\b/i, 'club'],
  [/shisha|hookah/i, 'shisha'],
  [/pub\b|kneipe|brauhaus|sportsbar/i, 'pub'],
  [/bar\b|lounge|weinstube/i, 'bar'],
  [/café|cafe|kaffee|konditorei|teestube/i, 'cafe'],
  [/kino/i, 'film'],
  [/theater|kabarett|varieté|oper\b/i, 'theater'],
  [/galerie|museum/i, 'museum'],
  [/kulturzentrum/i, 'culture'],
  [/veranstaltungs|konzert|bühne/i, 'venue'],
  [/imbiss|döner|burger|schnellrestaurant|fast.?food|takeaway|lieferdienst/i, 'snack'],
  [/restaurant|pizzeria|grill|bistro|küche|steakhaus|sushi|gaststätte|gasthaus|gasthof|wirtshaus/i, 'restaurant'],
  // Things to do (owner, 2026-12-21; labels seen that day). Not: "Spielplatz" (outdoors, for children), "Spielhalle"
  // (gambling), a "Kegelverein" or "Bowlingklub" (a club's own lanes).
  [/kletter|boulder|schwimmbad|hallenbad|freibad|eisbahn|eislauf|hochseilgarten/i, 'sport'],
  [/escape|freizeitzentrum|freizeitpark|indoorspielplatz|lasergame|lasertag|bowlingbahn|kegelbahn|minigolf|go-?kart|kartbahn|billardhalle|trampolin|paintball/i, 'play'],
  [/^park$|stadtpark|parkanlage|botanischer garten/i, 'park'],
];

export const mapsCategory = (label: string | undefined) => (label ? KINDS.find(([re]) => re.test(label))?.[1] : undefined);

export type MapsItem = { key: string; name: string; lat: number; lng: number; lines: string[] };

/**
 * One entry of a result list: its category label and street from the line "Irish Pub ·  · Brückenstraße 17" (the
 * middle part, when there is one, is the price), and whether it is closed for good. Google names the category the
 * search asked for when a place has several ("Heck-Art": Restaurant under "Bar", Biergarten under "Biergarten").
 */
export function listItem(item: MapsItem) {
  const line = item.lines.find((l) => l.includes('·') && !/^(Geöffnet|Geschlossen|Öffnet|Schließt|Vorübergehend|Dauerhaft)/.test(l));
  const parts = (line ?? '').split('·').map((s) => s.trim()).filter(Boolean);
  const street = parts.length > 1 ? parts[parts.length - 1] : undefined;
  return {
    label: parts[0],
    address: street && /\d/.test(street) && !/€/.test(street) ? street.slice(0, 200) : undefined,
    closed: item.lines.some((l) => /Dauerhaft geschlossen/.test(l)),
  };
}

const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
// "Freitag,23:00 bis 05:00, Öffnungszeiten kopieren"; a day with other hours than usual carries a note: "Donnerstag (Heiligabend),…"
const ROW = new RegExp(`^(${DAYS.join('|')})\\s*(\\([^)]*\\))?\\s*,\\s*(.*?)(?:,\\s*Öffnungszeiten kopieren)?\\s*$`);
const SPAN = /^(\d{1,2})(?::(\d{2}))?\s*(?:bis|–|-)\s*(\d{1,2})(?::(\d{2}))?(?:\s*Uhr)?$/;
const MAX_UNSET = 2;
// Before a holiday Maps shows the usual hours with this warning; hours the venue set for the day come without it.
const MAY_DIFFER = /,?\s*Die Öffnungszeiten können abweichen\.?\s*$/;

const minute = (h: string, m = '0') => (Number(h) % 24) * 60 + Number(m);

function rangesOf(value: string): Range[] | null {
  if (/^geschlossen$/i.test(value)) return [];
  if (/^24 Stunden geöffnet$/i.test(value)) return [{ from: 0, to: 0 }]; // as osmHours writes 24/7
  const out: Range[] = [];
  for (const part of value.split(/\s*,\s*/)) {
    const m = SPAN.exec(part);
    if (!m || Number(m[2] ?? 0) > 59 || Number(m[4] ?? 0) > 59 || Number(m[1]) > 24 || Number(m[3]) > 24) return null;
    out.push({ from: minute(m[1], m[2]), to: minute(m[3], m[4]) });
  }
  return out.length > 0 ? out : null;
}

/**
 * The week from the panel's rows (their aria-labels, German). A day that is missing, unreadable or carries a holiday's
 * own hours (they stand in for the usual ones) is left unset, not closed; more than two such days and nothing is taken.
 * A holiday row that only warns "Die Öffnungszeiten können abweichen." still shows the usual hours and is taken
 * (Christmas week 2026: three such rows per place, and no place got hours).
 */
export function mapsWeek(rows: string[]): { week: Range[][]; unset?: number[] } | null {
  const week: (Range[] | null)[] = DAYS.map(() => null);
  for (const row of rows) {
    const m = ROW.exec(row.trim());
    if (!m) continue;
    const day = DAYS.indexOf(m[1]);
    if (week[day] !== null || (m[2] && !MAY_DIFFER.test(m[3]))) continue;
    week[day] = rangesOf(m[3].replace(MAY_DIFFER, '').trim());
  }
  const unset = week.flatMap((d, i) => (d === null ? [i] : []));
  if (unset.length > MAX_UNSET) return null;
  return { week: week.map((d) => d ?? []), ...(unset.length > 0 && { unset }) };
}

const OSM_DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/**
 * A week in OpenStreetMap's syntax ("Mo-Th off; Fr,Sa 23:00-05:00; Su off"): how a found place's hours stand on its
 * card in Funde, the same as OpenStreetMap's (older builds show it too). Equal days next to each other share a rule.
 * `unset` days (a holiday's note stands in for them) read "unknown": OSM's word, and `parseOpeningHours` takes none of it.
 */
export function osmHoursOf(week: Range[][], unset: number[] = []) {
  const hours = (ranges: Range[]) => (ranges.length === 0 ? 'off' : ranges.map((r) => `${hm(r.from)}-${r.to === 0 ? '24:00' : hm(r.to)}`).join(','));
  const text = (ranges: Range[], day: number) => (unset.includes(day) ? 'unknown' : hours(ranges));
  const rules: { from: number; to: number; text: string }[] = [];
  week.forEach((ranges, day) => {
    const last = rules[rules.length - 1];
    if (last && last.text === text(ranges, day) && last.to === day - 1) last.to = day;
    else rules.push({ from: day, to: day, text: text(ranges, day) });
  });
  return rules.map((r) => `${OSM_DAYS[r.from]}${r.to > r.from ? `${r.to === r.from + 1 ? ',' : '-'}${OSM_DAYS[r.to]}` : ''} ${r.text}`).join('; ');
}

/**
 * The panel's address with the town instead of the district: Maps writes "Annaberger Str. 73, 09111 Altchemnitz", its
 * Plus Code line names the town ("RWHC+94 Chemnitz"). Gives "Annaberger Str. 73, 09111 Chemnitz", the way
 * OpenStreetMap's addresses read. Without both parts the address stays as Maps wrote it.
 */
export function fullAddress(address: string | undefined, plus: string | undefined) {
  const town = plus?.replace(/^\S+\s+/, '').split(',')[0].trim();
  const m = address && /^(.*?),\s*(\d{5})\s+[^,]+$/.exec(address.trim());
  return m && town && plus!.trim().includes(' ') ? `${m[1]}, ${m[2]} ${town}` : address?.trim() || undefined;
}

/** Hours (Berlin) in which Google Maps is read: its searches start in the first part, its panels fill the second. */
export const MAPS_READ_HOURS = [10, 20] as const;
export const MAPS_PANEL_HOURS = [14, 23] as const;

/** The furthest two panels are apart on average (owner, 2026-12-20: 157 panels spread over the whole window took all evening). */
export const PANEL_STEP_MAX_MS = 60_000;

/**
 * When each of `n` panels is read: in the afternoon and evening, when people look up bars (owner, 2026-12-18:
 * "look more real"), a little apart at random, in order. Today's window, or tomorrow's when less than an hour of today's
 * is left. Between `gapMs` and `PANEL_STEP_MAX_MS` apart on average; more than the window holds runs on past its end.
 */
export function panelTimes(n: number, now: number, gapMs: number, random = Math.random) {
  const w = wallClock(now, CITY_TZ);
  const day = (d: number) => MAPS_PANEL_HOURS.map((h) => fromWallClock(w.y, w.m, d, h, CITY_TZ));
  const [from, to] = now > day(w.d)[1] - HOUR ? day(w.d + 1) : day(w.d);
  const start = Math.max(from, now);
  const step = Math.max(gapMs, Math.min(PANEL_STEP_MAX_MS, (to - start) / Math.max(n, 1)));
  return Array.from({ length: n }, (_, i) => Math.round(start + i * step + random() * step * 0.4));
}

/**
 * What a Google Maps link says of its place ("Neuer Place", convex/maps.ts `prefill`): the name in its path, the pin
 * (the place's own `!3d…!4d…` before the map's centre `@lat,lng`) and Google's id, as scripts/maps-browser.mjs reads them.
 * null for a link that is no Maps place. Google's consent page carries the link in `continue`.
 */
export function mapsLinkParts(href: string): { name?: string; at?: { lat: number; lng: number }; key?: string } | null {
  let u: URL;
  try {
    u = new URL(href);
    if (u.hostname.startsWith('consent.') && u.searchParams.get('continue')) u = new URL(u.searchParams.get('continue')!);
  } catch {
    return null;
  }
  if (!/(^|\.)google\.[a-z.]+$/.test(u.hostname) || !u.pathname.startsWith('/maps')) return null;
  const raw = /\/maps\/place\/([^/]+)/.exec(u.pathname)?.[1];
  let name: string | undefined;
  try {
    name = raw && decodeURIComponent(raw.replace(/\+/g, ' ')).trim().slice(0, 80);
  } catch {
    name = undefined;
  }
  const pin = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(u.href) ?? /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(u.href);
  const key = /!1s(0x[0-9a-f]+:0x[0-9a-f]+)/.exec(u.href)?.[1];
  if (!name && !key) return null;
  return { ...(name && { name }), ...(pin && { at: { lat: Number(pin[1]), lng: Number(pin[2]) } }), ...(key && { key }) };
}
