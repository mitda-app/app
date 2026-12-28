// What Google Maps shows, as scripts/maps-browser.mjs reports it, turned into our facts (docs/tech/FINDS.md "Google Maps").
// Pure, so node:test loads it.
import { PLACE_CATEGORIES, type CategoryKey } from './categories.ts';
import type { Range } from './hours.ts';
import { CITY_TZ, fromWallClock, HOUR, wallClock } from './time.ts';

/** Google's place id ('0x…:0x…', the find's key) as a link that opens that place. */
export const mapsPlaceUrl = (key: string) => `https://www.google.com/maps/place/data=!4m2!3m1!1s${encodeURIComponent(key)}`;

/**
 * What is searched for, by the kind it is there to find (a result's own kind is Google's label, `mapsCategory`). Every
 * kind a place can be has at least one search (tested), so none stays empty for want of asking. Tried on 2026-12-25:
 * "Club" brings sports clubs and "Konzerthalle" halls all over Saxony; "Nachtclub" and "Veranstaltungsort" do not. Google
 * shows a guest only part of a long list, so the big kinds are asked for in more than one word.
 */
export const SEARCHES: Partial<Record<CategoryKey, string[]>> = {
  bar: ['Bar', 'Cocktailbar'],
  pub: ['Kneipe'],
  shisha: ['Shisha Bar'],
  beergarden: ['Biergarten'],
  club: ['Nachtclub'],
  restaurant: ['Restaurant', 'Pizzeria', 'Gasthaus'],
  snack: ['Imbiss', 'Döner'],
  cafe: ['Café', 'Eiscafé'],
  venue: ['Veranstaltungsort'],
  theater: ['Theater'],
  film: ['Kino'],
  museum: ['Museum', 'Kunstgalerie'],
  culture: ['Kulturzentrum'],
  play: ['Freizeitaktivitäten', 'Escape Room', 'Indoorspielplatz', 'Bowling', 'Minigolf', 'Lasertag', 'Billard'],
  sport: ['Kletterhalle', 'Schwimmbad', 'Eishalle'],
  park: ['Park', 'Tierpark'],
};
export const SEARCH_WORDS = Object.values(SEARCHES).flat();

// The towns of the region (owner, 2026-12-27): a few each day, in turn, so Google sees not much more than the city's
// searches; each with one word per kind, as a town's lists are short. OpenStreetMap asks for all of them at once.
export const TOWN_WORDS = Object.values(SEARCHES).map((words) => words[0]);
export const TOWNS_PER_DAY = 2;
export const CITY_RADIUS = 7000; // around the city's centre, the ground OpenStreetMap covers too
export const TOWN_RADIUS = 4000; // around a town's centre: a town of the region is a few km across

type Point = { lat: number; lng: number };
export type MapsSearch = Point & { q: string; word: string; radius: number };

/** The towns whose turn it is on the day of `at`: in order of name, TOWNS_PER_DAY a day, round and round. */
export function townsOfDay<T extends { name: string }>(towns: T[], at: number): T[] {
  const sorted = [...towns].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const day = Math.floor(at / (24 * HOUR));
  return [...new Set(Array.from({ length: Math.min(TOWNS_PER_DAY, sorted.length) }, (_, i) => sorted[(day * TOWNS_PER_DAY + i) % sorted.length]))];
}

/** One read's searches: every word around the city, then the day's towns ("Bar · Flöha" in the report). */
export const searchPlan = (city: Point, towns: (Point & { name: string })[], at: number): MapsSearch[] => [
  ...SEARCH_WORDS.map((word) => ({ q: word, word, lat: city.lat, lng: city.lng, radius: CITY_RADIUS })),
  ...townsOfDay(towns, at).flatMap((t) => TOWN_WORDS.map((word) => ({ q: `${word} · ${t.name}`, word, lat: t.lat, lng: t.lng, radius: TOWN_RADIUS }))),
];

// Trades and shops around our kinds ("Veranstaltungsplaner", "Shishaladen", "Gastronomiebedarf"): never a place to go to.
const TRADE = /(bedarf|planer|dienstleistung|lieferant|verleih|laden|geschäft|handel|hersteller|agentur|service)\b|getränkelieferdienst|^park(haus|platz)/i;

