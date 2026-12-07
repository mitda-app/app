// A Place's printed sign (docs/tech/MANAGE.md "The sign"): its permanent address, what counts as a scan, and its words.
// Pure, so it runs in node tests.

export type SignSource = 'door' | 'table';
export const SIGN_SOURCES = ['door', 'table'] as const;

/** Letters and digits nobody mixes up when typing an address off a sign (no 0/o, 1/l/i). */
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const CODE_LENGTH = 5;

/** A new sign code; `random` is Math.random (seeded inside a mutation). */
export const newSignCode = (random: () => number) => Array.from({ length: CODE_LENGTH }, () => ALPHABET[Math.floor(random() * ALPHABET.length)]).join('');

/** The printed path: the door sign's is the code alone, the table card's carries a `t` after it. */
export const signPath = (code: string, source: SignSource) => `/s/${code}${source === 'table' ? 't' : ''}`;

/** What a typed or scanned path segment means; null when it is no sign address. Typed in capitals works too. */
export function parseSign(segment: string): { code: string; source: SignSource } | null {
  const s = segment.trim().toLowerCase();
  const table = s.length === CODE_LENGTH + 1 && s.endsWith('t');
  const code = table ? s.slice(0, CODE_LENGTH) : s;
  if (code.length !== CODE_LENGTH || [...code].some((c) => !ALPHABET.includes(c))) return null;
  return { code, source: table ? 'table' : 'door' };
}

/** Link previews, crawlers and scripts: they open the address, nobody stood in front of the sign. No user agent counts as one. */
export const isBot = (userAgent: string | null) =>
  !userAgent || /bot|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|embed|headless|lighthouse|curl|wget|python|node|okhttp|java\//i.test(userAgent);

/**
 * The counter that lets one visitor count once per sign and day: a reload or a way back and forth is still one scan.
 * `ipHash` is the salted hash the rate limits use; the row goes with them (convex/retention.ts).
 */
export const scanOnceKey = (day: string, placeId: string, source: SignSource, ipHash: string) => `scan1:${day}:${placeId}:${source}:${ipHash}`;

/** The scans per sign over the day counters from `since` (a 'YYYY-MM-DD') on. */
export function sumScans(rows: readonly { source: SignSource; day: string; count: number }[], since: string) {
  const out = { door: 0, table: 0 };
  for (const r of rows) if (r.day >= since) out[r.source] += r.count;
  return out;
}

/**
 * The words on the paper. Nothing about a deal, a price or "free": a deal can pause, paper cannot.
 * The name stands first, without an article: "vom Bar Satir" or "vom Die Fabrik" would be printed for good.
 */
export const SIGN_COPY = {
  de: { headline: ['Was geht', 'hier?'], line: (place: string) => `${place}: Programm und Öffnungszeiten. Ohne App.` },
  en: { headline: ['What’s on', 'here?'], line: (place: string) => `${place}: programme and opening hours. No app needed.` },
} as const;
export type SignLang = keyof typeof SIGN_COPY;

/** The longest name the paper prints in full; a longer one ends in "…". */
const SIGN_NAME_MAX = 80;
/** Up to this many characters the line fits three rows at its full size; a longer one is set smaller, on four. */
const SIGN_LINE_FULL = 70;

/**
 * The line under the headline, and whether it is set a step smaller: the sheet's height is fixed and the code keeps its
 * size, so a long name must not push anything off the paper (the A6 card has no room to spare).
 */
export function signLine(lang: SignLang, place: string) {
  const name = place.trim();
  // Cut after a whole word where there is one, and never with punctuation before the ellipsis.
  const cut = name.slice(0, SIGN_NAME_MAX - 1).replace(/\s+\S*$/, '').replace(/[\s,;:.–-]+$/, '');
  const text = SIGN_COPY[lang].line(name.length > SIGN_NAME_MAX ? `${cut}…` : name);
  return { text, small: text.length > SIGN_LINE_FULL };
}

/** Paper in millimetres: the door sign is A4 upright, the table card A6. */
export const SIGN_PAPER = { door: { width: 210, height: 297 }, table: { width: 105, height: 148 } } as const;
