// Schalter (docs/tech/FLAGS.md §6–§8): a rule in words, what changed between two rules, experiment verdicts, Berlin time.
import type { FunctionReturnType } from 'convex/server';

import type { api } from '@convex/_generated/api';
import { compare, type Audience, type FlagRule, type FlagSpec, type FlagValue, type VariantResult } from '@convex/lib/flags';
import { CITY_TZ, DAY, fromWallClock, wallClock } from '@convex/lib/time';
import { i18n, t } from '@/i18n';
import { formatDate } from '@/utils/format';

import { clean } from './rule';

export type FlagsList = FunctionReturnType<typeof api.flags.list>;
export type FlagRow = FlagsList['flags'][number];
export type Options = FunctionReturnType<typeof api.flags.audienceOptions>;
export type Results = FunctionReturnType<typeof api.flags.results>;

export const f = (key: string, options?: Record<string, unknown>): string => t(`manage.flags.${key}`, options);

// The rule's own logic (one fixed shape, the draft, a kill switch's two rules) has no words in it: rule.ts, with its test.
export * from './rule';

export const variantName = (v: string) => v.toUpperCase();

/** A log entry's `detail`, read back: null when there is none or it is unreadable. */
export const parse = <T,>(detail: string | null | undefined): T | null => {
  try {
    return detail ? (JSON.parse(detail) as T) : null;
  } catch {
    return null;
  }
};
const valueWord = (v: FlagValue | undefined, capital = false) =>
  typeof v === 'string' ? variantName(v) : f(v ? (capital ? 'On' : 'on') : capital ? 'Off' : 'off');
