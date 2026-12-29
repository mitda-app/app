// Flags (docs/tech/FLAGS.md): the registry of every flag, and the one function that decides a flag's value for someone.
// Pure, no server imports: the app imports it as `@convex/lib/flags`, scripts/flags-check.mjs and node --test load it.
import type { UseStep } from './pulse';

export type Surface = 'ios' | 'android' | 'web';
export const SURFACES: readonly Surface[] = ['ios', 'android', 'web'];

type Base = {
  /** Who answers for it. */
  owner: string;
  /** One line, German: what it switches (the admin page's tile shows it). */
  about: string;
  /** 'YYYY-MM-DD' after which `flags:check` fails the deploy until it is removed. Only kill switches may say 'never'. */
  expires: string;
};
export type FlagSpec =
  | (Base & { kind: 'release'; default: boolean })
  | (Base & { kind: 'kill'; default: boolean })
  | (Base & {
      kind: 'experiment';
      variants: readonly string[];
      /** The variant of everyone outside the experiment. */
      default: string;
      /** `trackUse` steps that count as reaching the goal (§7). */
      goals: readonly UseStep[];
      /** Exposures per variant before the admin page names a winner. */
      minSample?: number;
    });

/**
 * Every flag. A key is never renamed or reused (builds out there read it forever): a removed one moves to `RETIRED`.
 * Read with `useFlag` / `useVariant` (src/utils/flags.tsx) and `flagOn` (convex/flags.ts), never by string.
 */
export const FLAGS = {
  placeTips: { kind: 'kill', default: true, owner: 'felix', expires: 'never', about: 'Tipps als Mitteilung an Places (höchstens zwei pro Woche)' },
  dealClaims: { kind: 'kill', default: true, owner: 'felix', expires: 'never', about: 'Deals einlösen, überhaupt' },
  giveaways: { kind: 'release', default: false, owner: 'felix', expires: '2027-09-01', about: 'Verlosungen anlegen und mitmachen (erst an, wenn die Teilnahmebedingungen geprüft sind)' },
  googleSheet: { kind: 'release', default: false, owner: 'felix', expires: '2027-04-01', about: 'Google-Anmeldung auf Android im Konten-Fenster des Systems statt im Browser' },
  searchMisses: { kind: 'release', default: false, owner: 'felix', expires: '2027-06-01', about: 'Suchen ohne Treffer zählen (erst an, wenn der Datenschutztext es sagt)' },
} as const satisfies Record<string, FlagSpec>;

/** Keys that were flags once. Never use them again. */
export const RETIRED: readonly string[] = [];

export type FlagKey = keyof typeof FLAGS;
export type FlagValue = boolean | string;
export const FLAG_KEYS = Object.keys(FLAGS) as FlagKey[];
export const isFlagKey = (key: string): key is FlagKey => Object.prototype.hasOwnProperty.call(FLAGS, key);
export const specOf = (key: FlagKey): FlagSpec => FLAGS[key];

/** `default`: everyone gets the build's default. `targeted`: the audience (and its percent) gets `value`/`weights`. `everyone`: everyone gets `value`. */
export type FlagState = 'default' | 'targeted' | 'everyone';
export type Audience = {
  account?: 'yes' | 'no';
  surfaces?: Surface[];
  cities?: string[];
  minVersion?: string;
  maxVersion?: string;
  /** Only the admin team. */
  admins?: boolean;
};
/** The stored rule of one flag (table `flags`, without the document fields). */
export type FlagRule = {
  state: FlagState;
  /** release/kill: the value for the audience or everyone. experiment + `everyone`: the winning variant. */
  value?: FlagValue;
  /** experiment + `targeted`: variant → weight, summing to 100. */
  weights?: Record<string, number>;
  audience: Audience;
  /** 0–100 of the audience. */
  percent: number;
};

/** Who is asking. `undefined` fields are unknown: the app always knows them, the server only knows account, admin and the unit of a signed-in user. */
export type Who = {
  account: boolean;
  admin: boolean;
  surface?: Surface;
  version?: string;
  city?: string;
  /** Bucket unit: the account id when signed in, else the install id (FLAGS.md §4). */
  unit?: string;
};

/** What `who` gets, and whether they are in a running experiment (only those count exposures). */
export type Resolved = { value: FlagValue; inExperiment: boolean };

/** '1.2.3' → comparable number; anything else → null. */
export function versionNumber(version: string | undefined): number | null {
  const m = version ? /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/.exec(version) : null;
  return m ? (+m[1] * 10000 + +m[2]) * 10000 + +m[3] : null;
}

/** 0–9999, stable for the same input. FNV-1a with murmur's final mix: sync, so the same on server, app and tests. */
export function bucketOf(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) % 10000;
}

/**
 * Is `who` in the audience and its percent? `lenient`: facts that are unknown pass (the server, which cannot check what
 * the app says about itself, refuses only who it knows to be outside: FLAGS.md §4 "Trust").
 */
export function inAudience(key: string, rule: FlagRule, who: Who, lenient = false): boolean {
  const a = rule.audience;
  if (a.admins && !who.admin) return false;
  if (a.account === 'yes' && !who.account) return false;
  if (a.account === 'no' && who.account) return false;
  const unknown = (x: unknown) => x === undefined && lenient;
  if (a.surfaces?.length && !unknown(who.surface) && !(who.surface && a.surfaces.includes(who.surface))) return false;
  if (a.cities?.length && !unknown(who.city) && !(who.city && a.cities.includes(who.city))) return false;
  if ((a.minVersion || a.maxVersion) && !unknown(who.version)) {
    const v = versionNumber(who.version);
    const min = versionNumber(a.minVersion);
    const max = versionNumber(a.maxVersion);
    if (v === null || (min !== null && v < min) || (max !== null && v > max)) return false;
  }
  if (rule.percent >= 100) return true;
  if (unknown(who.unit)) return true;
  return !!who.unit && bucketOf(`${key}:${who.unit}`) < Math.round(Math.max(0, rule.percent) * 100);
}

