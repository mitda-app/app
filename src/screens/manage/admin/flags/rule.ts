// The pure pieces of a Schalter's rule (docs/tech/FLAGS.md §3–§4): one fixed shape, so two rules that mean the same
// compare equal, and the rule an editor starts from. No translations, no app imports: runs under node:test.
import { SURFACES, type Audience, type FlagRule, type FlagSpec } from '../../../../../convex/lib/flags.ts';

export const evenWeights = (spec: FlagSpec): Record<string, number> => {
  const variants = spec.kind === 'experiment' ? spec.variants : [];
  // Whole numbers that sum to 100: the first ones take the rest of the division.
  return Object.fromEntries(variants.map((v, i) => [v, Math.floor(100 / variants.length) + (i < 100 % variants.length ? 1 : 0)]));
};

/** A rule in one fixed shape, so two rules that mean the same compare equal. `null`: the build's default. */
export function clean(spec: FlagSpec, rule: FlagRule | null | undefined): FlagRule | null {
  if (!rule || rule.state === 'default') return null;
  // The value of everyone outside a rule is the build's.
  if (rule.state === 'everyone') return { state: 'everyone', value: rule.value ?? spec.default, audience: {}, percent: 100 };
  const a = rule.audience;
  const audience: Audience = {};
  if (a.account) audience.account = a.account;
  if (a.surfaces?.length) audience.surfaces = SURFACES.filter((s) => a.surfaces!.includes(s));
  if (a.cities?.length) audience.cities = [...a.cities].sort();
  if (a.minVersion) audience.minVersion = a.minVersion;
  if (a.maxVersion) audience.maxVersion = a.maxVersion;
  if (a.admins) audience.admins = true;
  if (spec.kind === 'experiment') {
    const w = rule.weights ?? evenWeights(spec);
    return { state: 'targeted', weights: Object.fromEntries(spec.variants.filter((v) => v in w).map((v) => [v, w[v]])), audience, percent: rule.percent };
  }
  return { state: 'targeted', value: rule.value ?? !spec.default, audience, percent: rule.percent };
}
export const same = (spec: FlagSpec, a: FlagRule | null | undefined, b: FlagRule | null | undefined) => JSON.stringify(clean(spec, a)) === JSON.stringify(clean(spec, b));

/** The rule to start editing from: the stored one, or the default with sensible values behind it. */
export const draftOf = (spec: FlagSpec, rule: FlagRule | null | undefined): FlagRule => ({
  state: 'default',
  audience: {},
  percent: 100,
  ...(spec.kind === 'experiment' ? { weights: evenWeights(spec), value: spec.default } : { value: !spec.default }),
  ...rule,
});

/** A kill switch is "off" when everyone gets false (or no rule and the build says false). */
export const isOff = (spec: FlagSpec, rule: FlagRule | null) => (rule?.state === 'everyone' ? rule.value === false : !rule || rule.state === 'default' ? spec.default === false : false);
/** The rule that puts a kill switch on or off for everyone: the build's default when it already says so. */
export const killRule = (spec: FlagSpec, on: boolean): FlagRule | null => (spec.default === on ? null : { state: 'everyone', value: on, audience: {}, percent: 100 });

/** A key as a title: it may wrap at its humps ("heimweg" / "Live") instead of mid-word, in a display font on a narrow sheet. */
export const keyTitle = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, '$1​$2');
