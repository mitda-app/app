// What an ask to the model costs, and when none may go out (docs/tech/AI.md). Pure, so node:test loads it.

/** Money is whole micro-dollars everywhere: Anthropic bills in US dollars, and a small ask costs far less than a cent. */
export const DOLLAR = 1_000_000;

type Price = { in: number; out: number; write: number; read: number };
// Dollars per million tokens, which is micro-dollars per token. From https://platform.claude.com/docs/en/about-claude/pricing
// (read 2026-12-21; `write`: the 5-minute cache). `long`: a prompt over 100,000 tokens, cached ones counted, pays more.
const PRICES: Record<string, Price & { long?: Price }> = {
  'claude-haiku-5-5': { in: 0.1, out: 0.5, write: 0.125, read: 0.01, long: { in: 0.5, out: 2.5, write: 0.625, read: 0.05 } },
  'claude-sonnet-5-6': { in: 2, out: 10, write: 2.5, read: 0.1 },
  'claude-opus-5-6': { in: 4, out: 20, write: 5, read: 0.2 },
};
const LONG = 100_000;

export type Tokens = { input: number; output: number; cacheRead: number; cacheWrite: number };

/** One ask in micro-dollars; in a batch, half. A model without a price throws: a call that counts as free would slip under the cap. */
export function costOf(model: string, t: Tokens, batch = false) {
  const price = PRICES[model];
  if (!price) throw new Error(`no price for ${model}`);
  const p = price.long && t.input + t.cacheRead + t.cacheWrite > LONG ? price.long : price;
  return Math.round((t.input * p.in + t.output * p.out + t.cacheWrite * p.write + t.cacheRead * p.read) / (batch ? 2 : 1));
}

const PICTURE = ' '.repeat(9_000); // a picture is some 4,500 tokens (two flyers, 2026-12-22), however long its base64
/**
 * What an ask still out in a batch counts towards the cap: two characters a token, and an eighth of its room as the
 * answer. shortcut: a guess, right on average only; the true cost replaces it when the answer is there.
 */
export const holdOf = (p: { model: string; max_tokens: number }) =>
  costOf(p.model, { input: JSON.stringify(p, (k, x) => (k === 'data' ? PICTURE : x)).length / 2, output: p.max_tokens / 8, cacheRead: 0, cacheWrite: 0 }, true);

/** The admins' switches: everything, single tasks, and what a day may cost. No row yet = these. */
export type Settings = { on: boolean; cap: number; off: string[] };
export const DEFAULTS: Settings = { on: true, cap: 5 * DOLLAR, off: [] };

/**
 * Tasks that are OFF until an admin turns them on, also on a backend whose settings are older than the task: they send
 * something the privacy text must name first (docs/tech/LEGAL.md), and the backend is deployed before the website.
 */
export const OPT_IN: readonly string[] = ['moderation', 'worth'];
/** The stored switches with every such task nobody turned on (`optIn`) counted as off. */
export const withOptIn = ({ optIn = [], ...s }: Settings & { optIn?: string[] }): Settings => ({ ...s, off: [...new Set([...s.off, ...OPT_IN.filter((t) => !optIn.includes(t))])] });

/** Why an ask of `task` may not go out, as an error code, or null. A soft stop: what is already running finishes. */
export const stopOf = (s: Settings, spent: number, task: string) => (!s.on || s.off.includes(task) ? 'ai off' : spent >= s.cap ? 'ai cap' : null);