// Google's category labels (German) → our place kinds, first hit wins. Anything else is no place of ours ("Hotel", "Supermarkt").
const KINDS: [RegExp, string][] = [
  [/biergarten/i, 'beergarden'],
  // Not every "…club": Automobilclub, Skiclub, Tauchclub, Cannabis-Club and Tanzclub (ballroom) all came as a club.
  [/diskothek|nacht[ck]lub|tanzlokal|^[ck]lub$/i, 'club'],
  [/(jazz|rock|musik)-?[ck]lub/i, 'venue'],
  [/shisha|hookah/i, 'shisha'],
  [/pub\b|kneipe|brauhaus|sportsbar/i, 'pub'],
  [/bar\b|lounge|weinstube/i, 'bar'],
  [/café|cafe|kaffee|coffee|konditorei|teestube|eisdiele/i, 'cafe'],
  [/kino/i, 'film'],
  [/theater|kabarett|varieté|oper\b|opernhaus|comedy/i, 'theater'],
  [/galerie|museum/i, 'museum'],
  [/kulturzentrum/i, 'culture'],
  [/veranstaltungs|konzert|kongresszentrum|bühne/i, 'venue'],
  [/imbiss|döner|burger|schnellrestaurant|fast.?food|takeaway|lieferdienst/i, 'snack'],
  [/restaurant|pizzeria|grill|bistro|küche|steakhaus|sushi|gaststätte|gasthaus|gasthof|wirtshaus/i, 'restaurant'],
  // Things to do (owner, 2026-12-21; labels seen that day). Not: "Spielplatz" (outdoors, for children), "Spielhalle"
  // (gambling), a "Kegelverein" or "Bowlingklub" (a club's own lanes).
  [/kletter|boulder|schwimmbad|hallenbad|freibad|erlebnisbad|thermalbad|eisbahn|eislauf|eissport|hochseilgarten/i, 'sport'],
  [/escape|freizeitzentrum|freizeitpark|indoorspielplatz|lasergame|lasertag|bowlingbahn|kegelbahn|minigolf|go-?kart|kartbahn|billardhalle|trampolin|paintball/i, 'play'],
  [/^(öffentlicher )?park$|stadtpark|parkanlage|botanischer garten|^zoo$|tierpark|wildpark|badesee/i, 'park'],
];

export const mapsCategory = (label: string | undefined) => (label && !TRADE.test(label) ? KINDS.find(([re]) => re.test(label))?.[1] : undefined);

/** A kind a place can still have: finds from before a change of our kinds carry old ones ('activity', 'food'). */
export const placeKind = (category: string | undefined) => (PLACE_CATEGORIES.includes(category as CategoryKey) ? category : undefined);

// Anyone can add a "Park" or a "Museum" to Google Maps: a single tree, a stage door, a signal box (seen 2026-12-25). One
// with fewer ratings than this is left out. Places to eat and drink are not: a new bar has none yet.
const MIN_RATINGS: Record<string, number> = { park: 20, museum: 5, culture: 5, venue: 5, theater: 5, film: 5, club: 5, play: 5, sport: 5 };

/** Too little known to be a place of its kind. Without a readable number it is not judged. */
export const isMinor = (category: string, ratings: number | undefined) => ratings !== undefined && ratings < (MIN_RATINGS[category] ?? 0);

export type MapsItem = { key: string; name: string; lat: number; lng: number; lines: string[] };

const STATUS = /^(Geöffnet|Geschlossen|Öffnet|Schließt|Vorübergehend|Dauerhaft|Rund um die Uhr)/;
const RATING = /^(?:(\d,\d)\s*\(([\d.]+)\)|Keine Rezensionen)/; // "4,5(1.958)"

/** "10–20 €" (per person) or "€€" as our level. */
function priceOf(s: string) {
  if (/^€{1,4}$/.test(s)) return Math.min(s.length, 3);
  const from = /^(?:mehr als |über |ab )?(\d+)(?:\s*[–-]\s*\d+)?\s*€$/i.exec(s)?.[1];
  return from === undefined ? undefined : +from < 10 ? 1 : +from < 30 ? 2 : 3;
}

/**
 * One entry of a result list: its category label and street from the line "Irish Pub ·  · Brückenstraße 17" (the
 * middle part, when there is one, is the price), and whether it is closed for good. Google names the category the
 * search asked for when a place has several ("Heck-Art": Restaurant under "Bar", Biergarten under "Biergarten").
 */
