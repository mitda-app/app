// The free-text description of an event, a series or a place (docs/tech/DESCRIPTIONS.md). Pure: no Convex imports.
import { ConvexError } from 'convex/values';

export const MAX_DESCRIPTION = 800;
export const DESCRIPTION_LANGS = ['de', 'en'] as const;
export type DescriptionLang = (typeof DESCRIPTION_LANGS)[number];

// A link or a bare domain: websites and ticket links have their own fields, and links are where spam lives.
const LINK = /(https?:\/\/|www\.)\S|\b[a-z0-9-]+\.(de|com|net|org|app|io|eu|info|shop|link|ly)\b/i;
/** Anything a mail program may turn into a link, any ending: "evil.xyz". Too strict for a description ("z.B. heute" passes, "Dr.Müller" does not). */
export const hasLink = (s: string) => LINK.test(s) || /[^\s.]\.\p{L}{2,}/u.test(s);

/**
 * Plain text with paragraphs: spaces squeezed per line, at most one empty line in a row, no links. '' and blank = unset
 * (returned as undefined, so a patch clears it). Throws 'bad description' (too long) and 'description link'.
 */
export function checkDescription(raw: string | undefined) {
  const s = (raw ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[^\S\n]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!s) return undefined;
  if (s.length > MAX_DESCRIPTION) throw new ConvexError('bad description');
  if (LINK.test(s)) throw new ConvexError('description link');
  return s;
}

const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Every `run` words in a row of `source`; the last answer kept, as every event of a page is checked against that page. */
let lastRuns: { source: string; run: number; seen: Set<string> } | undefined;
function runsOf(source: string, run: number) {
  if (lastRuns?.source === source && lastRuns.run === run) return lastRuns.seen;
  const src = words(source);
  const seen = new Set<string>();
  for (let i = 0; i + run <= src.length; i++) seen.add(src.slice(i, i + run).join(' '));
  lastRuns = { source, run, seen };
  return seen;
}

/**
 * True when `draft` repeats `source` word for word for `run` words or more: a model's summary of a source must be in
 * its own words (PRODUCT §8.4, only facts are taken from sources), so such a draft is thrown away.
 */
export function copiedFrom(draft: string, source: string, run = 8) {
  const seen = runsOf(source, run);
  if (!seen.size) return false;
  const d = words(draft);
  for (let i = 0; i + run <= d.length; i++) if (seen.has(d.slice(i, i + run).join(' '))) return true;
  return false;
}
