// /manage/admin/flags: Schalter (docs/tech/FLAGS.md §6–§8). The admin's one list (../list.tsx): a row per flag with its
// state in a sentence; a kill switch carries its native switch. A row opens its panel: what it does, for whom, the
// result of an experiment, "Auf diesem Gerät", its changes. Its rule is edited on the route /flag-edit.
import { useMutation, useQuery } from 'convex/react';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useRef } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import type { FlagKey, FlagRule, FlagSpec, FlagValue } from '@convex/lib/flags';
import { DAY } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ChoiceChips, ListRow, Section, SwitchRow, Toggle, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { colors, radius, space, useBrand } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { i18n, t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { setOverride, useOverrides } from '@/utils/flags';
import { formatDate, formatStamp } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { Block, ListSkeleton, NotFound, Tail } from '../../page';
import { Fact, Facts } from '../../tile';
import { ThumbIcon } from '../thumb';
import { useRowAction } from '../actions';
import { ItemList } from '../list';
import { AdminScreen, Dock, dots, ListOrDetail, PaneHead, useSelection, type PaneProps } from '../panes';
import { kindName } from '../thing';
import { diffLine, diffRows, expiry, f, isOff, killRule, parse, ratePercent, shortText, stateText, variantName, verdict, type CityName, type FlagRow, type Results } from './model';

const KIND_ICON = { kill: 'power', release: 'flag', experiment: 'flask' } as const;
/** The editor (src/app/flag-edit.tsx). `plan`: straight on to "Später umschalten"; `undo`: the review of setting a logged "before" again. */
export const editHref = (key: string, extra?: { plan?: boolean; undo?: string }) =>
  `/flag-edit?key=${encodeURIComponent(key)}${extra?.plan ? '&plan=1' : ''}${extra?.undo ? `&undo=${extra.undo}` : ''}` as Href;

/** The admin log, only this flag's entries. */
const logHref = (key: string) => `/manage/admin/log?target=${encodeURIComponent(`flag:${key}`)}` as Href;

/** A logged change, read back. Anything unreadable is left out of the history. */
type Logged = { before: FlagRule | null; after: FlagRule | null; via?: 'undo' | 'schedule' };

/** Runs at most once per tap: a double tap on a tile would stack the editor (a modal page) or the confirm sheet twice. */
function useOnce() {
  const last = useRef(0);
  return (run: () => void) => {
    const now = Date.now();
    if (now - last.current < 600) return;
    last.current = now;
    run();
  };
}

/** Sets a rule as a row action: haptic, toast, and the toast's "Rückgängig" sets `undo` again. */
function useSetFlag() {
  const set = useMutation(api.flags.set);
  const toast = useToast();
  const run = async (key: string, rule: FlagRule | null, done: string, undo?: FlagRule | null) => {
    try {
      await set({ key, rule, keepSchedules: true });
      haptic.success();
      toast.show(done, undo === undefined ? undefined : { undo: () => void run(key, undo, f('restored')) });
    } catch (e) {
      haptic.error();
      toast.show(errorText(e));
    }
  };
  return run;
}

/** The clock, the flags and what their rows and panels say about them, from one subscription. */
function useFlags() {
  const data = useQuery(api.flags.list, {});
  const options = useQuery(api.flags.audienceOptions, {});
  const names = new Map(options?.cities.map((c) => [c.slug, c.name]));
  const city: CityName = (slug) => names.get(slug) ?? slug;
  return { data, city, now: useNow() };
}

const isKilled = (x: FlagRow) => x.spec.kind === 'kill' && isOff(x.spec, x.rule);
const stateOf = (x: FlagRow, city: CityName) => (isKilled(x) && x.updatedAt ? f('state.killOffSince', { when: formatStamp(x.updatedAt), who: x.updatedBy ?? f('someone') }) : stateText(x.spec, x.rule, city));
const flagBadge = (x: FlagRow, now: number): BadgeSpec | null => (isKilled(x) ? { label: f('Off'), tone: 'alert' } : expiry(x.spec, now).soon ? { label: t('manage.frame.col.until'), tone: 'wait' } : null);
const FlagIcon = ({ x, now, small }: { x: FlagRow; now: number; small?: boolean }) => <ThumbIcon icon={KIND_ICON[x.spec.kind]} light={isKilled(x) ? 'act' : expiry(x.spec, now).soon ? 'wait' : undefined} small={small} />;

/** A kill switch's own switch. Off hits everyone: our sheet first; back on (the normal case) needs none. */
function useKill() {
  const setFlag = useSetFlag();
  const once = useOnce();
  return (x: FlagRow, on: boolean) => {
    const set = (value: boolean, done: string) => void setFlag(x.key, killRule(x.spec, value), done, x.rule);
    if (on) return set(true, f('revived', { key: x.key }));
    once(() => confirm({ title: f('killAsk'), body: f('killBody', { key: x.key }), action: f('killAction'), onConfirm: () => set(false, f('killed', { key: x.key })) }));
  };
}

const path = (id: string) => `/manage/admin/flags?id=${id}`;

function List({ initial }: { initial?: string }) {
  const { selected, open, swap, done } = useSelection(initial, path);
  const { data, city, now } = useFlags();
  const forced = useOverrides();
  const kill = useKill();
  // Kill switches first, then by last change (FLAGS.md §6).
  const flags = [...(data?.flags ?? [])].sort((a, b) => Number(b.spec.kind === 'kill') - Number(a.spec.kind === 'kill') || (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  return (
    <AdminScreen title={f('title')} section="flags" thing={selected ? { kind: 'flag', id: selected } : undefined} detail={selected ? <FlagPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!data ? (
        <ListSkeleton rows={4} />
      ) : (
        <ItemList
          names={{ with: t('manage.frame.col.does'), when: t('manage.frame.col.changed') }}
          filters={(['kill', 'release', 'experiment', 'device'] as const).map((tag) => ({ tag, label: f(`filter.${tag}`) }))}
          selected={selected}
          items={flags.map((x) => {
            const next = x.schedules[0];
            const here = forced[x.key as FlagKey];
            return {
              key: x.key,
              lead: (small) => <FlagIcon x={x} now={now} small={small} />,
              title: x.key,
              line: dots(stateOf(x, city), next && f('plannedValue', { when: formatStamp(next.at), state: shortText(x.spec, next.rule) }), here !== undefined && f('device', { value: forcedText(here) })),
              find: x.spec.about,
              // A switch hangs together with nothing; what it does is what its name does not say.
              aside: (
                <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={2}>
                  {x.spec.about}
                </ThemedText>
              ),
              when: x.updatedAt ? formatDate(x.updatedAt) : f('lastNever'),
              at: x.updatedAt,
              badge: flagBadge(x, now),
              tags: [x.spec.kind, here === undefined ? '' : 'device'],
              trailing: x.spec.kind === 'kill' ? <Toggle label={x.key} value={!isKilled(x)} onValueChange={(on) => kill(x, on)} /> : undefined,
              onPress: () => open(x.key),
            };
          })}
        />
      )}
      {data?.unknown.length ? (
        <Section title={f('unknown')} footer={f('unknownHint')}>
          {data.unknown.map((key) => (
            <ListRow key={key} leading={<ThumbIcon icon="help" />} title={key} />
          ))}
        </Section>
      ) : null}
    </AdminScreen>
  );
}

/** /manage/admin/flags (+ `?id=<key>`) */
export function AdminFlags() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <ListOrDetail selected={id} path={path} section="flags" kind="flag" title={kindName('flag')} pane={FlagPane} list={<List initial={id} />} />;
}

/**
 * One switch: what it does and for whom, an experiment's result, what this device is forced to, and its changes with
 * their "Rückgängig". Its rule is changed on a page of its own (/flag-edit), step by step.
 */
export function FlagPane({ id, done }: PaneProps) {
  const router = useRouter();
  const once = useOnce();
  const kill = useKill();
  const { data, city, now } = useFlags();
  const forced = useOverrides()[id as FlagKey];
  const x = data?.flags.find((y) => y.key === id);
  if (!data) return <ListSkeleton rows={4} />;
  if (!x) return <NotFound back={f('title')} onBack={() => done(true)} />;
  const { spec, key } = x;
  const next = x.schedules[0];
  const choices: { value: string; label: string; force: FlagValue | null }[] = [
    { value: 'same', label: f('deviceSame'), force: null },
    ...(spec.kind === 'experiment'
      ? spec.variants.map((v) => ({ value: `variant:${v}`, label: f('deviceVariant', { variant: variantName(v) }), force: v }))
      : [
          { value: 'on', label: f('deviceOn'), force: true },
          { value: 'off', label: f('deviceOff'), force: false },
        ]),
  ];
  const current = choices.find((c) => c.force === (forced ?? null)) ?? choices[0];
  const go = (href: Href) => once(() => router.push(href));
  return (
    <>
      <PaneHead leading={<FlagIcon x={x} now={now} />} title={key} line={spec.about} badge={flagBadge(x, now)} note={{ text: stateOf(x, city), light: isKilled(x) ? 'act' : undefined }} />
      {spec.kind === 'kill' ? (
        <Section>
          <SwitchRow icon="power" label={f('kind.kill')} value={!isKilled(x)} onValueChange={(on) => kill(x, on)} />
        </Section>
      ) : null}
      <Facts>
        <Fact label={t('manage.frame.col.until')} value={expiry(spec, now).text} state={expiry(spec, now).soon ? 'waiting' : 'ok'} origin={expiry(spec, now).soon ? t('manage.thing.flag.soon') : undefined} />
        <Fact label={t('manage.thing.flag.planned')} value={next ? f('plannedValue', { when: formatStamp(next.at), state: shortText(spec, next.rule) }) : t('manage.inbox.none')} state={next ? 'ok' : 'missing'} onPress={() => go(editHref(key, { plan: true }))} />
      </Facts>
      {spec.kind === 'experiment' && x.rule?.state === 'targeted' ? <Result flag={x} now={now} /> : null}
      {/* A kill switch is tested by switching it: forcing it on one device would hide what everyone sees. */}
      {spec.kind === 'kill' ? null : (
        <Section title={f('deviceTitle')} footer={f('deviceBody')}>
          <ChoiceChips single options={choices} value={[current.value]} onChange={([value]) => value !== undefined && value !== current.value && setOverride(key as FlagKey, choices.find((c) => c.value === value)!.force)} />
        </Section>
      )}
      <Changes flag={x} city={city} />
      <Dock main={<Button icon="edit" label={t('manage.thing.flag.change')} onPress={() => go(editHref(key))} />} />
    </>
  );
}

/** What this device is forced to, in words: "immer an", "immer B". */
const forcedText = (v: FlagValue) => (typeof v === 'string' ? f('deviceAlways.variant', { variant: variantName(v) }) : f(v ? 'deviceAlways.on' : 'deviceAlways.off'));

/** A log entry's change in a line, or '' for one with nothing to say. */
function logChange(spec: FlagSpec, entry: FlagRow['log'][number], city: CityName) {
  if (entry.action === 'flag.set') {
    const d = parse<Logged>(entry.detail);
    if (!d) return '';
    return d.before === null && d.after === null ? f('logSame') : diffLine(diffRows(spec, d.before, d.after, city));
  }
  const d = parse<{ at: number; rule?: FlagRule | null }>(entry.detail);
  if (!d) return '';
  return entry.action === 'flag.schedule' ? f('logPlanned', { when: formatStamp(d.at), state: shortText(spec, d.rule) }) : f('logUnplanned', { when: formatStamp(d.at) });
}

/** Its newest changes, each with "Rückgängig": the newest at once, an older one through the review (it undoes what came after too). */
function Changes({ flag, city }: { flag: FlagRow; city: CityName }) {
  const router = useRouter();
  const undo = useMutation(api.flags.undo);
  const act = useRowAction();
  const newest = flag.log.find((l) => l.action === 'flag.set')?.id;
  if (flag.log.length === 0) return null;
  return (
    <Tail>
      <Block title={t('manage.thing.history')}>
        <Section>
          {flag.log.map((l) => {
            const d = l.action === 'flag.set' ? parse<Logged>(l.detail) : null;
            const by = { who: l.by ?? f('someone'), when: formatStamp(l.at) };
            const line = d?.via === 'schedule' ? f('logSchedule', by) : d?.via === 'undo' ? f('logUndo', by) : f('logBy', by);
            const change = (d?.before === null && d.after !== null ? f('logNew', { state: stateText(flag.spec, d.after, city) }) : logChange(flag.spec, l, city)) || l.action;
            return (
              <ListRow
                key={l.id}
                // Who did it: a person, or the clock (a planned flip, and planning one).
                icon={d?.via === 'schedule' || l.action !== 'flag.set' ? 'time' : 'person'}
                title={change}
                subtitle={line}
                // Only the glyph: a labelled button here took half the row and broke the change onto five lines.
                trailing={d ? <IconButton icon="undo" label={`${f('undo')}: ${change}`} onPress={() => (l.id === newest ? void act(() => undo({ logId: l.id as Id<'auditLog'> }), f('undone')) : router.push(editHref(flag.key, { undo: l.id })))} /> : undefined}
              />
            );
          })}
          <ListRow key="all" icon="history" title={f('logAll')} onPress={() => router.push(logHref(flag.key))} />
        </Section>
      </Block>
    </Tail>
  );
}

/** One variant: seen, goals, rate and a bar on one shared scale. Greyed below the minimum sample. */
function Variant({ v, top, win, few }: { v: Results['variants'][number]; top: number; win: boolean; few: boolean }) {
  const brand = useBrand();
  const tone = few ? 'secondaryLabel' : 'label';
  return (
    <View style={{ gap: space.sm, padding: space.md, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: colors.fill }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <ThemedText variant="headline">{variantName(v.variant)}</ThemedText>
        {win ? <Icon name="trophy" size="inline" color={colors.label} /> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        {[
          [v.seen.toLocaleString(i18n.locale), f('seen')],
          [v.goals.toLocaleString(i18n.locale), f('goals')],
          [ratePercent.format(v.rate), f('rate')],
        ].map(([n, label]) => (
          <View key={label} style={{ flex: 1 }}>
            <ThemedText variant="headline" tone={tone} style={{ fontVariant: ['tabular-nums'] }}>
              {n}
            </ThemedText>
            <ThemedText variant="caption" tone="secondaryLabel">
              {label}
            </ThemedText>
          </View>
        ))}
      </View>
      <View style={{ height: space.sm, borderRadius: radius.full, backgroundColor: colors.separator, overflow: 'hidden' }}>
        <View style={{ width: `${top ? (v.rate / top) * 100 : 0}%`, height: '100%', borderRadius: radius.full, backgroundColor: few ? colors.tertiaryLabel : win ? brand.selected : colors.label }} />
      </View>
    </View>
  );
}

/** An experiment's result (FLAGS.md §7): per variant, the verdict in words, then "Gewinner übernehmen" or ending it. */
function Result({ flag, now }: { flag: FlagRow; now: number }) {
  const results = useQuery(api.flags.results, { key: flag.key });
  const setFlag = useSetFlag();
  const spec = flag.spec;
  if (spec.kind !== 'experiment') return null;
  const goals = spec.goals.map((g) => t(`manage.admin.pulse.use.${g}`)).join(', ');
  const since = flag.rule?.state === 'targeted' && flag.updatedAt ? flag.updatedAt : null;
  const body = since ? f('resultBody', { since: formatDate(since), goals }) : f('resultBodyNew', { goals });
  if (!results) return null;
  const v = verdict(spec, results);
  const top = Math.max(...results.variants.map((x) => x.rate), 0);
  const few = v?.kind !== 'done';
  // At this pace: the slowest variant's exposures per day since the test started, until the minimum.
  const days = since ? Math.max(1, (now - since) / DAY) : 0;
  const pace = v?.kind === 'few' && days ? v.seen / days : 0;
  const eta = v?.kind === 'few' && pace > 0 ? now + ((v.min - v.seen) / pace) * DAY : null;
  const winner = v?.kind === 'done' ? v.best.variant : null;
  const expires = spec.expires === 'never' ? '' : formatDate(Date.parse(`${spec.expires}T00:00:00Z`));
  return (
    <Block title={f('result')} hint={body}>
      <View style={{ gap: space.sm }}>
        {results.variants.map((x) => (
          <Variant key={x.variant} v={x} top={top} win={x.variant === winner} few={few} />
        ))}
      </View>
      <View style={{ gap: space.xs, padding: space.md, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: few ? colors.tertiaryLabel : colors.label }}>
        <ThemedText variant="headline">{v?.kind === 'done' ? v.line : f('few')}</ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel">
          {v?.kind === 'done' ? v.body : [v ? f('fewBody', { seen: v.seen, min: v.min }) : '', eta ? f('fewEta', { when: `${formatDate(eta)}` }) : ''].filter(Boolean).join(' ')}
        </ThemedText>
        {winner ? (
          <ThemedText variant="caption" tone="secondaryLabel">
            {f('winnerNote', { variant: variantName(winner), expires })}
          </ThemedText>
        ) : null}
      </View>
      {winner ? (
        // No glyph: the trophy already marks the winning variant above.
        <Button
          variant="tonal"
          label={f('winnerAction', { variant: variantName(winner) })}
          onPress={() => void setFlag(flag.key, { state: 'everyone', value: winner, audience: {}, percent: 100 }, f('winnerDone', { variant: variantName(winner) }), flag.rule)}
        />
      ) : (
        <Button
          variant="plain"
          label={f('endAction')}
          onPress={() => confirm({ title: f('endAsk'), body: f('endBody', { variant: variantName(spec.default) }), action: f('endConfirm'), onConfirm: () => void setFlag(flag.key, null, f('ended'), flag.rule) })}
        />
      )}
    </Block>
  );
}
