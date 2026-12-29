// /flag-edit?key=…: one Schalter's editor on its own surface (docs/tech/FLAGS.md §6, §8; mock-up flags.html §2): pick
// the rule (no keyboard: every row of the audience opens a list to pick from), see its reach above the button, then
// review before → after and save, or plan it for later. `plan`: opens on the plan step; `undo`: the review of setting
// a logged "before" again. One surface for every step (`Frame`'s `step`), so nothing opens over the editor.
import { Host, Slider } from '@expo/ui';
import { useConvex, useMutation, useQuery } from 'convex/react';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { ruleProblem, SURFACES, type Audience, type FlagRule } from '@convex/lib/flags';
import { Button } from '@/components/button';
import { ChoiceChips, DateTimeField, ListRow, Section, SwitchRow, useLeaveGuard } from '@/components/form';
import { Icon } from '@/components/icon';
import { Message } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { useGoBack } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { colors, selectFade, space, unfitOpacity } from '@/constants/theme';
import { useRowAction } from '@/hooks/use-row-action';
import { useRun } from '@/hooks/use-run';
import { i18n, t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatStamp } from '@/utils/format';

import { Frame } from '../../facts/editor';
import { InfoCard, PageSkeleton } from '../../page';
import { Diff } from '../../tile';
import { clean, diffRows, draftOf, evenWeights, f, fromPicker, join, keyTitle, parse, same, shortText, stateText, toPicker, variantName, versionText, type CityName, type FlagRow, type Options } from './model';

/** A row of the audience that opens its list. */
type Pick = 'account' | 'surfaces' | 'cities' | 'version';
type Step = 'edit' | 'review' | 'schedule' | Pick;
type Logged = { before: FlagRule | null; after: FlagRule | null };
const NONE: FlagRule = { state: 'default', audience: {}, percent: 100 };
const share = new Intl.NumberFormat(i18n.locale, { style: 'percent', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat(i18n.locale);

/** One answer of a query, asked once per `args` and not again when the data moves (convex/flags.ts `reach`). The last one stays while the next comes. */
function useAsked<A, T>(ask: (convex: ReturnType<typeof useConvex>, args: A) => Promise<T>, args: A) {
  const convex = useConvex();
  const json = JSON.stringify(args);
  const [got, setGot] = useState<{ value: T } | { error: unknown }>();
  useEffect(() => {
    let on = true;
    ask(convex, JSON.parse(json) as A).then(
      (value) => on && setGot({ value }),
      (error: unknown) => on && setGot({ error }),
    );
    return () => {
      on = false;
    };
  }, [ask, convex, json]);
  if (got && 'error' in got) throw got.error; // to the screen's error state, as useQuery does
  return got?.value;
}
const askOptions = (convex: ReturnType<typeof useConvex>) => convex.query(api.flags.audienceOptions, {});
const askReach = (convex: ReturnType<typeof useConvex>, args: { key: string; rule: FlagRule }) => convex.query(api.flags.reach, args);

/** The editor's route: waits for the flag and the lists it picks from, then mounts the form with them. */
export function FlagEditor({ flagKey, plan, undo }: { flagKey: string; plan?: boolean; undo?: string }) {
  const data = useQuery(api.flags.list, {});
  const options = useAsked(askOptions, null);
  const flag = data?.flags.find((x) => x.key === flagKey);
  if (data === undefined || options === undefined) {
    return (
      <Frame title={keyTitle(flagKey)}>
        <PageSkeleton />
      </Frame>
    );
  }
  if (!flag) {
    return (
      <Frame title={keyTitle(flagKey)}>
        <Message icon="flag" title={f('gone')} />
      </Frame>
    );
  }
  return <Editor flag={flag} options={options} plan={!!plan} undo={undo} />;
}

/** The reach of a rule, asked once the picking has settled for a moment; the last number stays while the next comes. */
function useReach(key: string, rule: FlagRule | null) {
  const json = JSON.stringify(rule ?? NONE);
  const [settled, setSettled] = useState(json);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(json), 300);
    return () => clearTimeout(timer);
  }, [json]);
  return useAsked(askReach, { key, rule: JSON.parse(settled) as FlagRule });
}
type Reach = ReturnType<typeof useReach>;
/** "Erreicht etwa 340 Geräte, 12 % der aktiven"; `team`: the rule reaches admins only, counted as accounts. */
const reachText = (r: Reach, team = false) =>
  !r ? f('reachWait') : team ? f('reachTeam', { count: r.reach }) : f('reach', { count: r.reach, n: num.format(r.reach), share: share.format(r.active ? r.reach / r.active : 0) });

