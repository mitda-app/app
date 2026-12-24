import { HOUR } from './time.ts';

/** Shorter queries match nearly everything. */
export const MIN_QUERY = 2;

/** Lowercase, no accents, ß → ss: "cafe" finds "Café", "strasse" finds "Straße". Also makes stored keys (convex/lib/extract.ts): don't change what it returns. */
export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');

/**
 * A text as search reads it, in two spellings: `fold`, and the same with ae/oe/ue as the plain vowel. A word is found
 * when either spelling holds it: "baer" and "bar" both find "Bär", "Mueller" finds "Müller", and a word part that starts
 * at such an "e" still finds its word ("esbar" in "Bluesbar"). Never for anything stored.
 */
export type Spelled = readonly [plain: string, umlaut: string];
const spelled = (folded: string): Spelled => [folded, folded.replace(/([aou])e/g, '$1')];
export const hayOf = (parts: (string | undefined)[]): Spelled => spelled(fold(parts.filter(Boolean).join(' ')));
export const wordsOf = (query: string): Spelled[] => fold(query).split(/\s+/).filter(Boolean).map(spelled);
export const holds = (hay: Spelled, word: Spelled) => hay[0].includes(word[0]) || hay[1].includes(word[1]);

/** Every word of the query appears somewhere in the fields. Word parts count ("garten" finds "Biergarten"). An empty query matches. */
export function matches(query: string, fields: (string | undefined)[]) {
  const hay = hayOf(fields);
  return wordsOf(query).every((word) => holds(hay, word));
}

const MAX_MISS = 40;
/**
 * A search without a result as it may be kept (convex/search.ts `missed`): short words in lower case. Null for what is
 * no search for a thing: a fragment, a pasted text, a link, a mail address, a number.
 */
export function missOf(raw: string) {
  const text = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  return text.length < 3 || text.length > MAX_MISS || /[@/\\<>]|\d{5}|www\./.test(text) || !/\p{L}{3}/u.test(text) ? null : text;
}

/** One typo apart at most: a letter missing, extra or wrong, or two neighbours swapped. */
export function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const x = a.slice(i);
  const y = b.slice(i);
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x.length > 1 && x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

/** Shorter words are one typo away from too many others ("bar", "bad", "bier"). */
const MIN_FUZZY = 4;

/** `word` with one typo is `token` or its start ("karoke" finds "Karaoke" and "Karaokeabend"). */
const nearToken = (word: string, token: string) => [word.length - 1, word.length, word.length + 1].some((n) => near(word, token.slice(0, n)));

/** The words of a hay's two spellings, split once for all the query's words. */
const tokenCache = new WeakMap<Spelled, readonly [string[], string[]]>();
const tokensOf = (hay: Spelled) => tokenCache.get(hay) ?? tokenCache.set(hay, [hay[0].split(/[^a-z0-9]+/), hay[1].split(/[^a-z0-9]+/)]).get(hay)!;

/** `word` is one typo away from a word of `hay`, in either spelling. */
const nearHay = (hay: Spelled, word: Spelled) => word[0].length >= MIN_FUZZY && ([0, 1] as const).some((form) => tokensOf(hay)[form].some((token) => nearToken(word[form], token)));

/**
 * The categories a query names by their label, so "Musik" finds music events. `labels`: per category every label to
 * try (the app's language and German, which is what Places write in). `exact`: every word is in a label.
 * `typos`: every word is in it or one typo away ("cafee", "biergartn"); the server counts these only in its typo pass.
 */
export function labelHits<C extends string>(text: string, labels: readonly (readonly [C, readonly string[]])[]) {
  const words = wordsOf(text);
  const hays = labels.map(([c, names]) => [c, names.map((name) => hayOf([name]))] as const);
  const hit = (near: boolean) => (words.length ? hays.filter(([, names]) => names.some((hay) => words.every((word) => holds(hay, word) || (near && nearHay(hay, word))))).map(([c]) => c) : []);
  const exact = hit(false);
  return { exact, typos: hit(true).filter((c) => !exact.includes(c)) };
}

/** What an entry is searched by: its own name, the other names on it (place, organizer, acts, deal), and its running text. */
export type Fields = { title: (string | undefined)[]; names?: (string | undefined)[]; text?: (string | undefined)[] };

const TITLE = 4;
const NAMES = 3;
const TEXT = 1;

/**
 * How well the query fits an entry, null when it doesn't. Every word has to be found; each counts where it is found
 * best: in the title, in the other names, in the running text. An empty query fits everything (0).
 * `typos`: a word may also be one typo away from a word of the title or the names, for half the points.
 * shortcut: typos are not looked for in the running text or in the middle of a word ("quizz" misses "Kneipenquiz"); a search index with fuzzy terms does both.
 */
export function relevance(query: string, fields: Fields, typos = false): number | null {
  return scored(wordsOf(query), fields, typos);
}

/** `relevance` for a query already split into words (`ranked` splits it once, not per entry). */
function scored(words: Spelled[], fields: Fields, typos: boolean): number | null {
  const [title, names, text] = [fields.title, fields.names ?? [], fields.text ?? []].map(hayOf);
  let score = 0;
  for (const word of words) {
    const fuzzy = (hay: Spelled) => typos && nearHay(hay, word);
    const points = holds(title, word) ? TITLE : holds(names, word) ? NAMES : holds(text, word) ? TEXT : fuzzy(title) ? TITLE / 2 : fuzzy(names) ? NAMES / 2 : 0;
    if (!points) return null;
    score += points;
  }
  return score;
}

/**
 * The entries a search shows, best first: `limit` of those that fit, cut after ranking. Equals keep the order they
 * came in, so pass them soonest first. Typos count only when nothing fits as typed, so they never push a real hit down.
 * `also`: fits whatever the words say (its category is what was typed). `only`: left out whatever the words say.
 * `once`: entries with the same key show once, the first that fits (a series' next date).
 */
export function ranked<T>(
  query: string,
  items: readonly T[],
  fieldsOf: (item: T) => Fields,
  opts: { limit: number; typos?: boolean; also?: (item: T) => boolean; only?: (item: T) => boolean; once?: (item: T) => string | undefined },
) {
  const seen = new Set<string>();
  const words = wordsOf(query);
  return items
    .filter((item) => !opts.only || opts.only(item))
    .flatMap((item) => {
      const score = scored(words, fieldsOf(item), !!opts.typos) ?? (opts.also?.(item) ? 0 : null);
      const key = opts.once?.(item);
      if (score === null || (key !== undefined && seen.has(key))) return [];
      if (key !== undefined) seen.add(key);
      return [{ item, score }];
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, opts.limit);
}

/**
 * "Probier mal" on the idle search tab: plain words the category chips don't reach. German whatever the app's language,
 * because they are searched in what Places write. `drinks`: never offered to a known under-18 (a Kneipe is a bar).
 */
export const IDEAS: readonly { word: string; drinks?: true }[] = [{ word: 'Karaoke' }, { word: 'Flohmarkt' }, { word: 'Open Mic' }, { word: 'Kneipenquiz', drinks: true }, { word: 'Tischkicker' }];

/**
 * Whether `search.ideas` answers this call at all, decided before it reads anything: the clock on the full hour and
 * the words exactly ours (or none), so a caller can't ask for a fresh scan with every other second or word list.
 */
export const ideasAsked = (now: number, words?: readonly string[]) =>
  Number.isFinite(now) && now % HOUR === 0 && (!words || (words.length === IDEAS.length && words.every((word, i) => word === IDEAS[i].word)));
