// Winning Places before launch (docs/tech/OUTREACH.md): where a Place stands, who is next, and the release's version.
// Pure, so it runs in node tests.

/**
 * The picture release's wording, as shown on mitda.de/claim/<code> (`site.claim.terms` in src/i18n/site.ts and
 * docs/tech/LEGAL.md "Bildfreigabe"). Bump it with every change to that text: a yes is stored with the version it was
 * given to, and a page still showing an older text is refused ('stale text').
 */
export const RELEASE_VERSION = 1;

/**
 * How we approach a Place. 'visit' = in person with the QR code, 'post' = a card by post or into the letterbox,
 * 'reply' = they wrote to us first, we answer where they wrote, 'mail' = a mail from the sheet, kept as the Place's
 * conversation (owner, 2026-12-21). Unasked mail to a business is advertising without consent (§ 7 Abs. 2 Nr. 2 UWG):
 * 'mail' is safe where they wrote first or agreed, and the owner's risk otherwise; the sheet says so.
 */
export const CHANNELS = ['visit', 'post', 'reply', 'mail'] as const;
export type Channel = (typeof CHANNELS)[number];

export type Stage = 'open' | 'asked' | 'yes' | 'account' | 'no';

type Row = { answer?: 'yes' | 'no' | null; askedAt?: number | null };

/** Where a Place stands. A Place with its own account is covered by the partner terms, whatever was answered before. */
export function stageOf(row: Row | null | undefined, hasAccount: boolean): Stage {
  if (hasAccount) return 'account';
  if (row?.answer) return row.answer;
  return row?.askedAt ? 'asked' : 'open';
}

export const FOLLOW_UP_DAYS = 5;
const DAY = 24 * 60 * 60 * 1000;

/** Asked, no answer for five days: time to try once more. */
export function isDue(row: Row | null | undefined, hasAccount: boolean, now: number) {
  return stageOf(row, hasAccount) === 'asked' && now - row!.askedAt! >= FOLLOW_UP_DAYS * DAY;
}

type Pick = Row & { anchor?: boolean; events: number; hasAccount: boolean };

/**
 * "Heute dran": a handful, not the whole list. Closest to the goal first: a yes without an account, then who is due
 * for a second try, then Places nobody has talked to (anchors, then by how many events they bring).
 */
export function todayPicks<P extends Pick>(rows: P[], now: number, limit = 5): P[] {
  const rank = (r: P) => {
    const stage = stageOf(r, r.hasAccount);
    if (stage === 'yes') return 0;
    if (isDue(r, r.hasAccount, now)) return 1;
    return stage === 'open' ? 2 : 9;
  };
  return rows
    .filter((r) => rank(r) < 9)
    .sort((a, b) => rank(a) - rank(b) || Number(!!b.anchor) - Number(!!a.anchor) || b.events - a.events)
    .slice(0, limit);
}

/** Letters and digits nobody mixes up when typing an address off a card (as on the sign, convex/lib/scans.ts). */
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const CODE_LENGTH = 10; // 31^10: the code alone lets its holder answer for the Place, so it must not be guessable

export const newCode = (random: () => number) => Array.from({ length: CODE_LENGTH }, () => ALPHABET[Math.floor(random() * ALPHABET.length)]).join('');

/** A typed or scanned code: lower case, nothing but the alphabet, the right length. null = no code. */
export function parseCode(raw: string) {
  const s = raw.trim().toLowerCase();
  return s.length === CODE_LENGTH && [...s].every((c) => ALPHABET.includes(c)) ? s : null;
}

export const LOG_MAX = 50;

/** The log keeps its newest entries. */
export function logged<E>(log: E[] | undefined, entry: E) {
  return [...(log ?? []), entry].slice(-LOG_MAX);
}