/** A variant by its weights; its own hash, so the split does not follow the percent's bucket. */
export function variantBy(key: string, weights: Record<string, number>, unit: string | undefined): string | null {
  if (!unit) return null;
  const at = bucketOf(`${key}:variant:${unit}`) / 100; // 0–99.99
  let sum = 0;
  for (const [variant, weight] of Object.entries(weights)) {
    sum += weight;
    if (at < sum) return variant;
  }
  return null;
}

/** Why a rule is not valid for a flag, or null. Mutations refuse invalid rules; `resolve` treats them as missing. */
export function ruleProblem(spec: FlagSpec, rule: FlagRule): string | null {
  if (!['default', 'targeted', 'everyone'].includes(rule.state)) return 'state';
  if (!(rule.percent >= 0 && rule.percent <= 100)) return 'percent';
  const a = rule.audience;
  if (a.surfaces?.some((s) => !SURFACES.includes(s))) return 'surface';
  if (a.minVersion && versionNumber(a.minVersion) === null) return 'minVersion';
  if (a.maxVersion && versionNumber(a.maxVersion) === null) return 'maxVersion';
  if (a.cities?.some((c) => !/^[a-z0-9-]{1,60}$/.test(c))) return 'city';
  if (rule.state === 'default') return null;
  if (spec.kind === 'experiment') {
    if (rule.state === 'everyone') return typeof rule.value === 'string' && spec.variants.includes(rule.value) ? null : 'value';
    const w = rule.weights ?? {};
    const entries = Object.entries(w);
    if (entries.length < 2 || entries.some(([k, n]) => !spec.variants.includes(k) || !(n >= 0))) return 'weights';
    return Math.abs(entries.reduce((s, [, n]) => s + n, 0) - 100) < 1e-9 ? null : 'weights';
  }
  return typeof rule.value === 'boolean' ? null : 'value';
}

/** The value of one flag for `who`. Never throws: no rule or an invalid one gives the build's default. */
export function resolve(key: FlagKey, rule: FlagRule | null | undefined, who: Who, lenient = false): Resolved {
  return resolveWith(key, specOf(key), rule, who, lenient);
}

/** `resolve` for a given spec (tests use their own). */
export function resolveWith(key: string, spec: FlagSpec, rule: FlagRule | null | undefined, who: Who, lenient = false): Resolved {
  const fallback = { value: spec.default as FlagValue, inExperiment: false };
  if (!rule || ruleProblem(spec, rule)) return fallback;
  if (rule.state === 'default') return fallback;
  if (rule.state === 'everyone') return { value: rule.value!, inExperiment: false };
  if (!inAudience(key, rule, who, lenient)) return fallback;
  if (spec.kind !== 'experiment') return { value: rule.value!, inExperiment: false };
  const variant = variantBy(key, rule.weights!, who.unit);
  return variant ? { value: variant, inExperiment: true } : fallback;
}

// --- Experiments: day counts in `funnel` (FLAGS.md §7) ---

/** The funnel step of an experiment count: `x:<key>:<variant>:seen` or `x:<key>:<variant>:<goal>`. */
export const experimentStep = (key: string, variant: string, what: 'seen' | UseStep) => `x:${key}:${variant}:${what}`;

/** Is `step` a count the app may post for an experiment that exists? */
export function isExperimentStep(step: string): boolean {
  const [x, key, variant, what, ...rest] = step.split(':');
  if (x !== 'x' || rest.length || !isFlagKey(key)) return false;
  const spec = specOf(key);
  return spec.kind === 'experiment' && spec.variants.includes(variant) && (what === 'seen' || (spec.goals as readonly string[]).includes(what));
}

export type VariantResult = { variant: string; seen: number; goals: number; rate: number };

/**
 * Two-proportion z-test of `b` against `a`: the difference of rates and whether it is significant at 95 %.
 * `null` below `minSample` exposures in either: "noch zu wenig Daten".
 */
export function compare(a: VariantResult, b: VariantResult, minSample: number): { diff: number; z: number; significant: boolean } | null {
  if (a.seen < minSample || b.seen < minSample) return null;
  const pooled = (a.goals + b.goals) / (a.seen + b.seen);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / a.seen + 1 / b.seen));
  const diff = b.rate - a.rate;
  const z = se === 0 ? 0 : diff / se;
  return { diff, z, significant: Math.abs(z) >= 1.96 };
}

/** Sums funnel rows (`x:<key>:…` steps) into one result per variant. */
export function experimentResults(key: string, spec: FlagSpec, rows: readonly { step: string; count: number }[]): VariantResult[] {
  if (spec.kind !== 'experiment') return [];
  const goals: readonly string[] = spec.goals;
  return spec.variants.map((variant) => {
    let seen = 0;
    let reached = 0;
    for (const r of rows) {
      if (r.step === experimentStep(key, variant, 'seen')) seen += r.count;
      else if (goals.some((g) => r.step === `x:${key}:${variant}:${g}`)) reached += r.count;
    }
    return { variant, seen, goals: reached, rate: seen ? reached / seen : 0 };
  });
}
