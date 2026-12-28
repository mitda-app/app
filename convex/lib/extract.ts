// Reading events out of a source's page (docs/tech/FINDS.md "Reading a source"). Pure, so node:test loads it.
// Structured data first (iCal, schema.org JSON-LD); an LLM only reads pages that have neither, and every fact it
// returns must be backed by the page's own words (`backed`). Facts only, never the page's texts or pictures.
import { AWARENESS, signals } from './awareness.ts';
import { EVENT_CATEGORIES as EVENT_KEYS, PLACE_CATEGORIES } from './categories.ts';
import { checkDescription, copiedFrom } from './description.ts';
import { EVENTS_ONLY, type Hours } from './hours.ts';
import { elements, replaceComments, replaceElements, upToLastTag } from './html.ts';
import { readPhone } from './manage.ts';
import { parseOpeningHours } from './osmHours.ts';
import { fold } from './search.ts';
import { saidParts } from './subtitle.ts';
import { DAY, fromWallClock, localDate } from './time.ts';

/** What a source says about one event. Unset = the source doesn't say. Prices in euro cents. */
export type Fact = {
  key: string; // the source's own handle for the event: its uid, else its link, else title + day
  title: string; // as written: never split here, it makes the key and is what later reads are compared with
  name?: string; // the model's split of `title` (lib/subtitle.ts `saidParts`): the event's own name …
  subtitle?: string; // … and the rest. Unset where code read the page: the heuristic splits then (`partsOf`)
  startsAt: number;
  endsAt?: number;
  noTime?: boolean; // the source names a day only: startsAt is that day's 00:00
  venue?: string; // the place as the source writes it
  url?: string; // the event's own page
  ticketUrl?: string; // where its tickets are sold
  isFree?: boolean;
  priceMin?: number;
  priceMax?: number;
  ageMin?: number;
  cancelled?: boolean;
  categories?: string[]; // of EVENT_CATEGORIES
  setting?: 'indoor' | 'outdoor' | 'mixed';
  image?: string; // the event's own picture on the source's page
  imageCredit?: string; // who the page says made it; else the source is credited
  description?: string; // the model's own summary (`ownWords`), a draft for admins: never the source's text
};

/** What an event can be. The place kinds (bar, club, …) are for places. */
export const EVENT_CATEGORIES: readonly string[] = EVENT_KEYS;
const SETTINGS = ['indoor', 'outdoor', 'mixed'] as const;
// Length first, here and in `link`: the patterns take the square of a long hostile string.
const picture = (s: unknown) => (clean(s).length <= 500 && /^https:\/\/[^\s/]+\.[^\s/]+\/\S*$/.test(clean(s)) ? clean(s) : undefined);
// schema.org's own event types say what it is; plain `Event` says nothing.
const TYPE_CATEGORY: Record<string, string> = {
  ...{ MusicEvent: 'music', Festival: 'festival', DanceEvent: 'party', SportsEvent: 'sport', EducationEvent: 'workshop' },
  ...{ TheaterEvent: 'theater', ScreeningEvent: 'film', ExhibitionEvent: 'museum', VisualArtsEvent: 'museum', LiteraryEvent: 'talk', ComedyEvent: 'comedy', FoodEvent: 'food' },
};

// Characters nobody sees: soft hyphens and zero-width marks a page puts inside words ("Dou­ble"). The model drops
// them, so a title with them would never be found on the page; out of everything we read and everything it says.
const HIDDEN = /[­​‌⁠﻿]/g;
const clean = (s: unknown) => (typeof s === 'string' ? s.replace(HIDDEN, '').replace(/\s+/g, ' ').trim() : '');
const link = (s: unknown) => (clean(s).length <= 500 && /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(clean(s)) ? clean(s) : undefined);
const cents = (euros: unknown) => {
  const n = typeof euros === 'string' ? (euros.trim() ? Number(euros.replace(',', '.')) : NaN) : euros; // Number('') is 0: no price is not "free"
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n < 10_000 ? Math.round(n * 100) : undefined;
};
/** "Karaoke Night|2026-12-05": the handle of an event whose source gives it none. A moved date is then a new event. */
const madeKey = (title: string, startsAt: number, tz: string) => `${fold(title).replace(/[^a-z0-9]/g, '')}|${localDate(startsAt, tz)}`;

/**
 * A date as sources write it: ISO with an offset or Z (an instant), ISO or iCal without one (the city's wall clock),
 * or a day alone. Null for anything else.
 */
