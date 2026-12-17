// What the ranking learns from the anonymous outcome rows (docs/tech/RANKING.md "Learning"): how much each factor of
// rank() really counts, which categories do well at which part of the day, and which places nobody has been shown yet.
// Pure: no server imports.
import { FACTORS, type Factor } from './rank.ts';

export const PARTS = ['morning', 'day', 'evening', 'night'] as const;
export type Part = (typeof PARTS)[number];
/** The part of the day of a wall-clock hour: what "a café in the morning, a bar at night" is learned per. */
export const partOf = (hour: number): Part => (hour >= 5 && hour < 11 ? 'morning' : hour < 17 && hour >= 11 ? 'day' : hour >= 17 && hour < 22 ? 'evening' : 'night');

/** One card that was shown: its factors that said something (≠ 1), where it stood, and whether it was opened. */
export type Outcome = { x: Partial<Record<Factor, number>>; pos: number; opened: boolean; isPlace: boolean; item?: string; cat: string; part: string };

export const SHOWN_MAX = 20; // cards per call of POST /learn
/** A shown card as the app sent it, checked: null for anything that is not one. Only known factors, in a sane range. */
export function outcomeOf(raw: unknown): (Omit<Outcome, 'opened'> & { key: string }) | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const text = (value: unknown, max: number) => (typeof value === 'string' && value.length <= max ? value : null);
  const key = text(r.key, 40);
  const cat = text(r.cat, 40);
  const part = text(r.part, 10);
  if (!key || key.length < 16 || cat === null || !(PARTS as readonly string[]).includes(part ?? '') || typeof r.pos !== 'number' || !(r.pos >= 0 && r.pos < 1000)) return null;
  const x: Outcome['x'] = {};
  for (const factor of FACTORS) {
    const value = (r.x as Record<string, unknown> | null | undefined)?.[factor];
    if (typeof value === 'number' && value > 0 && value <= 10 && value !== 1) x[factor] = Math.round(value * 1000) / 1000;
  }
  const item = r.isPlace === true ? text(r.item, 40) : null;
  return { key, cat, part: part!, pos: Math.floor(r.pos), isPlace: r.isPlace === true, ...(item ? { item } : null), x };
}

/** What a place is, in words: the text its vector is made from (convex/embed.ts). */
export const placeText = (place: { name: string; categories: readonly string[]; tags: readonly string[]; setting: string; priceLevel: number; description?: string }) =>
  [place.name, place.categories.join(', '), place.tags.join(', '), place.setting, '€'.repeat(place.priceLevel), (place.description ?? '').slice(0, 1500)].filter(Boolean).join('. ');

export const FIT_MIN_ROWS = 2000; // below this the guessed weights stay: a fit on a few hundred cards is noise
export const FIT_MIN_OPENED = 100;
const WEIGHT_MIN = 0.5; // a fitted exponent never switches a signal off or lets it take over
const WEIGHT_MAX = 2;
const PRIOR = 5; // how hard an exponent is held at 1: this many rows' worth of doubt per row of evidence, scaled below
const STEPS = 400;

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

/**
 * Logistic regression by gradient descent: P(opened) from `features` (one row each) plus a bias. `toward[k]` is the
 * value coefficient k is pulled to with strength `prior` (unset = free). Returns [bias, ...coefficients].
 */
function logistic(features: number[][], opened: boolean[], toward: (number | undefined)[], prior: number): number[] {
  const n = features.length;
  const width = toward.length;
  const beta = [Math.log((opened.filter(Boolean).length + 1) / (opened.filter((o) => !o).length + 1)), ...toward.map((t) => t ?? 0)];
  for (let step = 0; step < STEPS; step++) {
    const grad = new Array<number>(width + 1).fill(0);
    for (let i = 0; i < n; i++) {
      let z = beta[0];
      for (let k = 0; k < width; k++) z += beta[k + 1] * features[i][k];
      const err = sigmoid(z) - (opened[i] ? 1 : 0);
      grad[0] += err;
      for (let k = 0; k < width; k++) grad[k + 1] += err * features[i][k];
    }
    beta[0] -= grad[0] / n;
    for (let k = 0; k < width; k++) beta[k + 1] -= (grad[k + 1] + (toward[k] === undefined ? 0 : prior * (beta[k + 1] - toward[k]!))) / n;
  }
  return beta;
}

/**
 * The exponent per factor that explains best what got opened. First how much the score as it is predicts an open (one
 * number, `scale`); then every factor on its own, held near that number, so a factor without evidence stays at 1. The
 * card's position is fitted too and thrown away: the first card is opened more whatever it is.
 * Null while there is too little to learn from, or while the score does not predict opens at all (then nothing is
 * touched: that is a finding for a person, not for a fit).
 */
