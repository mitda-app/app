// A Place's link page, mitda.de/@handle (docs/tech/PLACE_LINK.md): its handle, its own links, its colour and what is
// counted on it. Pure, so it runs in node tests and in the client.

/**
 * The kinds of link a Place can add. A known kind brings its word and icon; `custom` carries the Place's own words.
 * `social`: a profile, on any platform; the page shows it as that platform's logo, told from the address (lib/socials.ts).
 * Since 1.50 the Place sets as many as it needs, in its own order, live at once and looked at afterwards (owner, 2026-12-15).
 */
export const LINK_KINDS = ['menu', 'booking', 'tickets', 'shop', 'social', 'custom'] as const;
export type LinkKind = (typeof LINK_KINDS)[number];
export type PageLink = { id: string; kind: LinkKind; label?: string; url: string };
export const MAX_LINKS = 12;
export const LABEL_MAX = 40;
export const LINE_MAX = 80;

/** What stands on top of the page: the next event, the deal, or the Place's first link. Each falls back to the next when there is none. */
export const LEADS = ['event', 'deal', 'link'] as const;
export type Lead = (typeof LEADS)[number];

const LINK_ID = /^[a-z0-9]{8}$/;
const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
/** A link's own id, so its taps stay with it when it moves or is renamed; `random` is Math.random. */
export const newLinkId = (random: () => number = Math.random) => Array.from({ length: 8 }, () => ID_ALPHABET[Math.floor(random() * ID_ALPHABET.length)]).join('');

/** A link someone typed, as lib/manage.ts `checkUrl` takes it: http(s), a host with a dot, no spaces. */
export const isUrl = (url: string) => url.length <= 500 && /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url);

/**
 * The links as a form sends them, cleaned: throws 'bad links' (not a list, too many, an unknown kind, a broken id, the
 * same id twice), 'bad url', 'bad label' (a `custom` link without words, or too many). A known kind's label is dropped.
 */
export function checkLinks(raw: readonly { id: string; kind: string; label?: string; url: string }[]): PageLink[] {
  if (!Array.isArray(raw) || raw.length > MAX_LINKS) throw new Error('bad links');
  const seen = new Set<string>();
  return raw.map((l) => {
    const kind = LINK_KINDS.find((k) => k === l.kind);
    if (!kind || !LINK_ID.test(l.id) || seen.has(l.id)) throw new Error('bad links');
    seen.add(l.id);
    const url = l.url.trim();
    if (!isUrl(url)) throw new Error('bad url');
    if (kind !== 'custom') return { id: l.id, kind, url };
    const label = (l.label ?? '').trim().replace(/\s+/g, ' ');
    if (label.length < 2 || label.length > LABEL_MAX) throw new Error('bad label');
    return { id: l.id, kind, label, url };
  });
}

/** The sentence under the name: trimmed, one line; undefined when empty; throws 'bad line' when too long. */
export function checkLine(raw: string | null | undefined) {
  const line = (raw ?? '').trim().replace(/\s+/g, ' ');
  if (line.length > LINE_MAX) throw new Error('bad line');
  return line || undefined;
}

/**
 * What of a save is new for us to look at: the ids of links that are new or lead somewhere else or say something else,
 * 'line' for a new sentence, 'logo' for a new picture. Taking something away or moving it is nothing to look at.
 */
export function pageChanges(before: { links?: readonly PageLink[]; line?: string; logo?: string }, after: { links?: readonly PageLink[]; line?: string; logo?: string }) {
  const old = new Map((before.links ?? []).map((l) => [l.id, l]));
  const out = (after.links ?? []).filter((l) => {
    const was = old.get(l.id);
    return !was || was.url !== l.url || was.kind !== l.kind || (was.label ?? '') !== (l.label ?? '');
  }).map((l) => l.id);
  if (after.line && after.line !== before.line) out.push('line');
  if (after.logo && after.logo !== before.logo) out.push('logo');
  return out;
}

/** What the page counts for the Place: a view, a real new follower, and a tap on each kind of row; a link's taps by its id ('l:<id>'). */
export const HIT_KINDS = ['view', 'event', 'deal', 'follow', 'followed', 'route', 'website', 'booking', 'phone', 'about'] as const;
export type HitKind = (typeof HIT_KINDS)[number] | `l:${string}`;
export const isHitKind = (s: string): s is HitKind => (HIT_KINDS as readonly string[]).includes(s) || (s.startsWith('l:') && LINK_ID.test(s.slice(2)));

/** Names that would read as us speaking. */
const RESERVED = new Set(['mitda', 'admin', 'support', 'hilfe', 'help', 'team', 'redaktion', 'official', 'offiziell', 'place', 'places', 'claim']);
const HANDLE = /^[a-z0-9](?:[a-z0-9._-]{1,28})[a-z0-9]$/;

/** A handle as typed ("@Weltecho", "weltecho "): lower case without the @; throws 'bad handle'. */
export function checkHandle(raw: string) {
  const handle = raw.trim().toLowerCase().replace(/^@/, '');
  if (!HANDLE.test(handle) || RESERVED.has(handle)) throw new Error('bad handle');
  return handle;
}

/** The path segment of mitda.de/@handle as a handle, or null when it is none (any other unknown address). */
export function parseHandle(segment: string) {
  let s = segment;
  try {
    s = decodeURIComponent(segment);
  } catch {}
  if (!s.startsWith('@')) return null;
  try {
    return checkHandle(s);
  } catch {
    return null;
  }
}

/** A first handle from the Place's name: "Café Linde" → "cafe-linde". '' when the name leaves nothing usable. */
export function suggestHandle(name: string) {
  const s = name
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
    .replace(/-+$/, '');
  return HANDLE.test(s) && !RESERVED.has(s) ? s : '';
}

/** A colour as typed ("#6b3fe0", "6B3FE0"): '#6B3FE0'; throws 'bad color'. */
export function checkColor(raw: string) {
  const hex = raw.trim().replace(/^#/, '').toUpperCase();
  if (!/^[0-9A-F]{6}$/.test(hex)) throw new Error('bad color');
  return `#${hex}`;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG contrast of two '#RRGGBB' colours. */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** How much white goes into a Place's colour for its ground: with it even black leaves ink text above 7:1. */
const SOFT = 0.78;

/**
 * The page's ground from the Place's own colour: that colour let down with white, as our category colours' soft tone is
 * to their strong one. Ink text is readable on it whatever the Place picked (tested), so no colour is ever refused.
 */
export function softTone(color: string) {
  return `#${rgb(color)
    .map((c) => Math.round(c + (255 - c) * SOFT).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

/** The hits per kind over the day counters from `since` (a 'YYYY-MM-DD') on. */
export function sumHits(rows: readonly { what: string; day: string; count: number }[], since: string) {
  const out: Record<string, number> = {};
  for (const r of rows) if (r.day >= since && isHitKind(r.what)) out[r.what] = (out[r.what] ?? 0) + r.count;
  return out;
}

/** One visitor counts once per Place, kind and day, as a sign's scan does (lib/scans.ts). */
export const hitOnceKey = (day: string, placeId: string, what: HitKind, ipHash: string) => `hit1:${day}:${placeId}:${what}:${ipHash}`;
