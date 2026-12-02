/**
 * The pure half of the app's flags (docs/tech/FLAGS.md §5, §7): what a saved or live answer may hold, which value a
 * component reads, and when an experiment counts. No React Native, so node --test runs it; storage lives in flags.tsx
 * and funnel.ts.
 */
import type { UseStep } from '../../convex/lib/pulse.ts';
import { experimentStep, FLAGS, type FlagKey, type FlagSpec, type FlagValue } from '../../convex/lib/flags.ts';

/** `flags.mine`'s answer, as saved on the device. */
export type Answer = { values: Partial<Record<FlagKey, FlagValue>>; experiments: FlagKey[] };
/** Admin forces on this device (FLAGS.md §6). */
export type Overrides = Partial<Record<FlagKey, FlagValue>>;
/** Experiments this install was shown: the variant, the UTC day it last counted, and per goal step the day it last counted. */
export type Seen = Partial<Record<FlagKey, { variant: string; day: string; goals?: Partial<Record<string, string>> }>>;
/** What a component reads. `overridden`: forced on this device, never counted. */
export type Read = { value: FlagValue; inExperiment: boolean; overridden?: boolean };

/** The registry to check against: the build's, or a test's own. */
export type Specs = Readonly<Record<string, FlagSpec>>;

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const known = (specs: Specs, key: string): key is FlagKey => Object.prototype.hasOwnProperty.call(specs, key);

/** Can this build use `value` for `key`? Booleans for switches, a known variant for an experiment. */
export function validValue(key: FlagKey, value: unknown, specs: Specs = FLAGS): value is FlagValue {
  const spec = specs[key];
  return spec.kind === 'experiment' ? typeof value === 'string' && spec.variants.includes(value) : typeof value === 'boolean';
}

/** Known keys with values this build can use; anything else dropped. */
export function parseValues(x: unknown, specs: Specs = FLAGS): Partial<Record<FlagKey, FlagValue>> {
  const out: Partial<Record<FlagKey, FlagValue>> = {};
  if (!isObject(x)) return out;
  for (const [key, value] of Object.entries(x)) if (known(specs, key) && validValue(key, value, specs)) out[key] = value;
  return out;
}

/** A saved or live answer, cleaned (a newer backend may know more keys). Not an answer at all: null. */
export function parseAnswer(x: unknown, specs: Specs = FLAGS): Answer | null {
  if (!isObject(x) || !isObject(x.values)) return null;
  const values = parseValues(x.values, specs);
  const experiments = (Array.isArray(x.experiments) ? x.experiments : []).filter(
    (k): k is FlagKey => typeof k === 'string' && known(specs, k) && specs[k].kind === 'experiment' && k in values,
  );
  return { values, experiments };
}

/** Stored JSON → value; a parse error is nothing saved. */
export function parseJson(raw: string | null | undefined): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function parseSeen(x: unknown, specs: Specs = FLAGS): Seen {
  const out: Seen = {};
  if (!isObject(x)) return out;
  for (const [key, entry] of Object.entries(x)) {
    if (!known(specs, key) || specs[key].kind !== 'experiment' || !isObject(entry)) continue;
    if (!validValue(key, entry.variant, specs) || typeof entry.day !== 'string') continue;
    const goals: Record<string, string> = {};
    if (isObject(entry.goals)) for (const [step, day] of Object.entries(entry.goals)) if (typeof day === 'string') goals[step] = day;
    out[key] = { variant: entry.variant as string, day: entry.day, goals };
  }
  return out;
}

/**
 * The value of `key` for a component. Overrides win. Kill switches follow the live answer. Release flags and experiments
 * are fixed in `frozen` the first time they are read: the saved answer, else the live one, else the build's default,
 * and the same for the rest of the session (FLAGS.md §2, §5.2).
 */
export function readFlag(
  key: FlagKey,
  s: { snapshot: Answer | null; live: Answer | null; overrides: Overrides; frozen: Map<FlagKey, Read> },
  specs: Specs = FLAGS,
): Read {
  const forced = s.overrides[key];
  if (forced !== undefined) return { value: forced, inExperiment: false, overridden: true };
  const spec = specs[key];
  if (spec.kind === 'kill') return { value: s.live?.values[key] ?? s.snapshot?.values[key] ?? spec.default, inExperiment: false };
  let read = s.frozen.get(key);
  if (!read) {
    const from = s.snapshot && key in s.snapshot.values ? s.snapshot : s.live && key in s.live.values ? s.live : null;
    read = { value: from?.values[key] ?? spec.default, inExperiment: !!from?.experiments.includes(key) };
    s.frozen.set(key, read);
  }
  return read;
}

/** The exposure record after `variant` of `key` was shown on `day`, or null when it already counted today. */
export function exposed(seen: Seen, key: FlagKey, variant: string, day: string): Seen | null {
  const was = seen[key];
  if (was && was.variant === variant && was.day === day) return null;
  // A new variant starts its goals afresh: they belong to what was shown.
  return { ...seen, [key]: { variant, day, goals: was?.variant === variant ? was.goals : {} } };
}

/** The experiment counts `step` reaches on `day`, at most once a day per experiment, and the record after. */
export function goalsReached(seen: Seen, step: UseStep, day: string, specs: Specs = FLAGS): { steps: `x:${string}`[]; next: Seen } {
  const steps: `x:${string}`[] = [];
  const next: Seen = { ...seen };
  for (const [key, entry] of Object.entries(seen) as [FlagKey, NonNullable<Seen[FlagKey]>][]) {
    const spec = specs[key];
    if (spec?.kind !== 'experiment' || !(spec.goals as readonly string[]).includes(step) || entry.goals?.[step] === day) continue;
    steps.push(experimentStep(key, entry.variant, step) as `x:${string}`);
    next[key] = { ...entry, goals: { ...entry.goals, [step]: day } };
  }
  return { steps, next };
}