export function fitWeights(rows: readonly Outcome[]): { weights: Partial<Record<Factor, number>>; scale: number } | null {
  const opened = rows.map((r) => r.opened);
  if (rows.length < FIT_MIN_ROWS || opened.filter(Boolean).length < FIT_MIN_OPENED) return null;
  const logs = rows.map((r) => FACTORS.map((key) => Math.log(Math.max(0.05, r.x[key] ?? 1))));
  const pos = rows.map((r) => Math.min(r.pos, 10) / 10);
  const [, scale] = logistic(logs.map((row, i) => [row.reduce((a, b) => a + b, 0), pos[i]]), opened, [undefined, undefined], 0);
  if (!(scale > 0.05)) return null;
  const beta = logistic(logs.map((row, i) => [...row, pos[i]]), opened, [...FACTORS.map(() => scale), undefined], (PRIOR * rows.length) / 100);
  const weights: Partial<Record<Factor, number>> = {};
  FACTORS.forEach((key, k) => {
    const weight = Math.round(Math.max(WEIGHT_MIN, Math.min(WEIGHT_MAX, beta[k + 1] / scale)) * 100) / 100;
    if (weight !== 1) weights[key] = weight;
  });
  return { weights, scale: Math.round(scale * 100) / 100 };
}

const HOUR_MIN_SHOWN = 50; // cards of one category in one part of the day before it says anything
const HOUR_DOUBT = 20; // that many cards at the category's own rate are mixed in: a small sample stays near 1
/** `category|part` → how much better or worse a place of that main category is opened then than on average (0.7–1.3). */
export function fitHours(rows: readonly Outcome[]): Record<string, number> {
  const cells = new Map<string, { shown: number; opened: number }>();
  const bump = (key: string, opened: boolean) => {
    const cell = cells.get(key) ?? { shown: 0, opened: 0 };
    cells.set(key, { shown: cell.shown + 1, opened: cell.opened + (opened ? 1 : 0) });
  };
  for (const r of rows) {
    if (!r.isPlace || !r.cat) continue;
    bump(r.cat, r.opened);
    bump(`${r.cat}|${r.part}`, r.opened);
  }
  const out: Record<string, number> = {};
  for (const [key, cell] of cells) {
    const all = cells.get(key.split('|')[0])!;
    if (!key.includes('|') || cell.shown < HOUR_MIN_SHOWN || all.opened === 0) continue;
    const usual = all.opened / all.shown;
    const factor = Math.round(Math.max(0.7, Math.min(1.3, (cell.opened + HOUR_DOUBT * usual) / (cell.shown + HOUR_DOUBT) / usual)) * 100) / 100;
    if (factor !== 1) out[key] = factor;
  }
  return out;
}

export const RARE_BELOW = 10; // shown fewer times than this in the window: we know nothing about it yet
/** The places (of `places`) the rows hardly show: they get the exploration bonus of rank() until there is evidence. */
export function rareOf(places: readonly string[], rows: readonly Outcome[]): string[] {
  const shown = new Map<string, number>();
  for (const r of rows) if (r.isPlace && r.item) shown.set(r.item, (shown.get(r.item) ?? 0) + 1);
  return places.filter((id) => (shown.get(id) ?? 0) < RARE_BELOW);
}

/** A stable short hash of a text: has a place's description changed since it was embedded? */
export function textHash(text: string) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export const LIKE_MAX = 5;
/** First value, to be set once real vectors are in: below this two descriptions are not "similar" (see `embed:report`). */
export const LIKE_MIN = 0.75;
/** Per place, the up to LIKE_MAX places whose vectors are closest (cosine ≥ `min`), closest first. */
export function nearest(vectors: readonly { id: string; vector: readonly number[] }[], min = LIKE_MIN): Map<string, { id: string; sim: number }[]> {
  const unit = vectors.map(({ id, vector }) => {
    const length = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0)) || 1;
    return { id, vector: vector.map((v) => v / length) };
  });
  const out = new Map<string, { id: string; sim: number }[]>();
  for (const a of unit) {
    const near = unit
      .filter((b) => b !== a && b.vector.length === a.vector.length)
      .map((b) => ({ id: b.id, sim: a.vector.reduce((sum, v, i) => sum + v * b.vector[i], 0) }))
      .filter((b) => b.sim >= min)
      .sort((x, y) => y.sim - x.sim || x.id.localeCompare(y.id))
      .slice(0, LIKE_MAX);
    if (near.length) out.set(a.id, near);
  }
  return out;
}
