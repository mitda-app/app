// What we know about a Place (docs/tech/MANAGE.md "So kennen wir dich"): what code reads off its programme and its counts,
// what its people taught us, and the few lines they see of it. Pure, so node:test and the app load it.
import { fold } from './search.ts';
import { DAY, nightOf, wallClock } from './time.ts';

export const LINES_MIN = 3; // fewer say nothing about a Place yet
export const LINES_MAX = 5;

/**
 * One line. `key`: what it is about, the kind before the colon ('voice:knapp', 'address:du', 'short', 'week:3:kneipenquiz',
 * 'quiet:2', 'word:kneipenquiz>quizabend', 'size:6'). `text`: set when its people wrote it themselves; else the app
 * words the key. `since`: when a weekly thing began.
 */
export type Line = { key: string; text?: string; title?: string; since?: number };
/** A line as stored (`aiRules`, task 'profile'). `own`: its people wrote it. `deleted`: they threw it out. */
export type Kept = { key: string; text: string; own: boolean; deleted: boolean };

const kindOf = (key: string) => key.split(':')[0];
/** What a line is about, whatever it says of it: one voice, one address, one size; a week line per weekday and title, a word per word. */
export const aboutOf = (key: string) => (['voice', 'address', 'size'].includes(kindOf(key)) ? kindOf(key) : key);
const ORDER = ['address', 'voice', 'short', 'week', 'quiet', 'word', 'size'];

/** What code reads (`found`) under what is stored: a stored line replaces the found one about the same thing, a thrown out one hides it. */
export function linesOf(found: readonly Line[], kept: readonly Kept[]): Line[] {
  const about = new Set(kept.map((k) => aboutOf(k.key)));
  const mine = kept.filter((k) => !k.deleted).map((k): Line => ({ key: k.key, ...(k.own && { text: k.text }) }));
  const rank = (l: Line) => (l.text ? -1 : ORDER.indexOf(kindOf(l.key))); // their own words are never the ones cut
  const kinds = (l: Line) => found.concat(mine).filter((x) => kindOf(x.key) === kindOf(l.key)).indexOf(l);
  const all = [...mine, ...found.filter((l) => !about.has(aboutOf(l.key)))];
  const cut = [...all].sort((a, b) => rank(a) - rank(b) || kinds(a) - kinds(b)).slice(0, LINES_MAX);
  // Shown in the usual order, so a corrected line stays in its row.
  return cut.sort((a, b) => ORDER.indexOf(kindOf(a.key)) - ORDER.indexOf(kindOf(b.key)));
}

/** The weekday (1 = Mon) its people want left alone: they threw the line out, corrected it, or said so at a tip. */
export const leftAlone = (kept: readonly Kept[], weekday: number) => kept.some((k) => k.key === `quiet:${weekday}` && (k.own || k.deleted));

// --- What comes every week ---

const WEEKS_MIN = 4;

/** Events that were on at least four weeks in a row up to now, the longest-running first. */
export function weekly(events: readonly { title: string; startsAt: number }[], now: number, tz: string): Line[] {
  const week = (ms: number) => Math.floor((Date.parse(nightOf(ms, tz)) / DAY + 3) / 7); // Monday to Sunday
  const out: { line: Line; run: number }[] = [];
  for (const list of Map.groupBy(events.filter((e) => e.startsAt <= now), (e) => `${wallClock(e.startsAt, tz).weekday}:${fold(e.title.trim())}`).entries()) {
    const [key, dates] = list;
    const weeks = new Set(dates.map((e) => week(e.startsAt)));
    let run = 0;
    let at = week(now);
    if (!weeks.has(at)) at--; // this week's is still ahead
    for (; weeks.has(at); at--) run++;
    if (run < WEEKS_MIN) continue;
    const first = Math.min(...dates.filter((e) => week(e.startsAt) > at).map((e) => e.startsAt));
    out.push({ run, line: { key: `week:${key}`, title: dates[0].title.trim(), since: first } });
  }
  return out.sort((a, b) => b.run - a.run).map((x) => x.line);
}

// --- When it is quiet ---

