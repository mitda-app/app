// A found event's written title as a short title and a subtitle (docs/tech/FINDS.md "Title and subtitle"):
// "Good Feeling - Die 2010er Party" → "Good Feeling" + "Die 2010er Party", "Familienkino: Wildwood" → "Wildwood" +
// "Familienkino". Pure, so node:test loads it. Only for what a source brings: what a person types is never split.
// The words stay the venue's: parts are cut out and trimmed, never reworded; only a date falls away (the page shows it).
import { fold } from './search.ts';

export type Parts = { title: string; subtitle?: string };
export const MAX_TITLE = 120;
export const MAX_SUBTITLE = 120;

const QUOTES = '„“”"»«‚‘';
const SEPARATORS = /: | (?:-|–|—|\||\/\/|·|•) /g;
const EDGE = /^[\s\-–—|/·•:,;]+|[\s\-–—|/·•:,;]+$/g;

// A word that says what kind of thing it is, not what it is called ("Lesung: …", "… | Albumrelease").
const LABELS = new Set(
  'live konzert lesung kino film party theater ausstellung vernissage finissage workshop vortrag quiz karaoke comedy kabarett slam show premiere festival markt fuhrung tanz disco jam session special talk diskussion release tour dinner brunch stammtisch openair musik livemusik'.split(' '),
);
const LABEL_END = /(kino|konzert|party|lesung|abend|quiz|slam|ausstellung|markt|theater|festival|workshop|premiere|vortrag|special|session|release|musik|kabarett|stammtisch|fuhrung|show|film|disco|treff)$/;

const DAYS = 'mo di mi do fr sa so montag dienstag mittwoch donnerstag freitag samstag sonnabend sonntag mon tue wed thu fri sat sun monday tuesday wednesday thursday friday saturday sunday';
const MONTHS = 'jan januar january feb februar february mar marz maerz march apr april mai may jun juni june jul juli july aug august sep sept september okt oktober oct october nov november dez dezember dec december';
const DATE_WORDS = new Set(`${DAYS} ${MONTHS} uhr um ab am den vom bis`.split(' '));

const letters = (s: string) => (s.match(/\p{L}/gu) ?? []).length;
const words = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
const upper = (s: string) => letters(s) > 0 && s === s.toUpperCase();
const count = (s: string, chars: string) => [...s].filter((c) => chars.includes(c)).length;

/** Only a date, a weekday or a time: "Dez 26", "Sa. 13.12.", "ab 20:00 Uhr". */
export function dateOnly(s: string) {
  const tokens = fold(s).split(/[^a-z0-9:]+/).filter(Boolean);
  return tokens.length > 0 && tokens.every((x) => /^\d{1,4}$/.test(x) || /^\d{1,2}:\d{2}$/.test(x) || DATE_WORDS.has(x));
}

/** Without separators at its ends, and without quotes when they wrap all of it. */
function strip(raw: string) {
  const s = raw.replace(EDGE, '');
  const wrapped = s.length > 2 && QUOTES.includes(s[0]) && QUOTES.includes(s.at(-1)!) && count(s.slice(1, -1), QUOTES) === 0;
  return wrapped ? s.slice(1, -1).trim() : s;
}

/** One word that names a kind. `rest`: before a colon, also one all-caps word in a title that is not all caps ("CHEMNITZ: …"). */
function label(s: string, rest?: string) {
  if (words(s).length !== 1) return false;
  const w = fold(s).replace(/[^a-z]/g, '');
  return LABELS.has(w) || LABEL_END.test(w) || (rest !== undefined && upper(s) && !upper(rest) && letters(s) <= 12);
}

/**
 * The split of a written title, by its separators alone. ": " after a label makes the label the subtitle; after a
 * longer name the name stays the title. " - ", " – ", " — ", " | ", " // ", " · ": title first, unless a label stands
 * first. The first separator that passes the guards wins and the rest stays together; none passes: the title is whole.
 */