/** Greyed and not pressable while the mode does not use it, instead of leaving: the editor never jumps (mock-up §2). One block each, so the page's gap stays between them. */
function Use({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <Animated.View pointerEvents={on ? 'auto' : 'none'} aria-disabled={!on} style={[{ opacity: on ? 1 : unfitOpacity }, selectFade]}>
      {children}
    </Animated.View>
  );
}

/** One choice of a list: filled when picked, the outline when not. A tap picks in place, so no chevron. */
function Option({ title, subtitle, on, onPress }: { title: string; subtitle?: string; on: boolean; onPress: () => void }) {
  return (
    <ListRow
      leading={<Icon name={on ? 'checked' : 'unchecked'} size="button" color={on ? colors.label : colors.secondaryLabel} />}
      title={title}
      subtitle={subtitle}
      accessory={null}
      accessibilityLabel={on ? `${title}, ${f('picked')}` : title}
      onPress={onPress}
    />
  );
}
const toggle = <T extends string>(list: readonly T[] | undefined, value: T): T[] => (list?.includes(value) ? list.filter((x) => x !== value) : [...(list ?? []), value]);

/** What every step works on: the draft, where the editor is, and the way out. It outlives a change of step. */
function useEditor({ flag, options, plan, undo }: { flag: FlagRow; options: Options; plan: boolean; undo?: string }) {
  const { spec, key } = flag;
  const back = useGoBack();
  const set = useMutation(api.flags.set);
  const undoTo = useMutation(api.flags.undo);
  const schedule = useMutation(api.flags.schedule);
  const unschedule = useMutation(api.flags.unschedule);
  const act = useRowAction();
  const { busy, error, run } = useRun();
  // Undo of an older change: its "before" is the rule to review (FLAGS.md §6 "Log").
  const entry = undo ? flag.log.find((l) => l.id === undo && l.action === 'flag.set') : undefined;
  const logged = parse<Logged>(entry?.detail) ?? undefined;
  const [draft, setDraft] = useState<FlagRule>(() => draftOf(spec, logged ? logged.before : flag.rule));
  const [step, setStep] = useState<Step>(logged ? 'review' : plan ? 'schedule' : 'edit');
  const [keep, setKeep] = useState(true);
  const [at, setAt] = useState<number>();
  const [now] = useState(() => Date.now());
  // The rule as it opened (an undo opens on the logged one): leaving with it changed asks first.
  const [opened] = useState(() => JSON.stringify(draft));
  const allow = useLeaveGuard(JSON.stringify(draft) !== opened);
  const leave = () => {
    allow();
    back();
  };

  const names = new Map(options.cities.map((c) => [c.slug, c.name]));
  const city: CityName = (slug) => names.get(slug) ?? slug;
  const after = clean(spec, draft);
  const problem = after && ruleProblem(spec, after);
  const changed = !same(spec, flag.rule, draft);
  const reach = useReach(key, after);
  const reachNow = useReach(key, clean(spec, flag.rule));
  const update = (patch: Partial<FlagRule>) => setDraft((d) => ({ ...d, ...patch }));
  const aud = (patch: Partial<Audience>) => setDraft((d) => ({ ...d, audience: { ...d.audience, ...patch } }));
  const live = spec.kind === 'kill';
  const loud = live || flag.rule?.state === 'everyone' || after?.state === 'everyone';
  const reaches = reachText(reach, after?.state === 'targeted' && !!after.audience.admins);
  const edit = () => setStep('edit');
  return { flag, options, plan, entry, logged, draft, step, setStep, keep, setKeep, at, setAt, now, leave, city, after, problem, changed, reach, reachNow, reaches, update, aud, live, loud, edit, set, undoTo, schedule, unschedule, act, busy, error, run };
}
type State = ReturnType<typeof useEditor>;

