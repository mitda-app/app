// The legal texts' versions and who has to agree to which (docs/tech/LEGAL.md "Changing a text"). Pure, shared by server
// and client. The versions live in `legalTexts` (convex/legal.ts); the first of each is in the code (lib/legalTexts.ts).
import type { Block } from './legalTexts.ts';
import { CITY_TZ, DAY, fromWallClock, localDate, wallClock } from './time.ts';

type Lang = 'de' | 'en';
export const LEGAL_DOCS = ['partners', 'terms', 'privacy', 'giveaways', 'imprint'] as const;
export type LegalDoc = (typeof LEGAL_DOCS)[number];
/** `version`: the day it starts to apply, 'YYYY-MM-DD' (the first ones 'YYYY-MM'). `de`, `en`: what changed. `sections`: the headings of what did. */
export type LegalVersion = { version: string; sections: string[] } & Record<Lang, string>;

/** The version every text began with. Accounts from before versions were stored agreed to it. */
export const FIRST: LegalVersion = { version: '2026-12', sections: [], de: 'Die erste Fassung.', en: 'The first version.' };
/** The first text in the code went online with the app, except the giveaway rules: they are public once an admin publishes them. */
export const neverOnline = (doc: LegalDoc, version: string) => doc === 'giveaways' && version === FIRST.version;
/** What changed, in words: it is also the body of an announcement, which holds this much. */
export const SUMMARY_MAX = 200;

/** Partnerbedingungen § 12: "mindestens 30 Tage vorher". The same for accounts, whose contract the notice ends (Nutzungsbedingungen §§ 10, 13: two weeks at least). */
export const NOTICE = 30 * DAY;
/** Who has not answered hears it once more this long before the gate. */
export const WARN = 7 * DAY;
/** An account that has not seen the change in the app this long after the push gets the mail. */
export const MAIL_AFTER = 3 * DAY;

/** Whether this account has yet to agree to `current`, the newest version. */
export const termsDue = (user: { terms?: { version: string } }, current: string) => (user.terms?.version ?? FIRST.version) < current;

/** Midnight in the city on the day a version starts. */
export function startOf(version: string) {
  const [y, m, d = 1] = version.split('-').map(Number);
  return fromWallClock(y, m, d, 0, CITY_TZ);
}

/** When a version applies to who was told at `at`: its own day, and never before the notice period is over. Always a midnight: the day we name is the first one it applies on. */
export function appliesFrom(version: string, at: number) {
  const { y, m, d } = wallClock(at + NOTICE - 1, CITY_TZ);
  return Math.max(startOf(version), fromWallClock(y, m, d + 1, 0, CITY_TZ));
}

/**
 * How a venue was told about changed Partnerbedingungen, or an account about changed Nutzungsbedingungen. `since`: when
 * the push went out (accounts). `at`: when the 30 days began, with the first mail the sender
 * took (`mail`) or when an owner or the account had it on screen (`app`). `mails`: the sender's ids, to know a bounce. `bounced`: no
 * address works. `warned`: the reminder went out.
 */
export type TermsNotice = { version: string; since?: number; at?: number; how?: 'mail' | 'app'; mails: string[]; bounced?: boolean; warned?: boolean };
type Party = { isHouse?: boolean; terms?: { version: string }; termsNotice?: TermsNotice };

/** An account as the rules below read it: signing in accepted the version of that day, unset is the first. */
export const asParty = (user: { terms?: { version: string }; termsNotice?: TermsNotice }): Party => ({ terms: user.terms ?? { version: FIRST.version }, termsNotice: user.termsNotice });

/** From when a venue (or an account) waits for an owner's yes: 0 = now (it never gave one), a time (told of a change), null = no date yet or nothing to do. */
export function termsFrom({ isHouse, terms, termsNotice: n }: Party): number | null {
  if (isHouse) return null;
  if (!terms) return 0;
  return n?.at === undefined || n.version <= terms.version ? null : appliesFrom(n.version, n.at);
}
/** The gate: the server refuses its changes, Mein Place (or the app) shows the terms instead. */
export const termsBlock = (o: Party, now: number) => (termsFrom(o) ?? Infinity) <= now;

/** Where a venue or an account stands with the newest version, for the dashboard. `open`: nobody there knows yet. */
export type PartnerState = 'yes' | 'gate' | 'told' | 'open' | 'new';
export function partnerState(o: Party, current: string, now: number): PartnerState {
  if (!o.terms) return 'new';
  if (o.terms.version >= current) return 'yes';
  if (termsBlock(o, now)) return 'gate';
  return o.termsNotice?.version === current && o.termsNotice.at !== undefined ? 'told' : 'open';
}

/** What a mail that came back leaves: the clock it started stops, unless another mail arrived or an owner saw it in the app. */
export function afterBounce(n: TermsNotice, mailId: string): TermsNotice {
  const mails = n.mails.filter((id) => id !== mailId);
  if (mails.length) return { ...n, mails };
  return n.how === 'app' ? { ...n, mails, bounced: true } : { version: n.version, since: n.since, mails, bounced: true };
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

/** The first day a new version may start: after the notice period where a yes is needed, and always after the version before. */
export function firstDay(doc: LegalDoc, newest: string, now: number) {
  const soonest = localDate(doc === 'partners' || doc === 'terms' ? now + NOTICE + DAY : now, CITY_TZ);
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
/** ", Lena": the first name at the end of a headline, or nothing. */
export const comma = (name: unknown) => {
  const first = typeof name === 'string' ? name.trim().split(/\s+/)[0] : '';
  return first ? `, ${first}` : '';
};
/** A version as people read it; the first ones know only their month: "Dezember 2026". */
export const versionDate = (version: string, lang: Lang) => (version.length > 7 ? longDate(startOf(version), lang) : longDate(startOf(version), lang).replace(/^\S+ /, ''));