export const QUIET_WEEKS = 8;
const ENOUGH = 40; // everything counted in the eight weeks: below it, one busy evening makes a weekday
const CLEARLY = 0.6; // of the next quietest day
const OPEN_DAYS = 3;

/** One night's counts, as we have them: groups that redeemed, scans of the sign, views of the link page. Never who, never an hour. */
export type Counted = { day: string; count: number };

/**
 * The open weekday on which clearly the least comes through mitda, or null: too little counted, not eight weeks yet, too
 * few open days, or no day that stands out. `bars`: Monday to Sunday against the best day (0–100), for the picture.
 */
export function quietDay(rows: readonly Counted[], open: readonly boolean[], since: string | null, today: string): { weekday: number; bars: number[] } | null {
  const ago = (d: string) => (Date.parse(today) - Date.parse(d)) / DAY;
  if (!since || ago(since) < QUIET_WEEKS * 7 - 3 || open.filter(Boolean).length < OPEN_DAYS) return null;
  const sums = [0, 0, 0, 0, 0, 0, 0];
  // Whole weeks only, today left out: a half day would make its weekday the quiet one.
  for (const r of rows) if (ago(r.day) >= 1 && ago(r.day) <= QUIET_WEEKS * 7) sums[(new Date(r.day).getUTCDay() + 6) % 7] += r.count;
  if (sums.reduce((a, b) => a + b, 0) < ENOUGH) return null;
  const days = sums.map((n, i) => ({ n, i })).filter(({ i }) => open[i]).sort((a, b) => a.n - b.n);
  if (days[0].n > days[1].n * CLEARLY) return null;
  const top = days[days.length - 1].n;
  return { weekday: days[0].i + 1, bars: sums.map((n, i) => (open[i] ? Math.round((n / top) * 100) : 0)) };
}

// --- What an edit teaches ---

const bare = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

/**
 * The one name its people swapped for their own ("Kneipenquiz" → "Quizabend"), when that is what the edit was: one
 * capitalised word for another, everything around it as it stood. A rewritten text teaches no word.
 */
export function learnWord(was: string, now: string): { was: string; now: string } | null {
  const [a, b] = [was, now].map((s) => s.trim().split(/\s+/));
  if (a.length !== b.length) return null;
  const pairs = new Map(a.flatMap((w, i) => (bare(w) !== bare(b[i]) ? [[`${bare(w)}>${bare(b[i])}`, [bare(w), bare(b[i])] as const]] : [])));
  if (pairs.size !== 1) return null;
  const [[from, to]] = [...pairs.values()];
  return [from, to].every((w) => /^\p{Lu}\p{L}{3,29}$/u.test(w)) ? { was: from, now: to } : null;
}

export const wordKey = (w: { was: string; now: string }) => `word:${w.was}>${w.now}`;
/** A word line's two words. */
export const wordOf = (key: string) => /^word:([^>]+)>(.+)$/.exec(key)?.slice(1) as [string, string] | undefined;

/** The three ways a Place may sound, as its people are asked ("Wie klingst du?"). */
export const VOICE_KEYS = ['knapp', 'herzlich', 'frech'] as const;

/** What the model is told: every kept line in one plain German sentence. */
export function sentenceOf(key: string): string {
  const [kind, value] = [kindOf(key), key.slice(key.indexOf(':') + 1)];
  if (kind === 'voice') return { knapp: 'Schreibt knapp: kurze Sätze, erst Tag und Uhrzeit, dann was ist. Keine Einladung.', herzlich: 'Schreibt herzlich: spricht die Gäste an und freut sich auf sie, ohne zu übertreiben.', frech: 'Schreibt frech: trocken, mit einem Augenzwinkern, nie albern.' }[value] ?? '';
  if (kind === 'address') return { du: 'Duzt die Gäste.', ihr: 'Sagt „ihr“ zu den Gästen.', sie: 'Siezt die Gäste.' }[value] ?? '';
  if (kind === 'size') return `Mag Deals ab ${value} Leuten.`;
  if (kind === 'short') return 'Mag kurze Texte: höchstens zwei kurze Sätze.';
  const w = wordOf(key);
  return w ? `Sagt „${w[1]}“, nie „${w[0]}“.` : '';
}