// The steps are plain functions, not components: they return the one `Frame`, which stays mounted from step to step (the web's
// dialog would open again, the first page would fade in).

/** Before → after, how many it reaches, and the save. */
function review({ flag, entry, logged, draft, step, setStep, keep, setKeep, leave, city, after, problem, changed, reach, reachNow, reaches, live, loud, edit, set, undoTo, unschedule, busy, error, run }: State) {
  const { spec, key } = flag;
  // Still the logged rule: an undo, logged as one. Edited on the way: a change like any other.
  const undoing = entry && logged && same(spec, logged.before, draft) ? entry : undefined;
  const save = () =>
    run(
      async () => {
        if (undoing) {
          await undoTo({ logId: undoing.id as Id<'auditLog'> });
          if (!keep) for (const s of flag.schedules) await unschedule({ id: s.id });
        } else await set({ key, rule: after, keepSchedules: keep });
      },
      () => {
        leave();
        return f(undoing ? 'undone' : 'saved', { key });
      },
    );
  const first = flag.schedules[0];
  const rows = diffRows(spec, flag.rule, after, city);
  return (
    <Frame
      step={step}
      title={f('review')}
      line={f(undoing ? 'undoBody' : live ? 'reviewBodyLive' : 'reviewBody', { key })}
      error={error}
      note={!changed ? f('unchanged') : loud ? f('pushNote') : undefined}
      actions={
        <>
          <Button label={t('common.save')} busy={busy} disabled={!changed || !!problem} onPress={save} />
          <Button variant="plain" label={f('later')} disabled={!changed || !!problem} onPress={() => setStep('schedule')} />
        </>
      }>
      <Section>
        <ListRow icon="history" meta={f('before')} title={stateText(spec, flag.rule, city)} />
        {/* The way back into the rule: closing the surface would drop the draft. */}
        <ListRow icon="edit" meta={f('after')} title={stateText(spec, after, city)} onPress={edit} />
      </Section>
      {rows.length ? <Diff rows={rows} /> : null}
      <InfoCard
        icon="group"
        title={reaches}
        hint={[reachNow ? f('reachBefore', { count: num.format(reachNow.reach) }) : '', reach?.truncated ? f('reachTruncated', { count: num.format(reach.active) }) : ''].filter(Boolean).join(' ') || undefined}
      />
      {first ? (
        <Section>
          <SwitchRow
            icon="time"
            label={f('keep')}
            hint={f('keepHint', { count: flag.schedules.length, first: `${formatStamp(first.at)} → ${shortText(spec, first.rule)}`, rest: flag.schedules.length - 1 })}
            value={keep}
            onValueChange={setKeep}
          />
        </Section>
      ) : null}
    </Frame>
  );
}