export function splitTitle(raw: string): Parts {
  const whole = raw.replace(/\s+/g, ' ').trim();
  for (const m of whole.matchAll(SEPARATORS)) {
    const [before, after] = [whole.slice(0, m.index), whole.slice(m.index + m[0].length)];
    const [a, b] = [strip(before), strip(after)];
    if (!a || !b) continue;
    // Inside quotes or brackets ("Stammtisch “Teilhabe Kultur: …” bei …") it is part of a name.
    if ((count(before, QUOTES.slice(0, 6)) % 2 === 1 && count(after, QUOTES) > 0) || count(before, '([') > count(before, ')]')) continue;
    const colon = m[0] === ': ';
    // The same separator again is a list ("A | B | C", "Rock - Pop - Soul"), not a title with a subtitle.
    if (!colon && whole.split(m[0]).length > 2) continue;
    const first = label(a, colon ? b : undefined) && !label(b);
    if (colon && !first && words(a).length < 2) continue; // "Tatort: Chemnitz": one word that is no label is the name
    const [title, subtitle] = first ? [b, a] : [a, b];
    if (title.length > MAX_TITLE || subtitle.length > MAX_SUBTITLE) continue;
    if (dateOnly(subtitle) && letters(title) >= 3) return { title };
    if (dateOnly(title) && letters(subtitle) >= 3) return { title: subtitle };
    if (letters(title) < 3 || letters(subtitle) < 3) continue;
    // A short single word is a title only next to a description ("ZEBRA - Afrobeats, Dancehall") or a label, not in "Rock - Pop".
    if (words(title).length < 2 && letters(title) < 6 && words(subtitle).length < 2 && !label(subtitle)) continue;
    return { title, subtitle };
  }
  return { title: whole.slice(0, MAX_TITLE) };
}

/** `s` without the words in `cuts` (folded, lib/memory.ts `cutsOf`). */
const without = (s: string, cuts: readonly string[]) => (cuts.length ? s.replace(/[\p{L}\p{N}]+/gu, (w) => (cuts.includes(fold(w)) ? '' : w)) : s);

/** Do `title` and `subtitle` together make up `whole`? Only separators, quotes, a date and words our editors take out (`cuts`) may be left over. */
export function covers(whole: string, title: string, subtitle?: string, cuts: readonly string[] = []) {
  let rest = whole.replace(/\s+/g, ' ');
  for (const part of subtitle ? [title, subtitle] : [title]) {
    const at = rest.indexOf(part);
    if (!part || at < 0) return false;
    rest = `${rest.slice(0, at)} | ${rest.slice(at + part.length)}`;
  }
  const left = without(rest, cuts).replace(new RegExp(`[${QUOTES}’'\\s\\-–—|/·•:,;.()]+`, 'g'), ' ').trim();
  return !left || dateOnly(left);
}

/**
 * What the model says the title's parts are, when the written title backs it: both copied out of it, and together all
 * of it (`covers`), so no word is invented and none is lost. `name` alone that is the whole title: the model says it is
 * one name. `name` alone at the start or the end: the rest is the subtitle. Anything else: undefined (the heuristic decides).
 * `cuts`: words that may be lost all the same, because our editors keep taking them out.
 */
export function saidParts(written: string, name: unknown, subtitle: unknown, cuts: readonly string[] = []): { name: string; subtitle?: string } | undefined {
  const tidy = (x: unknown) => (typeof x === 'string' ? strip(x.replace(/\s+/g, ' ').trim()) : '');
  const [whole, n] = [written.replace(/\s+/g, ' ').trim(), tidy(name)];
  if (letters(n) < 2 || n.length > MAX_TITLE || !whole.includes(n)) return undefined;
  const at = whole.indexOf(n);
  const rest = at === 0 ? whole.slice(n.length) : at + n.length === whole.length ? whole.slice(0, at) : '';
  const sub = tidy(subtitle) || strip(rest);
  if (!letters(without(sub, cuts)) || dateOnly(sub)) return covers(whole, n, undefined, cuts) ? { name: n } : undefined;
  return sub.length <= MAX_SUBTITLE && sub !== n && covers(whole, n, sub, cuts) ? { name: n, subtitle: sub } : undefined;
}

type Said = { title: string; name?: string; subtitle?: string };

/** A fact's title as an event shows it: the model's parts where it read the page (`fact.name`), else the heuristic's. */
export const partsOf = (f: Said): Parts => (f.name ? { title: f.name, ...(f.subtitle && { subtitle: f.subtitle }) } : splitTitle(f.title));

/**
 * Does the event's title still read as the source's? Whole (older events, or someone who wants it whole), or a split
 * of it, whoever cut it and wherever: so a better heuristic or another answer of the model never looks like a change.
 */
export function titleIs(e: { title: string; subtitle?: string }, f: Said) {
  if (f.name && e.title === f.name && (e.subtitle ?? '') === (f.subtitle ?? '')) return true; // the model's reading of it, which may have lost a word (`cuts`)
  const whole = f.title.replace(/\s+/g, ' ').trim();
  if (!e.subtitle && [whole, f.title.trim()].some((t) => t.slice(0, MAX_TITLE) === e.title.trim())) return true;
  return covers(whole, e.title.trim(), e.subtitle?.trim());
}
