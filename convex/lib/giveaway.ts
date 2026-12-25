// Verlosungen (docs/tech/GIVEAWAYS.md): the limits, the balanced draw and what a wave of winners leaves over. Pure.
import { ConvexError } from 'convex/values';

import { badAlcoholWords, guessAgeMin } from './alcohol.ts';
import { text } from './manage.ts';
import { DAY, HOUR } from './time.ts';

export const MAX_COUNT = 200;
export const MAX_GROUP = 10;
/** An entry period: long enough to hear of it, short enough to still care. */
export const OPEN_MIN = DAY;
export const OPEN_MAX = 30 * DAY;
/** The draw is at least this long before the start, so winners can answer and others can move up. */
export const DRAW_LEAD = DAY;
/** From here on nobody moves up any more: whoever is not in makes other plans. */
export const LAST_CALL = 4 * HOUR;
const CONFIRM_MAX = DAY;
/** People in one giveaway. shortcut: the draw is one mutation that reads them all; draw in pages to go past it. */
export const MAX_PEOPLE = 3000;
export const KEEP_MS = 30 * DAY;

export type GiveawayInput = { prize: string; detail?: string; plus?: string; extra?: string; count: number; maxGroup: number; ageMin?: number; drawAt: number };

const whole = (n: number, min: number, max: number, code: string) => {
  if (!Number.isInteger(n) || n < min || n > max) throw new ConvexError(code);
  return n;
};
const line = (raw: string | undefined, code: string) => (raw?.trim() ? text(raw, 2, 80, code) : undefined);

/** The latest moment a draw may be for an event that starts then. */
export const latestDraw = (startsAt: number) => startsAt - DRAW_LEAD;
export const lastCall = (startsAt: number) => startsAt - LAST_CALL;

export function checkGiveaway(g: GiveawayInput, startsAt: number, now: number) {
  const count = whole(g.count, 1, MAX_COUNT, 'bad count');
  if (!Number.isFinite(g.drawAt) || g.drawAt < now + OPEN_MIN || g.drawAt > now + OPEN_MAX || g.drawAt > latestDraw(startsAt)) throw new ConvexError('bad draw time');
  const out = {
    prize: text(g.prize, 2, 30, 'bad prize'),
    detail: line(g.detail, 'bad prize'),
    plus: line(g.plus, 'bad prize'),
    extra: line(g.extra, 'bad prize'),
    count,
    // Nobody enters with more people than there is to win.
    maxGroup: whole(g.maxGroup, 1, Math.min(count, MAX_GROUP), 'bad group'),
    ageMin: g.ageMin === undefined ? undefined : whole(g.ageMin, 14, 99, 'bad ages'),
    drawAt: g.drawAt,
  };
  const said = [out.prize, out.detail, out.plus, out.extra].filter(Boolean).join(' ');
  if (badAlcoholWords(said)) throw new ConvexError('bad alcohol words');
  // § 9 JuSchG: beer and wine from 16, everything else from 18; not left to the venue's click.
  if ((out.ageMin ?? 0) < (guessAgeMin(said) ?? 0)) throw new ConvexError('bad ages');
  return out;
}

/** Until when a winner drawn now has to say yes, or null when it is too late for anybody to move up. */
export function confirmBy(now: number, startsAt: number) {
  const left = startsAt - now;
  return left < 2 * LAST_CALL ? null : now + Math.min(CONFIRM_MAX, left / 2);
}

/** How often entries of each size win, over `runs` draws with these weights. */
function winsOf(count: number, sizes: readonly number[], many: readonly number[], weights: readonly number[], runs: number, random: () => number) {
  const wins = sizes.map(() => 0);
  const left = [...many];
  for (let r = 0; r < runs; r++) {
    for (let i = 0; i < many.length; i++) left[i] = many[i];
    for (let free = count; ; ) {
      let sum = 0;
      for (let i = 0; i < sizes.length; i++) if (sizes[i] <= free) sum += left[i] * weights[i];
      if (sum <= 0) break;
      let at = random() * sum;
      let pick = -1;
      for (let i = 0; i < sizes.length; i++) {
        if (sizes[i] > free || left[i] === 0) continue;
        pick = i;
        if ((at -= left[i] * weights[i]) < 0) break;
      }
      left[pick]--;
      wins[pick]++;
      free -= sizes[pick];
    }
  }
  return wins.map((w, i) => w / runs / many[i]);
}

/**
 * How heavy the lot of an entry of each size has to be so that every size wins equally often. With equal lots the
 * leftovers only ever fit small entries: with 10 tickets somebody alone wins about twice as often as a group of five.
 * Found by drawing many times and correcting; where a leftover fits no group at all, small entries still win more.
 */
export function balance(count: number, entrySizes: readonly number[], random: () => number = Math.random): Map<number, number> {
  const sizes = [...new Set(entrySizes)].sort((a, b) => a - b);
  const many = sizes.map((s) => entrySizes.filter((x) => x === s).length);
  const people = entrySizes.reduce((sum, s) => sum + s, 0);
  if (sizes.length < 2 || people <= count) return new Map(sizes.map((s) => [s, 1]));
  // A draw takes at most `count` picks; the same amount of work whatever the pot.
  const runs = Math.round(Math.min(2000, Math.max(150, 40_000 / count)));
  const ROUNDS = 60;
  const logs = sizes.map(() => 0);
  const mean = sizes.map(() => 0);
  for (let round = 0; round < ROUNDS; round++) {
    const rate = winsOf(count, sizes, many, logs.map(Math.exp), runs, random);
    const middle = rate.reduce((a, b) => a + b, 0) / rate.length;
    const step = 1 / (1 + round / 10);
    for (let i = 0; i < logs.length; i++) logs[i] = Math.min(8, Math.max(-8, logs[i] + step * Math.log((middle + 0.002) / (rate[i] + 0.002))));
    if (round >= ROUNDS / 2) logs.forEach((l, i) => (mean[i] += l / (ROUNDS / 2)));
  }
  return new Map(sizes.map((s, i) => [s, Math.exp(mean[i])]));
}

/** A number in (0, 1) nobody can predict: the order is what decides. */
export function secureRandom() {
  const [a, b] = crypto.getRandomValues(new Uint32Array(2));
  return (a * 2 ** 21 + (b >>> 11) + 0.5) / 2 ** 53;
}

/** The one order of a giveaway: drawn once, kept, and walked down whenever something is free. */
export function drawOrder<T extends { size: number }>(entries: readonly T[], weights: ReadonlyMap<number, number>, random: () => number = secureRandom): T[] {
  return entries
    .map((entry) => ({ entry, key: -Math.log(random()) / (weights.get(entry.size) ?? 1) }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.entry);
}

/** Who gets what is free: down the order, everyone who still fits. */
export function fill<T extends { size: number }>(order: readonly T[], free: number): T[] {
  const won: T[] = [];
  for (const entry of order) {
    if (free <= 0) break;
    if (entry.size < 1 || entry.size > free) continue;
    won.push(entry);
    free -= entry.size;
  }
  return won;
}

/** After the deadline: a group keeps what it won while two of it come; somebody alone has to come themselves. */
export const keeps = (size: number, yes: number) => yes >= Math.min(2, size);