/** The same rule, later. */
function planning({ flag, step, at, setAt, now, leave, city, after, problem, changed, edit, schedule, unschedule, act, busy, error, run }: State) {
  const { spec, key } = flag;
  const past = at !== undefined && at <= now;
  const submit = () =>
    run(
      () => schedule({ key, at: at!, rule: after }),
      () => {
        leave();
        return f('planDone', { when: formatStamp(at!) });
      },
    );
  return (
    <Frame
      step={step}
      title={f('plan')}
      line={f('planBody')}
      error={error}
      note={!changed ? f('planFirst') : past ? f('whenPast') : undefined}
      actions={<Button label={at === undefined || past ? f('planPick') : f('planFor', { when: formatStamp(at) })} busy={busy} disabled={at === undefined || past || !changed || !!problem} onPress={submit} />}>
      <Section>
        <ListRow icon="edit" meta={f('then')} title={stateText(spec, after, city)} onPress={edit} />
      </Section>
      <Section footer={f('whenHint')}>
        <DateTimeField label={f('when')} mode="datetime" value={at === undefined ? undefined : toPicker(at)} onChange={(v) => setAt(fromPicker(v))} />
      </Section>
      {flag.schedules.length ? (
        <Section title={f('planned2')}>
          {flag.schedules.map((s) => (
            <ListRow
              key={s.id}
              icon="time"
              title={`${formatStamp(s.at)} → ${shortText(spec, s.rule)}`}
              accessory="trash"
              onPress={() =>
                confirm({
                  title: f('unplanAsk'),
                  body: f('unplanBody', { when: formatStamp(s.at), state: shortText(spec, s.rule) }),
                  action: t('common.delete'),
                  onConfirm: () => void act(() => unschedule({ id: s.id }), f('unplanned')),
                })
              }
            />
          ))}
        </Section>
      ) : null}
    </Frame>
  );
}

/** One row of the audience, opened as its list. */
function pickList({ options, draft, aud, edit }: State, step: Pick) {
  const a = draft.audience;
  // A version a rule still names, though no active device runs it any more, stays in the list.
  const versions = (picked: string | undefined) => (picked && !options.versions.some((v) => v.version === picked) ? [{ version: picked, installs: 0 }, ...options.versions] : options.versions);
  return (
    <Frame step={step} title={f(`field.${step}`)} line={f(`pick.${step}`)} actions={<Button label={t('common.done')} onPress={edit} />}>
      {step === 'account' ? (
        <Section>
          {(['any', 'yes', 'no'] as const).map((v) => (
            <Option key={v} title={f(`account.${v}`)} on={(a.account ?? 'any') === v} onPress={() => aud({ account: v === 'any' ? undefined : v })} />
          ))}
        </Section>
      ) : step === 'surfaces' ? (
        <Section>
          {SURFACES.map((s) => (
            <Option key={s} title={f(`surface.${s}`)} on={!!a.surfaces?.includes(s)} onPress={() => aud({ surfaces: toggle(a.surfaces, s) })} />
          ))}
        </Section>
      ) : step === 'cities' ? (
        <Section>
          {options.cities.map((c) => (
            <Option key={c.slug} title={c.name} on={!!a.cities?.includes(c.slug)} onPress={() => aud({ cities: toggle(a.cities, c.slug) })} />
          ))}
        </Section>
      ) : (
        (['minVersion', 'maxVersion'] as const).map((field) => (
          <Section key={field} title={f(field === 'minVersion' ? 'versionFromTitle' : 'versionToTitle')}>
            <Option key="any" title={f('anyVersion')} on={!a[field]} onPress={() => aud({ [field]: undefined })} />
            {versions(a[field]).map((v) => (
              <Option key={v.version} title={v.version} subtitle={f('versionPick', { count: v.installs, n: num.format(v.installs) })} on={a[field] === v.version} onPress={() => aud({ [field]: v.version })} />
            ))}
          </Section>
        ))
      )}
    </Frame>
  );
}