export function listItem(item: MapsItem) {
  const rating = item.lines.findIndex((l) => RATING.test(l));
  // Without a street the label stands alone, under the rating ("Öffentlicher Park"); then no other line is one.
  const alone = rating >= 0 ? item.lines.slice(rating + 1).find((l) => !STATUS.test(l) && !/\d/.test(l)) : undefined;
  const line = item.lines.find((l) => l.includes('·') && !STATUS.test(l)) ?? alone;
  const parts = (line ?? '').split('·').map((s) => s.trim()).filter(Boolean);
  const priceLevel = parts.slice(1).map(priceOf).find((n) => n);
  const street = parts.length > 1 ? parts[parts.length - 1] : undefined;
  const [, stars, count] = (rating >= 0 && RATING.exec(item.lines[rating])) || [];
  return {
    label: parts[0],
    ...(stars && { rating: Number(stars.replace(',', '.')) }),
    ratings: rating < 0 ? undefined : Number(count?.replace(/\./g, '') ?? 0),
    ...(priceLevel && { priceLevel }),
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
 * (Christmas week 2026: three such rows per place, and no place got hours). Only the first table counts: a place with
 * several (Peter Pane: its own, then delivery, pickup, kitchen) shows its own first, and each begins at the same day.
 */
export function mapsWeek(rows: string[]): { week: Range[][]; unset?: number[] } | null {
  const week: (Range[] | null)[] = DAYS.map(() => null);
  const seen = new Set<number>();
  for (const row of rows) {
    const m = ROW.exec(row.trim());
    if (!m) continue;
    const day = DAYS.indexOf(m[1]);
    if (seen.has(day)) break;
    seen.add(day);
    if (m[2] && !MAY_DIFFER.test(m[3])) continue;
    week[day] = rangesOf(m[3].replace(MAY_DIFFER, '').trim());
  }
  const unset = week.flatMap((d, i) => (d === null ? [i] : []));
  if (unset.length > MAX_UNSET) return null;
  return { week: week.map((d) => d ?? []), ...(unset.length > 0 && { unset }) };
}

/** Does a day carry a holiday's own hours? Then the usual ones show again after it, and the place is read again soon. */
export const holidayWeek = (rows: string[]) =>
  rows.some((r) => {
    const m = ROW.exec(r.trim());
    return !!m?.[2] && !MAY_DIFFER.test(m[3]);
  });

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

// --- What a read brought, and what to tell the admins (`sources.report`) ---

export type SearchReport = { q: string; found: number; kept: number; cut?: 'limited' | 'stuck'; error?: string };
export type PanelReport = { round: number; read: number; lost: number; failed: number; hours: number; website: number; phone: number; photos: number; address: number; names: string[] };

const FEWER_FROM = 20; // a list this long that comes back at less than half is broken, not the town
const KIND_WORDS: Record<string, string> = { restaurant: 'Restaurant', snack: 'Imbiss', cafe: 'Café', bar: 'Bar', pub: 'Kneipe', shisha: 'Shisha', beergarden: 'Biergarten', club: 'Club', venue: 'Halle & Bühne', theater: 'Theater', film: 'Kino', museum: 'Museum & Ausstellung', culture: 'Kulturzentrum', play: 'Spiel & Spaß', sport: 'Sport', park: 'Draußen' };

/** What was wrong with a read's searches, in words; empty when all is well. `before`: the last read's. */
export function searchProblems(searches: SearchReport[], kinds: Record<string, number>, before: SearchReport[] = []): string[] {
  const list = (some: SearchReport[]) => some.map((s) => `„${s.q}“`).join(', ');
  const was = new Map(before.map((b) => [b.q, b.found]));
  const failed = searches.filter((s) => s.error);
  const stuck = searches.filter((s) => s.cut === 'stuck');
  const fewer = searches.filter((s) => !s.error && s.cut !== 'stuck' && (was.get(s.q) ?? 0) >= FEWER_FROM && s.found * 2 < was.get(s.q)!);
  // A kind whose search failed is not empty, only unasked: the failure says it already.
  const empty = PLACE_CATEGORIES.filter((c) => !kinds[c] && !failed.some((s) => SEARCHES[c]?.includes(s.q)));
  return [
    ...(failed.length > 0 ? [`Suche fehlgeschlagen: ${list(failed)}.`] : []),
    ...(stuck.length > 0 ? [`Liste nicht zu Ende geladen: ${list(stuck)}.`] : []),
    ...(fewer.length > 0 ? [`Viel weniger Treffer als beim letzten Mal: ${list(fewer)}.`] : []),
    ...(empty.length > 0 ? [`Kein einziger Place für: ${empty.map((c) => KIND_WORDS[c] ?? c).join(', ')}.`] : []),
  ];
}

const PANELS_ENOUGH = 15; // so many places never all lack a website: Google changed its page

/** What was wrong with a round of panels: a fact that came for no place any more, or many places not read or not found. */
export function panelProblems(p: PanelReport): string[] {
  const words = { address: 'Adresse', hours: 'Öffnungszeiten', website: 'Website', phone: 'Telefon', photos: 'Fotos' } as const;
  const gone = p.read < PANELS_ENOUGH ? [] : (Object.keys(words) as (keyof typeof words)[]).filter((k) => p[k] === 0).map((k) => words[k]);
  const all = p.read + p.lost + p.failed;
  const many = (n: number) => all >= PANELS_ENOUGH && n * 3 > all;
  return [
    ...(gone.length > 0 ? [`Bei ${p.read} Places fehlte überall: ${gone.join(', ')}. Vielleicht hat Google die Seite umgebaut.`] : []),
    ...(many(p.failed) ? [`${p.failed} von ${all} Places ließen sich nicht lesen.`] : []),
    ...(many(p.lost) ? [`${p.lost} von ${all} Places nicht wiedergefunden.`] : []),
  ];
}