export const join = (items: string[]) => (items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')}${f('who.and')}${items.at(-1)}`);
export type CityName = (slug: string) => string;

/** "Ab 1.8.0 bis 1.9.0", "Ab 1.8.0", "Egal": the versions of an audience, as a value on its own. */
export const versionText = (a: Audience) =>
  a.minVersion && a.maxVersion
    ? f('versionRange', { from: a.minVersion, to: a.maxVersion })
    : a.minVersion
      ? f('versionFrom', { version: a.minVersion })
      : a.maxVersion
        ? f('versionTo', { version: a.maxVersion })
        : f('anyVersion');

/** "20 % auf Android in Chemnitz, ab 1.8.0": who a targeted rule reaches. */
function whoText(rule: FlagRule, city: CityName) {
  const a = rule.audience;
  return [
    rule.percent >= 100 ? f('who.all') : f('who.percent', { percent: rule.percent }),
    a.surfaces?.length ? f('who.surfaces', { list: join(a.surfaces.map((s) => f(`surface.${s}`))) }) : '',
    a.cities?.length ? f('who.cities', { list: join(a.cities.map(city)) }) : '',
    a.minVersion ? f('who.from', { version: a.minVersion }) : '',
    a.maxVersion ? f('who.to', { version: a.maxVersion }) : '',
    a.account === 'yes' ? f('who.account') : a.account === 'no' ? f('who.guests') : '',
    a.admins ? f('who.team') : '',
  ].join('');
}
const weightsText = (w: Record<string, number> | undefined) =>
  Object.entries(w ?? {})
    .map(([v, n]) => `${variantName(v)} ${n}`)
    .join(' / ');

/** The state as a sentence (FLAGS.md §6): "An für 20 % auf Android in Chemnitz, ab 1.8.0". */
export function stateText(spec: FlagSpec, stored: FlagRule | null | undefined, city: CityName): string {
  const rule = clean(spec, stored);
  if (!rule) return spec.kind === 'kill' && spec.default ? f('state.killOn') : f('state.default', { value: valueWord(spec.default) });
  if (rule.state === 'everyone') return typeof rule.value === 'string' ? f('state.everyoneVariant', { variant: variantName(rule.value) }) : f('state.everyone', { value: valueWord(rule.value, true) });
  if (spec.kind === 'experiment') return f('state.test', { weights: weightsText(rule.weights), who: whoText(rule, city) });
  return f('state.targeted', { value: valueWord(rule.value, true), who: whoText(rule, city) });
}

/** The state in a word or two, for a planned flip and the log: "Für alle", "Zielgruppe", "Standard". */
export function shortText(spec: FlagSpec, stored: FlagRule | null | undefined): string {
  const rule = clean(spec, stored);
  if (!rule) return f('short.default');
  if (rule.state === 'targeted') return f('short.targeted');
  return typeof rule.value === 'string' ? f('short.everyoneVariant', { variant: variantName(rule.value) }) : f(rule.value ? 'short.everyoneOn' : 'short.everyoneOff');
}

export type DiffRow = { label: string; from: string; to: string };

/**
 * What differs between two rules, field by field, in words. The audience only between two rules that have one: into
 * or out of "Zielgruppe" the state says it, and the sentence of the new rule says the rest.
 */
export function diffRows(spec: FlagSpec, before: FlagRule | null | undefined, after: FlagRule | null | undefined, city: CityName): DiffRow[] {
  const a = clean(spec, before);
  const b = clean(spec, after);
  const both = a?.state === 'targeted' && b?.state === 'targeted';
  const fields = (r: FlagRule | null): Record<string, string> => {
    const x = r?.audience ?? {};
    return {
      state: shortText(spec, r),
      ...(both && {
        value: spec.kind === 'experiment' ? '' : valueWord(r!.value, true),
        weights: weightsText(r!.weights),
        percent: f('sharePercent', { percent: r!.percent }),
        surfaces: x.surfaces?.length ? join(x.surfaces.map((s) => f(`surface.${s}`))) : f('everywhere'),
        cities: x.cities?.length ? join(x.cities.map(city)) : f('everywhere'),
        version: versionText(x),
        account: f(`account.${x.account ?? 'any'}`),
        team: f(x.admins ? 'yes' : 'no'),
      }),
    };
  };
  const from = fields(a);
  const to = fields(b);
  return Object.keys(from)
    .filter((k) => from[k] !== to[k] && (from[k] || to[k]))
    .map((k) => ({ label: f(`field.${k}`), from: from[k] || '–', to: to[k] || '–' }));
}

/** One line for a diff: "Anteil: 10 % → 20 %, Städte: alle → Chemnitz". */
export const diffLine = (rows: DiffRow[]) => (rows.length ? rows.map((r) => `${r.label}: ${r.from} → ${r.to}`).join(', ') : f('logSame'));

/** The expiry cell: a date, or how soon; `soon` from 14 days before (the deploy check's grace starts then). */
export function expiry(spec: FlagSpec, now: number): { text: string; soon: boolean } {
  if (spec.expires === 'never') return { text: f('never'), soon: false };
  const at = Date.parse(`${spec.expires}T00:00:00Z`);
  const days = Math.ceil((at - now) / DAY);
  if (days <= 0) return { text: f('expired'), soon: true };
  return days <= 14 ? { text: f('expiresIn', { count: days }), soon: true } : { text: formatDate(at), soon: false };
}

// The date picker works in the device's time; the admin area plans in Berlin time (FLAGS.md §8).
/** Berlin wall clock of `ms` as the same wall clock in device time, for the picker. */
export const toPicker = (ms: number) => {
  const w = wallClock(ms, CITY_TZ);
  return new Date(w.y, w.m - 1, w.d, w.h, w.min).getTime();
};
/** The picker's device-time wall clock, read as Berlin time. */
export const fromPicker = (ms: number) => {
  const d = new Date(ms);
  return fromWallClock(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), CITY_TZ, d.getMinutes());
};

const signedPercent = new Intl.NumberFormat(i18n.locale, { style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 0 });
const signedPoints = new Intl.NumberFormat(i18n.locale, { signDisplay: 'exceptZero', minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const ratePercent = new Intl.NumberFormat(i18n.locale, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });

export type Verdict =
  | { kind: 'few'; seen: number; min: number }
  | { kind: 'done'; best: VariantResult; line: string; body: string; sure: boolean };

/**
 * The best variant against the next one (the default when the best is another), with `compare`'s two-proportion test.
 * Below the minimum sample in either: "noch zu wenig Daten".
 */
export function verdict(spec: FlagSpec, results: Results): Verdict | null {
  const vs = results.variants;
  if (vs.length < 2) return null;
  const sorted = [...vs].sort((x, y) => y.rate - x.rate);
  const best = sorted[0];
  const other = best.variant === spec.default ? sorted[1] : (vs.find((v) => v.variant === spec.default) ?? sorted[1]);
  const c = compare(other, best, results.minSample);
  if (!c) return { kind: 'few', seen: Math.min(...vs.map((v) => v.seen)), min: results.minSample };
  const diff = signedPercent.format(other.rate ? c.diff / other.rate : 0);
  const points = signedPoints.format(c.diff * 100);
  return {
    kind: 'done',
    best,
    sure: c.significant,
    line: f(c.significant ? 'sure' : 'unsure', { variant: variantName(best.variant), diff }),
    body: f(c.significant ? 'sureBody' : 'unsureBody', { points }),
  };
}