/** The rule itself. */
function rule({ flag, plan, draft, step, setStep, city, problem, changed, reaches, update, aud }: State) {
  const { spec, key } = flag;
  const targeted = draft.state === 'targeted';
  const a = draft.audience;
  const presets = [evenWeights(spec), ...(spec.kind === 'experiment' && spec.variants.length === 2 ? [90, 80, 20, 10].map((n) => ({ [spec.variants[0]]: n, [spec.variants[1]]: 100 - n })) : [])];
  const weightLabel = (w: Record<string, number>) =>
    Object.entries(w)
      .map(([v, n]) => `${variantName(v)} ${n}`)
      .join(' / ');
  return (
    <Frame
      step={step}
      title={keyTitle(key)}
      line={f('editBody', { about: spec.about, kind: f(`kind.${spec.kind}`) })}
      // What "Weiter" is about to change, right above it (mock-up §2).
      note={problem ? f('invalid') : changed ? reaches : f('unchanged')}
      actions={<Button label={f('next')} disabled={!changed || !!problem} onPress={() => setStep(plan ? 'schedule' : 'review')} />}>
      <Segmented
        options={(['default', 'targeted', 'everyone'] as const).map((value) => ({ value, label: f(`modes.${value}`) }))}
        value={draft.state}
        onChange={(state) => update({ state })}
      />
      {spec.kind === 'experiment' ? (
        draft.state === 'everyone' ? (
          <Section title={f('winner')}>
            <ChoiceChips single options={spec.variants.map((v) => ({ value: v, label: variantName(v) }))} value={[String(draft.value ?? spec.default)]} onChange={(v) => v[0] && update({ value: v[0] })} />
          </Section>
        ) : (
          <Use on={targeted}>
            <Section title={f('split')}>
              <ChoiceChips
                single
                options={presets.map((w) => ({ value: JSON.stringify(w), label: weightLabel(w) }))}
                value={[JSON.stringify(draft.weights ?? evenWeights(spec))]}
                onChange={(v) => v[0] && update({ weights: JSON.parse(v[0]) as Record<string, number> })}
              />
            </Section>
          </Use>
        )
      ) : (
        <Use on={draft.state !== 'default'}>
          <Section>
            {/* The switch says on or off: the label and the icon stay as they are. */}
            <SwitchRow icon="flag" label={f(draft.state === 'everyone' ? 'valueEveryone' : 'valueTargeted')} value={draft.value === true} onValueChange={(value) => update({ value })} />
          </Section>
        </Use>
      )}
      <Use on={targeted}>
        <Section>
          <ListRow icon="person" title={f('field.account')} subtitle={f(`account.${a.account ?? 'any'}`)} onPress={() => setStep('account')} />
          <ListRow
            icon="phone"
            title={f('field.surfaces')}
            subtitle={a.surfaces?.length ? join(SURFACES.filter((s) => a.surfaces!.includes(s)).map((s) => f(`surface.${s}`))) : f('everywhere')}
            onPress={() => setStep('surfaces')}
          />
          <ListRow icon="place" title={f('field.cities')} subtitle={a.cities?.length ? join(a.cities.map(city)) : f('everywhere')} onPress={() => setStep('cities')} />
          <ListRow icon="store" title={f('field.version')} subtitle={versionText(a)} onPress={() => setStep('version')} />
          <SwitchRow icon="admin" label={f('field.team')} value={!!a.admins} onValueChange={(admins) => aud({ admins: admins || undefined })} />
        </Section>
      </Use>
      <Use on={targeted}>
        <Section>
          {/* One block: the slider belongs to its label, no hairline between them. */}
          <View>
            <ListRow
              icon="percent"
              title={f('share')}
              trailing={
                <ThemedText variant="headline" style={{ fontVariant: ['tabular-nums'] }}>
                  {f('sharePercent', { percent: draft.percent })}
                </ThemedText>
              }
            />
            <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md }} aria-label={f('share')}>
              <Host matchContents={{ vertical: true }} style={{ alignSelf: 'stretch' }}>
                <Slider value={draft.percent} min={0} max={100} step={1} disabled={!targeted} onValueChange={(p) => update({ percent: Math.round(p) })} />
              </Host>
            </View>
          </View>
        </Section>
      </Use>
    </Frame>
  );
}

function Editor(props: Parameters<typeof useEditor>[0]) {
  const state = useEditor(props);
  if (state.step === 'review') return review(state);
  if (state.step === 'schedule') return planning(state);
  return state.step === 'edit' ? rule(state) : pickList(state, state.step);
}