export function parseWhen(raw: string, tz: string): { at: number; noTime?: true } | null {
  const m = /^(\d{4})-?(\d{2})-?(\d{2})(?:[T ](\d{2}):?(\d{2})(?::?\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.exec(raw.trim());
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  if (m[4] === undefined) return { at: fromWallClock(y, mo, d, 0, tz), noTime: true };
  if (+m[4] > 23 || +m[5] > 59) return null;
  if (!m[6]) return { at: fromWallClock(y, mo, d, +m[4], tz, +m[5]) };
  const offset = m[6] === 'Z' ? 0 : (m[6][0] === '-' ? -1 : 1) * (+m[6].slice(1, 3) * 60 + +m[6].slice(-2));
  return { at: Date.UTC(y, mo - 1, d, +m[4], +m[5]) - offset * 60_000 };
}

// Named entities German pages still use; numeric ones are decoded as they are.
const ENTITIES: Record<string, string> = {
  ...{ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', euro: '€' },
  ...{ auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', eacute: 'é', egrave: 'è' },
};
const decode = (s: string) =>
  s
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, e: string) => {
      if (e === 'shy') return '';
      if (e[0] !== '#') return ENTITIES[e] ?? ENTITIES[e.toLowerCase()] ?? all;
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : all;
    })
    .replace(HIDDEN, '');

/** The page without scripts, styles and comments. Every step on a page is linear (lib/html.ts): pages are strangers'. */
const unscripted = (html: string) => replaceComments(replaceElements(html, /<(script|style|noscript|svg|template)\b[^>]*>/gi, () => ' '), ' ');
const untagged = (html: string) => upToLastTag(html, (s) => s.replace(/<[^>]+>/g, ' '));

/** What a visitor reads on the page: no scripts, styles or tags, one space between words. */
export const pageText = (html: string) =>
  decode(untagged(unscripted(html)))
    .replace(/\s+/g, ' ')
    .trim();

const attr = (tag: string, name: string) => new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag)?.slice(1).find((x) => x !== undefined);
/** An address as the page's markup writes it: absolute, http(s), no fragment, no brackets (they end a mark). */
function abs(raw: string | null | undefined, base: string) {
  try {
    const u = new URL(decode(clean(raw)), base);
    u.hash = '';
    return /^https?:$/.test(u.protocol) ? u.toString().replace(/\(/g, '%28').replace(/\)/g, '%29') : undefined;
  } catch {
    return undefined;
  }
}

/**
 * `pageText` with the page's links and pictures kept, for the model: `[text](address)` and `![description](address)`.
 * Pictures: <img> (also lazy ones) and CSS backgrounds set on the tag. Checks never run on this: its addresses hold
 * numbers and words the page does not show.
 */
export function pageMarkup(html: string, base: string) {
  const img = (src: string | undefined, alt = '') => {
    const u = src ? abs(src, base) : undefined;
    return u && !/\.svg(\?|$)/i.test(u) ? ` ![${clean(alt).replace(/[[\]]/g, '')}](${u}) ` : ' ';
  };
  const here = abs(base, base);
  const pictured = upToLastTag(unscripted(html), (s) =>
    s
      .replace(/<img\b[^>]*>/gi, (tag) => img(attr(tag, 'data-src') ?? attr(tag, 'data-lazy-src') ?? attr(tag, 'src') ?? attr(tag, 'srcset')?.trim().split(/\s/)[0], attr(tag, 'alt')))
      // Each tag once, then its style: one pattern for both backtracks through every tag that has none.
      .replace(/<[a-z][^>]*>/gi, (tag) => (/\sstyle\s*=/i.test(tag) ? tag + img(/url\(\s*(?:'([^']+)'|"([^"]+)"|([^)\s]+))/i.exec(decode(attr(tag, 'style') ?? ''))?.slice(1).find(Boolean)) : tag)),
  );
  const linked = replaceElements(pictured, /<(a)\b[^>]*>/gi, (tag, inner) => {
    const u = abs(attr(tag, 'href'), base);
    return u && u !== here ? ` [${inner}](${u}) ` : ` ${inner} `;
  });
  return decode(untagged(linked))
    .replace(/\s+/g, ' ')
    .trim();
}

/** A string of the model's without the markup's link notation: what the page shows. */
const unlink = (s: string) => s.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');

/**
 * The addresses a markup holds: its pictures, and everything else it links to. Also by what they are called, for
 * `readFacts`: the link whose text is exactly this (`byText`), the picture described as this (`byAlt`), and the
 * picture that sits inside the link to an address (`inLink`). The first of each wins.
 */
export function marks(markup: string) {
  // Brackets end every part (`pageMarkup` writes none inside): linear on a page made of nothing but "![" or "](".
  const PICTURE = /!\[([^[\]]*)\]\(([^()]+)\)/g;
  const first = (pairs: [string, string][]) => new Map(pairs.filter(([k]) => k).reverse());
  const pics = [...markup.matchAll(PICTURE)];
  const images = new Set(pics.map((m) => m[2]));
  const links = new Set([...markup.matchAll(/\]\(([^()]+)\)/g)].map((m) => m[1]).filter((u) => !images.has(u)));
  const byAlt = first(pics.map((m) => [squash(m[1]), m[2]]));
  const byText = first([...markup.replace(PICTURE, ' ').matchAll(/\[([^[\]]*)\]\(([^()]+)\)/g)].map((m) => [squash(m[1]), m[2]]));
  const inLink = first([...markup.matchAll(/\[[^[\]]*!\[[^[\]]*\]\(([^()]+)\)[^[\]]*\]\(([^()]+)\)/g)].map((m) => [m[2], m[1]]));
  return { images, links, byAlt, byText, inLink };
}

type Json = Record<string, unknown>;
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : x == null ? [] : [x]);
const isEvent = (node: Json) => list(node['@type']).some((t) => typeof t === 'string' && /Event$/.test(t));

/** What the page's <script> blocks of a type hold (the type anywhere in the tag). */
const scripts = (html: string, type: RegExp) => [...elements(html, /<(script)[^>]*>/gi, (tag) => type.test(tag))].map((e) => e.inner);

/** Every schema.org Event in the page's JSON-LD blocks (also inside arrays and @graph). */
export function jsonLdEvents(html: string, tz: string): Fact[] {
  const nodes: Json[] = [];
  const walk = (x: unknown, depth = 0) => {
    if (depth > 6 || !x || typeof x !== 'object') return;
    if (Array.isArray(x)) return x.forEach((y) => walk(y, depth + 1));
    const node = x as Json;
    if (isEvent(node)) nodes.push(node);
    walk(node['@graph'], depth + 1);
    walk(node.itemListElement, depth + 1);
    walk(node.item, depth + 1);
    if (!isEvent(node)) walk(node.subEvent, depth + 1);
  };
  for (const body of scripts(html, /type=["']?application\/ld\+json/i)) {
    try {
      walk(JSON.parse(body));
    } catch {
      // one broken block doesn't hide the others
    }
  }
  return nodes.flatMap((n): Fact[] => {
    const title = decode(clean(n.name));
    const start = parseWhen(clean(n.startDate), tz);
    if (!title || !start) return [];
    const end = parseWhen(clean(n.endDate), tz);
    const offers = list(n.offers).filter((o): o is Json => !!o && typeof o === 'object');
    const prices = offers.flatMap((o) => [o.price, o.lowPrice, o.highPrice].map(cents)).filter((p): p is number => p !== undefined);
    const free = n.isAccessibleForFree === true || n.isAccessibleForFree === 'true' || (prices.length > 0 && Math.max(...prices) === 0);
    const venue = list(n.location).map((l) => (l && typeof l === 'object' ? decode(clean((l as Json).name)) : clean(l)))[0];
    const age = /^(\d{1,2})\s*(-|\+|$)/.exec(clean(n.typicalAgeRange));
    const url = link(n.url);
    const ticketUrl = offers.map((o) => link(o.url)).find((u) => u && u !== url);
    // image: a link, an ImageObject, or a list of either; the first usable one.
    const img = list(n.image)
      .map((i) => (i && typeof i === 'object' ? { url: picture((i as Json).url ?? (i as Json).contentUrl), node: i as Json } : { url: picture(i), node: null }))
      .find((i) => i.url);
    const by = (x: unknown) => (x && typeof x === 'object' ? decode(clean((x as Json).name)) : decode(clean(x)));
    const credit = img?.node ? clean(img.node.creditText) || by(img.node.creator) || by(img.node.copyrightHolder) : '';
    const categories = [...new Set(list(n['@type']).flatMap((t) => (typeof t === 'string' && TYPE_CATEGORY[t] ? [TYPE_CATEGORY[t]] : [])))];
    return [
      {
        key: url || clean(n['@id']) || madeKey(title, start.at, tz),
        title,
        startsAt: start.at,
        ...(start.noTime && { noTime: true }),
        ...(end && !end.noTime && end.at > start.at && { endsAt: end.at }),
        ...(venue && { venue }),
        ...(url && { url }),
        ...(ticketUrl && { ticketUrl }),
        ...(free ? { isFree: true } : prices.length > 0 && { isFree: false, priceMin: Math.min(...prices), priceMax: Math.max(...prices) }),
        ...(age && +age[1] <= 21 && { ageMin: +age[1] }),
        ...(/Cancelled/i.test(clean(n.eventStatus)) && { cancelled: true }),
        ...(categories.length > 0 && { categories }),
        ...(img?.url && { image: img.url, ...(credit && { imageCredit: credit.slice(0, 80) }) }),
      },
    ];
  });
}

/**
 * Events a page keeps in embedded data instead of in what it shows (a ticket shop built on Next.js, any
 * <script type="application/json">): every object with a name and a start date. Its page is the link the object
 * gives, or the page's own link that ends in its slug.
 * shortcut: the field names seen so far (vivenu); add a name here when a shop calls them something else.
 */
export function dataEvents(html: string, tz: string, base: string): Fact[] {
  const when = (n: Json) => parseWhen(clean(n.start ?? n.startDate ?? n.startsAt ?? n.start_date), tz);
  const named = (x: unknown) => decode(clean(x && typeof x === 'object' ? (x as Json).name : x));
  const nodes: Json[] = [];
  const walk = (x: unknown, depth = 0) => {
    if (depth > 12 || !x || typeof x !== 'object' || nodes.length >= 500) return;
    if (Array.isArray(x)) return x.forEach((y) => walk(y, depth + 1));
    const node = x as Json;
    if (named(node.name ?? node.title) && when(node)) return void nodes.push(node); // not into it: its child events are its own dates
    Object.values(node).forEach((y) => walk(y, depth + 1));
  };
  for (const body of scripts(html, /type=["']?application\/json/i)) {
    try {
      walk(JSON.parse(body));
    } catch {
      // one broken block doesn't hide the others
    }
  }
  if (nodes.length === 0) return [];
  const links = [...marks(pageMarkup(html, base)).links];
  return nodes.map((n): Fact => {
    const title = named(n.name ?? n.title);
    const start = when(n)!;
    const noTime = start.noTime || n.showStartTime === false; // the shop hides the hour: not set yet
    const end = noTime ? null : parseWhen(clean(n.end ?? n.endDate ?? n.endsAt ?? n.end_date), tz);
    const slug = clean(n.url ?? n.slug);
    const url = link(slug) ?? (slug.length >= 4 ? links.find((u) => u.endsWith(`/${slug}`)) : undefined);
    const venue = named(n.locationName ?? n.venue ?? n.location);
    const price = cents(n.startingPrice ?? n.minPrice ?? n.priceMin);
    const image = picture(n.image ?? n.imageUrl);
    return {
      key: url || madeKey(title, start.at, tz),
      title,
      startsAt: start.at,
      ...(noTime && { noTime: true }),
      ...(end && !end.noTime && end.at > start.at && { endsAt: end.at }),
      ...(venue && { venue }),
      ...(url && { url }),
      ...(price !== undefined && price > 0 && { isFree: false, priceMin: price, priceMax: price }),
      ...(image && { image }),
    };
  });
}

export const isIcal = (body: string) => /^\s*BEGIN:VCALENDAR/i.test(body);

/**
 * Every VEVENT of an iCal feed.
 * shortcut: a repeating event (RRULE) is read as its first date only; expand the rule when a venue's feed relies on it.
 */
export function icalEvents(body: string, tz: string): Fact[] {
  const lines = body.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const text = (s: string) => clean(s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1'));
  const out: Fact[] = [];
  let ev: Record<string, string> | null = null;
  for (const line of lines) {
    if (/^BEGIN:VEVENT/i.test(line)) ev = {};
    else if (/^END:VEVENT/i.test(line) && ev) {
      const title = text(ev.SUMMARY ?? '');
      const start = parseWhen(ev.DTSTART ?? '', tz);
      const end = parseWhen(ev.DTEND ?? '', tz);
      if (title && start) {
        const url = link(ev.URL);
        const venue = text(ev.LOCATION ?? '');
        out.push({
          key: clean(ev.UID) || url || madeKey(title, start.at, tz),
          title,
          startsAt: start.at,
          ...(start.noTime && { noTime: true }),
          ...(end && !end.noTime && end.at > start.at && { endsAt: end.at }),
          ...(venue && { venue }),
          ...(url && { url }),
          ...(/^CANCELLED/i.test(ev.STATUS ?? '') && { cancelled: true }),
        });
      }
      ev = null;
    } else if (ev) {
      const m = /^([A-Za-z-]+)(?:;[^:]*)?:(.*)$/.exec(line); // parameters (TZID, VALUE=DATE) are not needed: the value's shape says it
      if (m && !(m[1].toUpperCase() in ev)) ev[m[1].toUpperCase()] = m[2].trim();
    }
  }
  return out;
}

// --- Pages without structured data: what the LLM returns, checked against the page ---

/** One event as the model reports it (convex/finder.ts asks for exactly this shape). */
export type Read = {
  title: string;
  name?: string | null; // the title's parts as the model sees them, both copied out of `title`
  subtitle?: string | null;
  date: string; // 'YYYY-MM-DD'
  time?: string | null; // 'HH:MM', the city's wall clock
  endTime?: string | null;
  venue?: string | null;
  url?: string | null;
  ticketUrl?: string | null;
  image?: string | null; // the event's own picture, one of the page's
  free?: boolean | null;
  priceMin?: number | null; // euros
  priceMax?: number | null;
  ageMin?: number | null;
  cancelled?: boolean | null;
  categories?: string[] | null; // of EVENT_CATEGORIES, the model's judgement (`ours`)
  setting?: string | null; // 'outdoor' only when the page says open air
  quote: string; // the page's own words that state the day (and the time)
  summary?: string | null; // the model's own words about the event: becomes `description` only through `ownWords`
};

/** The model's summary as a description draft, or nothing: it must pass `checkDescription` and not repeat the page word for word. */
export function ownWords(said: unknown, text: string) {
  if (typeof said !== 'string') return undefined;
  try {
    const s = checkDescription(said);
    return s && !copiedFrom(s, text) ? s : undefined;
  } catch {
    return undefined; // too long or with a link: a draft is worth nothing then
  }
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez'];
const EN_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const squash = (s: string) => fold(s.replace(HIDDEN, '')).replace(/\s+/g, ' ').trim(); // fold turns "März" into "marz": MONTHS is written that way
// Brackets are the markup's, not the page's: the model copies them into a quote ("[ Loriot Abend ]", fritz-theater).
const bare = (s: string) => squash(s.replace(/[[\]]/g, ' '));
/** `fn` remembering its last answer: every read of a page is checked against the same page. */
const lastOf = <T>(fn: (s: string) => T) => {
  let last: { s: string; v: T } | undefined;
  return (s: string) => (last?.s === s ? last.v : (last = { s, v: fn(s) }).v);
};
const bareText = lastOf(bare);
const bareMarkup = lastOf(bare);

/**
 * Is what the model says on the page? Its quote and the title must be there word for word, the quote must hold the day
 * and (if a time is claimed) the hour, and the month must be in the quote or at least on the page (a "Dezember" heading).
 * A model that invents an event, or reads the wrong day, fails here and the event is dropped.
 */
export function backed(r: Read, text: string, markup = '') {
  const hay = bareText(text);
  const quote = bare(unlink(r.quote ?? ''));
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(r.date ?? '');
  // A list under day headings states the day once and the hour per event: the model quotes both as one. Such a quote
  // holds when it splits into two pieces of the page, the second standing after the first (weltecho.eu, 74 events).
  const cut = (at: number) => at > 2 && quote.length - at > 3 && hay.includes(quote.slice(0, at)) && hay.indexOf(quote.slice(at + 1), hay.indexOf(quote.slice(0, at))) >= 0;
  const quoted = hay.includes(quote) || [...quote].some((c, i) => c === ' ' && cut(i));
  // A long title the page shows cut off ("FLOWERS & FABINI feat. Babett Niclas & ...", weltecho.eu) stands whole in a
  // link's or picture's description: that counts for the title, and only for it.
  const title = bare(unlink(r.title ?? ''));
  if (!date || quote.length < 5 || !quoted || !(hay.includes(title) || bareMarkup(markup).includes(title))) return false;
  const nums = (s: string) => (s.match(/\d+/g) ?? []).map(Number);
  const [month, day] = [+date[2], +date[3]];
  if (!nums(quote).includes(day)) return false;
  const names = [MONTHS[month - 1], EN_MONTHS[month - 1]];
  const hasMonth = (s: string) => names.some((n) => new RegExp(`\\b${n}`).test(s)) || new RegExp(`\\b0?${day}\\.\\s?0?${month}\\b`).test(s);
  if (!hasMonth(quote) && !hasMonth(hay)) return false;
  return !r.time || nums(quote).includes(+r.time.slice(0, 2));
}

/**
 * A date the page writes without a year is the nearest one, not always the next: in December "12. Sep" was this year's
 * (imaginepub-chemnitz.de, a year of past evenings read as next year's). The model is told to take the next; when that is
 * over half a year away and the page nowhere says that year (a copyright line aside), the read moves back a year.
 * shortcut: a programme out more than half a year ahead without any year on its page counts as past until its text changes.
 */
export function nearestYear(r: Read, text: string, today: string): Read {
  const year = +(r.date ?? '').slice(0, 4);
  if (!year || Date.parse(r.date) - Date.parse(today) <= 183 * DAY) return r;
  const said = text.replace(/(©|\(c\)|copyright)\D{0,40}(\d{4}\s?[-–]\s?)?\d{4}/gi, ' ');
  const written = new RegExp(`(^|\\D)${year}(\\D|$)|\\d\\.\\s?${String(year).slice(2)}(\\D|$)`);
  return written.test(said) ? r : { ...r, date: `${year - 1}${r.date.slice(4)}` };
}

/**
 * What the model says beyond the event itself, each checked on its own and dropped when the page does not say it: a
 * link or a picture that is not one of the page's, a price or an age whose number is nowhere on the page, "free"
 * without such a word. `text` is what the page shows; `page` the addresses of its markup (`pageMarkup`).
 */
function extras(r: Pick<Read, 'url' | 'ticketUrl' | 'image' | 'free' | 'priceMin' | 'priceMax' | 'ageMin'>, text: string, page: ReturnType<typeof marks>, base: string) {
  const on = (raw: string | null | undefined, set: Set<string>) => [abs(raw, base)].find((u) => u !== undefined && set.has(u));
  const url = link(on(r.url, page.links));
  const ticketUrl = link(on(r.ticketUrl, page.links));
  const image = picture(on(r.image, page.images));
  const says = (n: number) => new RegExp(`(^|\\D)${Math.floor(n)}(\\D|$)`).test(text); // the number stands on the page
  const euros = [r.priceMin, r.priceMax].filter((n): n is number => typeof n === 'number');
  const priced = euros.length > 0 && euros.every(says);
  const [min, max] = priced ? [cents(r.priceMin ?? undefined), cents(r.priceMax ?? undefined)] : [undefined, undefined];
  const low = min ?? max;
  const free = r.free === true && /\bfrei(e[rnm]?)?\b|kostenlos|gratis|umsonst|free\b/i.test(text); // not "Freitag"
  return {
    ...(url && { url }),
    ...(ticketUrl && ticketUrl !== url && { ticketUrl }),
    ...(free ? { isFree: true } : low !== undefined && low > 0 && { isFree: false, priceMin: low, priceMax: Math.max(low, max ?? low) }),
    ...(Number.isInteger(r.ageMin) && r.ageMin! >= 0 && r.ageMin! <= 21 && says(r.ageMin!) && { ageMin: r.ageMin! }),
    ...(image && { image }),
  };
}

/**
 * The model's events that the page backs, as facts. `base` resolves relative links. Every extra it reports is checked
 * on its own and dropped (the event stays) when the page does not say it (`extras`), also "cancelled" without such a
 * word and a category we don't have.
 */
export function readFacts(reads: Read[], text: string, markup: string, tz: string, base: string, cuts: readonly string[] = []): Fact[] {
  const page = marks(markup);
  const facts = reads.flatMap((r): Fact[] => {
    if (!backed(r, text, markup)) return [];
    const start = parseWhen(r.time ? `${r.date}T${r.time}` : r.date, tz);
    const title = clean(unlink(r.title));
    if (!start || title.length < 2) return [];
    let end = r.time && r.endTime ? parseWhen(`${r.date}T${r.endTime}`, tz)?.at : undefined;
    if (end !== undefined && end <= start.at) end += DAY; // "22:00–05:00" ends the next morning
    const categories = ours(r.categories);
    const setting = SETTINGS.find((s) => s === r.setting);
    // The model often leaves the addresses out after the first few events of a long list. Code finds what it can:
    // the link whose text is the title, and the picture described as the title or sitting inside that link.
    const { ticketUrl, ...said } = extras(r, text, page, base);
    const name = squash(title);
    const url = said.url ?? link(page.byText.get(name));
    const image = said.image ?? picture(page.byAlt.get(name) ?? (url ? page.inLink.get(url) : undefined));
    const description = ownWords(r.summary, text); // not part of `backed`: it is a draft for admins, not a fact
    return [
      {
        // shortcut: title + day, never the link, so the finds made before the model saw links keep their handle; a moved
        // date is then a new event. Key by the link (and re-key the old finds) when that hurts.
        key: madeKey(title, start.at, tz),
        title,
        ...saidParts(title, r.name, r.subtitle, cuts), // name + subtitle, only when the written title backs them
        startsAt: start.at,
        ...(start.noTime && { noTime: true }),
        ...(end !== undefined && { endsAt: end }),
        ...(clean(r.venue) && { venue: clean(r.venue) }),
        ...said,
        ...(url && { url }),
        ...(ticketUrl && ticketUrl !== url && { ticketUrl }),
        ...(image && { image }),
        ...(r.cancelled === true && /abgesagt|f(ä|ae)llt aus|entf(ä|ae)llt|cancel/i.test(text) && { cancelled: true }),
        ...(categories.length > 0 && { categories }),
        ...(setting && (setting === 'indoor' || /open.?air|drau(ß|ss)en|outdoor|im freien|biergarten|hof\b|garten/i.test(text)) && { setting }),
        ...(description && { description }),
      },
    ];
  });
  // A second showing on the same day (theater: "Der Feuervogel" at 10:00 and 13:00) is an event of its own: the earliest
  // keeps the plain handle, so finds made before this keep theirs, and each later one carries its start.
  // shortcut: once the page stops listing the earlier showing, the later one takes the plain handle and reads as a moved
  // start ("Änderung", always asked); key by the link when that hurts.
  const first = new Map<string, number>();
  for (const f of [...facts].sort((a, b) => a.startsAt - b.startsAt)) if (!first.has(f.key)) first.set(f.key, f.startsAt);
  return facts.map((f) => (f.startsAt === first.get(f.key) ? f : { ...f, key: `${f.key}|${f.startsAt}` }));
}

/** The model's categories that are ours, at most 3. */
const ours = (list: string[] | null | undefined) => [...new Set((list ?? []).filter((c) => EVENT_CATEGORIES.includes(c)))].slice(0, 3);

/** What the model reports about one event from the event's own page (convex/finder.ts `detail`). */
export type Detail = Pick<Read, 'ticketUrl' | 'image' | 'free' | 'priceMin' | 'priceMax' | 'ageMin' | 'summary' | 'name' | 'subtitle' | 'categories'> & {
  fitAgeMin?: number | null; // the ages it suits best: the model's judgement, not a fact (docs/tech/RANKING.md)
  fitAgeMax?: number | null;
};

/** The model's details the event's page backs (`extras`), and its "suits best" ages when they make a range. */
export function detailFacts(d: Detail, text: string, markup: string, base: string): Pick<Fact, 'ticketUrl' | 'image' | 'isFree' | 'priceMin' | 'priceMax' | 'ageMin' | 'description' | 'categories'> & { fitAgeMin?: number; fitAgeMax?: number } {
  const age = (n: unknown) => (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 99 ? n : undefined);
  const [from, to] = [age(d.fitAgeMin), age(d.fitAgeMax)];
  const fit = (from !== undefined || to !== undefined) && (from === undefined || to === undefined || from <= to);
  const description = text ? ownWords(d.summary, text) : undefined; // without a page of its own there is nothing to sum up
  const categories = ours(d.categories); // a judgement like the ages: also without a page, from the title
  return { ...extras(d, text, marks(markup), base), ...(fit && { fitAgeMin: from, fitAgeMax: to }), ...(description && { description }), ...(categories.length > 0 && { categories }) };
}

// --- A venue's own website (convex/finder.ts `website`) ---

/** Does this page list events? Calendar data, or at least two dates in what it shows ("12.12.", "5. Dez"). */
export function listsEvents(body: string, tz: string, base: string) {
  if (isIcal(body) || jsonLdEvents(body, tz).length > 0 || dataEvents(body, tz, base).length > 0) return true;
  return (squash(pageText(body)).match(new RegExp(`\\b\\d{1,2}\\.\\s?(\\d{1,2}\\.|${MONTHS.join('|')})`, 'g')) ?? []).length >= 2;
}

/**
 * What the model says about a venue's website, checked: its weekly hours (OpenStreetMap syntax) must be ones we can
 * read for sure and every hour in them must stand on the page; "opens for its events only" must be a sentence of the page
 * that speaks of events; the events page must be this page or one it links to.
 */
export function websiteFacts(said: { openingHours?: string | null; eventsOnly?: string | null; eventsUrl?: string | null }, text: string, markup: string, base: string): { hours?: Hours; eventsUrl?: string } {
  const hours = clean(said.openingHours);
  const week = hours ? parseOpeningHours(hours) : null;
  const always = hours !== '24/7' || /24 ?\/ ?7|24 (stunden|std|hours)|rund um die uhr|jederzeit|durchgehend|tag und nacht|around the clock|at any time|always open/.test(bare(text));
  const stated = always && (hours.match(/\d{1,2}(?=:)/g) ?? []).every((h) => +h === 24 || new RegExp(`(^|\\D)0?${+h}(\\D|$)`).test(text));
  const quote = bare(clean(said.eventsOnly));
  const only = /veranstalt|event|konzert|concert|vorstellung|show|part(y|ies)/.test(quote) && bare(text).includes(quote);
  const u = clean(said.eventsUrl) ? abs(said.eventsUrl, base) : undefined; // an empty address would resolve to the page itself
  const own = u !== undefined && (u === abs(base, base) || marks(markup).links.has(u)) && !/\/\/[^/]*(facebook|instagram)\.com\//.test(u);
  return { ...(week && stated ? { hours: { week } } : only && { hours: EVENTS_ONLY }), ...(own && { eventsUrl: u }) };
}

// What a venue's website may say besides hours and events, one entry each, with the words that say it (convex/finder.ts `WEBSITE_PROMPT`).
export const SITE_FACTS = ['kind', 'setting', 'priceLevel', 'tag', 'ageMin', 'ageMax', 'booking', 'phone', 'address', 'awareness'] as const;
export const PLACE_TAGS = ['solo', 'free', 'alcohol_free_friendly', 'student'] as const;
export type SiteSaid = { categories?: string[]; setting?: 'indoor' | 'outdoor' | 'mixed'; priceLevel?: number; tags?: string[]; ageMin?: number; ageMax?: number; bookingUrl?: string; phone?: string; address?: string; awareness?: string[] };
// All of these read a `bare` quote: lower case, no umlauts, "ss" for "ß".
const OUTSIDE = /open.?air|drauss|outdoor|outside|im freien|garten|garden|terrasse|terrace|freisitz|hof\b|strand|beach|park|wiese|dach/;
const FREE = /frei|kostenlos|gratis|free/;
const TAG_WORDS: Record<(typeof PLACE_TAGS)[number], RegExp> = { solo: /allein|solo|einzel|alone|tresen|theke|counter|stammtisch|gemeinsam|gemeinschaft|gesprach|kennenlern|communal/, free: FREE, alcohol_free_friendly: /alkoholfrei|ohne alkohol|alcohol.?free|non.?alcoholic|mocktail|limo|saft|smoothie|kombucha|tee|juice/, student: /student|studi|campus|\buni|azubi/ };
const MAX_KINDS = 3; // more says nothing any more
const DISCOUNT = /kind|child|kids|ermass|rabatt|discount|frei|free|eintritt|€|euro/; // "Kinder bis 6 frei" is no age lock

/** Those entries, checked: the words must stand on the page and speak of the fact; a link, number or address must be the page's own. */
export function siteSaid(entries: unknown, text: string, markup: string, base: string): SiteSaid {
  const hay = bare(text);
  const plain = (s: string) => s.replace(/,/g, ' ').replace(/ +/g, ' ').trim();
  const digits = (s: string) => s.replace(/\(0\)/g, '').replace(/[\s/().–-]/g, '');
  const out: SiteSaid = {};
  for (const e of (Array.isArray(entries) ? entries : []) as { fact?: unknown; value?: unknown; quote?: unknown }[]) {
    const [value, quote] = [clean(e?.value), bare(clean(e?.quote))];
    const says = (re: RegExp) => quote.length > 2 && hay.includes(quote) && re.test(quote);
    const n = /^\d{1,2}$/.test(value) ? +value : -1;
    if (e?.fact === 'kind') {
      if ((PLACE_CATEGORIES as readonly string[]).includes(value) && says(/./)) out.categories = [...new Set([...(out.categories ?? []), value])].slice(0, MAX_KINDS);
    } else if (e?.fact === 'setting') {
      const setting = SETTINGS.find((s) => s === value);
      if (setting && says(setting === 'indoor' ? /./ : OUTSIDE)) out.setting = setting;
    } else if (e?.fact === 'priceLevel') {
      if (n >= 0 && n <= 3 && says(n === 0 ? FREE : /\d|€|preis|gunstig|price|cheap/)) out.priceLevel = n;
    } else if (e?.fact === 'tag') {
      const tag = PLACE_TAGS.find((k) => k === value);
      if (tag && says(TAG_WORDS[tag])) out.tags = [...new Set([...(out.tags ?? []), tag])];
    } else if (e?.fact === 'ageMin' || e?.fact === 'ageMax') {
      if (n > 0 && says(new RegExp(`(^|\\D)${n}(\\D|$)`)) && !DISCOUNT.test(quote)) out[e.fact] = n;
    } else if (e?.fact === 'awareness') {
      if ((AWARENESS as readonly string[]).includes(value) && says(/./)) out.awareness = signals(out.awareness, [value]);
    } else if (e?.fact === 'booking') {
      const url = value ? abs(value, base) : undefined;
      if (url && url.length <= 500 && /^https?:/.test(url) && marks(markup).links.has(url) && !/\/\/[^/]*(facebook|instagram)\.com\//.test(url)) out.bookingUrl = url;
    } else if (e?.fact === 'phone') {
      const phone = readPhone(value);
      if (phone && digits(text).includes(digits(value))) out.phone = phone;
    } else if (e?.fact === 'address') {
      if (value.length >= 5 && value.length <= 200 && /\d/.test(value) && plain(hay).includes(plain(bare(value)))) out.address = value;
    }
  }
  if (out.ageMin !== undefined && out.ageMax !== undefined && out.ageMin > out.ageMax) delete out.ageMax;
  return out;
}

/**
 * One fact per key and start (a page that lists an event twice), soonest first. Another date under the same key (a
 * JSON-LD event's link, the UID of an iCal series) is an event of its own: as in `readFacts`, the earliest keeps the
 * plain key and each later one carries its start.
 */
export function uniqueFacts(facts: Fact[]) {
  const byKey = new Map<string, Fact>();
  for (const f of [...facts].sort((a, b) => a.startsAt - b.startsAt)) {
    const first = byKey.get(f.key);
    const key = !first || first.startsAt === f.startsAt ? f.key : `${f.key}|${f.startsAt}`;
    if (!byKey.has(key)) byKey.set(key, key === f.key ? f : { ...f, key });
  }
  return [...byKey.values()];
}
