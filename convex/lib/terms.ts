// The legal texts' versions and who has to agree to which (docs/tech/LEGAL.md "Changing a text"). Pure, shared by server
// and client. The versions live in `legalTexts` (convex/legal.ts); the first of each is in the code (lib/legalTexts.ts).
import type { Block } from './legalTexts.ts';
import { CITY_TZ, DAY, fromWallClock, localDate, wallClock } from './time.ts';

type Lang = 'de' | 'en';
export const LEGAL_DOCS = ['partners', 'terms', 'privacy', 'imprint'] as const;
export type LegalDoc = (typeof LEGAL_DOCS)[number];
/** `version`: the day it starts to apply, 'YYYY-MM-DD' (the first ones 'YYYY-MM'). `de`, `en`: what changed. `sections`: the headings of what did. */
export type LegalVersion = { version: string; sections: string[] } & Record<Lang, string>;

/** The version every text began with. Accounts from before versions were stored agreed to it. */
export const FIRST: LegalVersion = { version: '2026-12', sections: [], de: 'Die erste Fassung.', en: 'The first version.' };
/** What changed, in words: it is also the body of an announcement, which holds this much. */
export const SUMMARY_MAX = 200;

/** Partnerbedingungen § 12: "mindestens 30 Tage vorher". */
export const NOTICE = 30 * DAY;
/** A partner who has not answered hears it once more this long before the gate. */
export const WARN = 7 * DAY;

/** Whether this account has yet to agree to `current`, the newest version. */
export const termsDue = (user: { terms?: { version: string } }, current: string) => (user.terms?.version ?? FIRST.version) < current;

/** Midnight in the city on the day a version starts. */
export function startOf(version: string) {
  const [y, m, d = 1] = version.split('-').map(Number);
  return fromWallClock(y, m, d, 0, CITY_TZ);
}

/** When a version applies to a partner told at `at`: its own day, and never before the notice period is over. */
export const appliesFrom = (version: string, at: number) => Math.max(startOf(version), at + NOTICE);

/**
 * How a venue was told about changed Partnerbedingungen. `at`: when the 30 days began, with the first mail the sender
 * took (`mail`) or when an owner had it on screen (`app`). `mails`: the sender's ids, to know a bounce. `bounced`: no
 * address works. `warned`: the reminder went out.
 */
export type TermsNotice = { version: string; at?: number; how?: 'mail' | 'app'; mails: string[]; bounced?: boolean; warned?: boolean };
type Partner = { isHouse?: boolean; terms?: { version: string }; termsNotice?: TermsNotice };

/** From when a venue waits for an owner's yes: 0 = now (it never gave one), a time (told of a change), null = no date yet or nothing to do. */
export function termsFrom({ isHouse, terms, termsNotice: n }: Partner): number | null {
  if (isHouse) return null;
  if (!terms) return 0;
  return n?.at === undefined || n.version <= terms.version ? null : appliesFrom(n.version, n.at);
}
/** The gate: the server refuses its changes, Mein Place shows the terms instead of the tabs. */
export const termsBlock = (o: Partner, now: number) => (termsFrom(o) ?? Infinity) <= now;

/** Where a venue stands with the newest version, for the dashboard. `open`: nobody there knows yet. */
export type PartnerState = 'yes' | 'gate' | 'told' | 'open' | 'new';
export function partnerState(o: Partner, current: string, now: number): PartnerState {
  if (!o.terms) return 'new';
  if (o.terms.version >= current) return 'yes';
  if (termsBlock(o, now)) return 'gate';
  return o.termsNotice?.version === current && o.termsNotice.at !== undefined ? 'told' : 'open';
}

/** What a mail that came back leaves: the clock it started stops, unless another mail arrived or an owner saw it in the app. */
export function afterBounce(n: TermsNotice, mailId: string): TermsNotice {
  const mails = n.mails.filter((id) => id !== mailId);
  if (mails.length) return { ...n, mails };
  return n.how === 'app' ? { ...n, mails, bounced: true } : { version: n.version, mails, bounced: true };
}

// --- The text as the dashboard edits it: "## " starts a section, an empty line a paragraph ---

export const textOf = (blocks: Block[]) => blocks.map((b) => [...(b.heading ? [`## ${b.heading}`] : []), ...b.body].join('\n\n')).join('\n\n');
export function blocksOf(text: string): Block[] {
  const blocks: Block[] = [];
  const parts = text.replace(/\r\n?/g, '\n').split(/\n\s*\n/);
  for (const part of parts.map((p) => p.trim()).filter(Boolean)) {
    const heading = /^## (.+)/.exec(part)?.[1].trim();
    // A heading may stand right on top of its first paragraph, without the empty line.
    const rest = heading ? part.split('\n').slice(1).join('\n').trim() : part;
    if (heading) blocks.push({ heading, body: [] });
    else if (!blocks.length) blocks.push({ body: [] });
    if (rest) blocks[blocks.length - 1].body.push(rest);
  }
  return blocks;
}

/** The headings of the sections that differ, in the new text's order, then those that went. */
export function changedSections(before: string, after: string): string[] {
  const [old, now] = [before, after].map((x) => new Map(blocksOf(x).map((b) => [b.heading ?? '', b.body.join('\n\n')])));
  return [...[...now].filter(([h, body]) => old.get(h) !== body), ...[...old].filter(([h]) => !now.has(h))].map(([h]) => h || 'Einleitung');
}

/** The first day a new version may start: after the notice period for partners, and always after the version before. */
export function firstDay(doc: LegalDoc, newest: string, now: number) {
  const soonest = localDate(doc === 'partners' ? now + NOTICE + DAY : now, CITY_TZ);
  if (newest < soonest) return soonest;
  const [y, m, d] = newest.split('-').map(Number);
  return localDate(fromWallClock(y, m, d + 1, 12, CITY_TZ), CITY_TZ);
}

/** Why this can't go out (the code of a ConvexError), or null. */
export function publishProblem(o: { doc: LegalDoc; version: string; text: string } & Record<Lang, string>, newest: { version: string; text: string }, now: number): string | null {
  if (!/^\d{4}-\d\d-\d\d$/.test(o.version) || localDate(startOf(o.version), CITY_TZ) !== o.version || o.version < firstDay(o.doc, newest.version, now)) return 'terms too soon';
  if (![o.de, o.en].every((s) => s.trim() && s.trim().length <= SUMMARY_MAX)) return 'terms no summary';
  const blocks = blocksOf(o.text);
  if (!blocks.length || blocks.some((b) => !b.body.length)) return 'terms empty section';
  // Two sections of one name would hide a change in the first of them.
  if (new Set(blocks.map((b) => b.heading)).size < blocks.length) return 'terms same heading';
  return changedSections(newest.text, o.text).length ? null : 'terms unchanged';
}

const MONTHS: Record<Lang, string[]> = {
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
/** "1. März 2027" / "1 March 2027" */
export function longDate(ms: number, lang: Lang) {
  const { y, m, d } = wallClock(ms, CITY_TZ);
  return `${d}${lang === 'de' ? '.' : ''} ${MONTHS[lang][m - 1]} ${y}`;
}
/** A version as people read it; the first ones know only their month: "Dezember 2026". */
export const versionDate = (version: string, lang: Lang) => (version.length > 7 ? longDate(startOf(version), lang) : longDate(startOf(version), lang).replace(/^\S+ /, ''));
