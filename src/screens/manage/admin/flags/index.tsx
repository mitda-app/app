// /manage/admin/flags: Schalter (docs/tech/FLAGS.md §6–§8, mock-up docs/design/mockups/flags.html). One tile per flag
// that says its state in a sentence; a kill switch carries its native switch. Editing is the route /flag-edit; the
// tile's menu (with "Auf diesem Gerät" in it), its history and an experiment's result are short sheets here. Each is
// its own sheet, mounted while it is open and never swapped for another: a native sheet is sized to its content once,
// so new content in an open one left it too tall (empty glass under the rows) or made it jump.
import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import type { FlagKey, FlagRule, FlagSpec, FlagValue } from '@convex/lib/flags';
import { DAY } from '@convex/lib/time';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { Chip } from '@/components/chip';
import { ChoiceChips, ListRow, Section, SwitchRow } from '@/components/form';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Appear, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Touchable } from '@/components/touchable';
import { colors, radius, space, useBrand } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { setOverride, useOverrides } from '@/utils/flags';
import { countText, formatDate, formatStamp } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { ListSkeleton } from '../../page';
import { ThumbIcon } from '../thumb';
import { Fact, Facts, Tile } from '../../tile';
import { SheetHost, useRowAction } from '../actions';
import { AdminScreen } from '../panes';
import { diffLine, diffRows, expiry, f, isOff, killRule, ratePercent, shortText, stateText, variantName, verdict, type CityName, type FlagRow, type Results } from './model';

type Filter = 'all' | 'kill' | 'release' | 'experiment' | 'device';
type Open = { kind: 'menu' | 'log' | 'result'; key: string } | null;

// One glyph per kind, and one per cell: no glyph shows twice in a tile.
const KIND_ICON = { kill: 'power', release: 'flag', experiment: 'flask' } as const;
/** The editor (src/app/flag-edit.tsx). `plan`: straight on to "Später umschalten"; `undo`: the review of setting a logged "before" again. */
export const editHref = (key: string, extra?: { plan?: boolean; undo?: string }) =>
  `/flag-edit?key=${encodeURIComponent(key)}${extra?.plan ? '&plan=1' : ''}${extra?.undo ? `&undo=${extra.undo}` : ''}` as Href;

/** The admin log, only this flag's entries. */
const logHref = (key: string) => `/manage/admin/log?target=${encodeURIComponent(`flag:${key}`)}` as Href;

/** A logged change, read back. Anything unreadable is left out of the history. */
type Logged = { before: FlagRule | null; after: FlagRule | null; via?: 'undo' | 'schedule' };
const parse = <T,>(detail: string | null): T | null => {
  try {
    return detail ? (JSON.parse(detail) as T) : null;
  } catch {
    return null;
  }
};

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

export function AdminFlags() {
  const data = useQuery(api.flags.list, {});
  const options = useQuery(api.flags.audienceOptions, {});
  const forced = useOverrides();
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<Open>(null);
  const [now] = useState(() => Date.now());
  const names = new Map(options?.cities.map((c) => [c.slug, c.name]));
  const city: CityName = (slug) => names.get(slug) ?? slug;

  if (data === undefined) {
    return (
      <AdminScreen title={f('title')} section="flags">
        <ListSkeleton rows={4} thumb />
      </AdminScreen>
    );
  }
  // Kill switches first, then by last change (FLAGS.md §6).
  const flags = [...data.flags].sort((a, b) => Number(b.spec.kind === 'kill') - Number(a.spec.kind === 'kill') || (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  const count = (k: Filter) => (k === 'all' ? flags.length : k === 'device' ? flags.filter((x) => x.key in forced).length : flags.filter((x) => x.spec.kind === k).length);
  const shown = flags.filter((x) => filter === 'all' || (filter === 'device' ? x.key in forced : x.spec.kind === filter));
  const kills = shown.filter((x) => x.spec.kind === 'kill');
  const rest = shown.filter((x) => x.spec.kind !== 'kill');
  const chips = (['all', 'kill', 'release', 'experiment', 'device'] as const).filter((k) => k === 'all' || count(k) > 0 || k === filter);
  const flag = open && flags.find((x) => x.key === open.key);
  const tile = (x: FlagRow) => (
    <Appear key={x.key}>
      <FlagTile flag={x} city={city} forced={forced[x.key as FlagKey]} now={now} onOpen={(kind) => setOpen({ kind, key: x.key })} />
    </Appear>
  );

  return (
    <AdminScreen title={f('title')} section="flags">
      {chips.length > 2 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, alignItems: 'center' }}>
          {chips.map((k) => (
            <Chip key={k} label={f('filterCount', { label: f(`filter.${k}`), count: countText(count(k)) })} selected={filter === k} onPress={() => setFilter(k)} />
          ))}
        </ScrollView>
      ) : null}
      {kills.length ? (
        <Appear style={{ gap: space.md }}>
          <SectionHeader title={f('groupKill')} />
          {kills.map(tile)}
        </Appear>
      ) : null}
      {rest.length ? (
        <Appear style={{ gap: space.md }}>
          <SectionHeader
            title={f('groupRest')}
            accessory={
              <ThemedText variant="subhead" tone="secondaryLabel">
                {f('groupRestHint')}
              </ThemedText>
            }
          />
          {rest.map(tile)}
        </Appear>
      ) : null}
      {shown.length === 0 ? (
        <Appear>
          <Message icon="calm-blob" title={f('none')} />
        </Appear>
      ) : null}
      {data.unknown.length ? (
        <Section title={f('unknown')} footer={f('unknownHint')}>
          {data.unknown.map((key) => (
            <ListRow key={key} icon="help" title={key} />
          ))}
        </Section>
      ) : null}
      {flag && open?.kind === 'menu' ? <MenuSheet flag={flag} forced={forced[flag.key as FlagKey]} onClose={() => setOpen(null)} /> : null}
      {flag && open?.kind === 'log' ? <LogSheet flag={flag} city={city} onClose={() => setOpen(null)} /> : null}
      {flag && open?.kind === 'result' ? <ResultSheet flag={flag} now={now} onClose={() => setOpen(null)} /> : null}
    </AdminScreen>
  );
}

/** What this device is forced to, in words: "immer an", "immer B". */
const forcedText = (v: FlagValue) => (typeof v === 'string' ? f('deviceAlways.variant', { variant: variantName(v) }) : f(v ? 'deviceAlways.on' : 'deviceAlways.off'));

function FlagTile({ flag, city, forced, now, onOpen }: { flag: FlagRow; city: CityName; forced: FlagValue | undefined; now: number; onOpen: (kind: NonNullable<Open>['kind']) => void }) {
  const router = useRouter();
  const setFlag = useSetFlag();
  const toast = useToast();
  const once = useOnce();
  const { spec, rule, key } = flag;
  const killed = spec.kind === 'kill' && isOff(spec, rule);
  const who = flag.updatedBy ?? f('someone');
  const state = killed && flag.updatedAt ? f('state.killOffSince', { when: formatStamp(flag.updatedAt), who }) : stateText(spec, rule, city);
  const exp = expiry(spec, now);
  const next = flag.schedules[0];
  const planned = next ? f('plannedValue', { when: formatStamp(next.at), state: shortText(spec, next.rule) }) : '';
  const last = flag.log[0];
  const change = last ? logChange(spec, last, city) : '';
  const running = spec.kind === 'experiment' && rule?.state === 'targeted';
  const toggle = (on: boolean) => {
    if (on) return void setFlag(key, killRule(spec, true), f('revived', { key }), rule);
    // Off hits everyone: our sheet first; back on (the normal case) needs none.
    once(() => confirm({ title: f('killAsk'), body: f('killBody', { key }), action: f('killAction'), onConfirm: () => void setFlag(key, killRule(spec, false), f('killed', { key }), rule) }));
  };
  return (
    // The whole tile opens the editor; its switch, cells and menu are their own controls.
    <Touchable accessible={false} onPress={() => once(() => router.push(editHref(key)))}>
      <Tile
        leading={<ThumbIcon icon={KIND_ICON[spec.kind]} />}
        title={key}
        subtitle={spec.about}
        kind={f(`kind.${spec.kind}`)}
        menu={<IconButton variant="plain" icon="more" iconSize="body" color={colors.secondaryLabel} label={f('moreFor', { key })} onPress={() => onOpen('menu')} />}>
        {spec.kind === 'kill' ? (
          // A cell like the facts below it (same inset, same corner), outlined in red while the switch is off. No glyph:
          // the tile's own says what it is.
          <View style={{ paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.md, borderCurve: 'continuous', borderWidth: 1, borderColor: killed ? colors.destructive : 'transparent', backgroundColor: colors.fill }}>
            <SwitchRow flush label={state} value={!killed} onValueChange={toggle} accessibilityLabel={key} />
          </View>
        ) : (
          // The same type as the kill switch's sentence, so every tile says its state in one voice.
          <Swap id={state}>
            <ThemedText variant="headline">{state}</ThemedText>
          </Swap>
        )}
        {forced !== undefined ? (
          <Appear style={{ alignSelf: 'flex-start' }}>
            <Button
              variant="tonal"
              icon="close"
              label={f('device', { value: forcedText(forced) })}
              onPress={() => {
                setOverride(key as FlagKey, null);
                haptic.select();
                toast.show(f('deviceCleared'));
              }}
            />
          </Appear>
        ) : null}
        <Facts>
          {running ? <ResultCell flag={flag} onPress={() => onOpen('result')} /> : null}
          {next ? (
            <Fact
              icon="time"
              label={f('planned')}
              state="waiting"
              value={flag.schedules.length > 1 ? f('plannedMore', { first: planned, count: flag.schedules.length - 1 }) : planned}
              onPress={() => once(() => router.push(editHref(key, { plan: true })))}
            />
          ) : null}
          {running && flag.updatedAt ? <Fact icon="live" label={f('runningSince')} value={formatDate(flag.updatedAt)} /> : null}
          <Fact icon={exp.soon ? 'warning' : 'calendar'} label={f('expires')} value={exp.text} state={exp.soon ? 'waiting' : 'ok'} />
          <Fact
            icon="history"
            wide={!!last}
            label={f('last')}
            value={last ? `${f('lastValue', { who: last.by ?? f('someone'), when: formatStamp(last.at) })}${change ? ` · ${change}` : ''}` : f('lastNever')}
            onPress={last ? () => onOpen('log') : undefined}
          />
        </Facts>
      </Tile>
    </Touchable>
  );
}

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

/** An experiment's result in a cell: the verdict, or how far the sample is. Its own query: only experiments ask. */
function ResultCell({ flag, onPress }: { flag: FlagRow; onPress: () => void }) {
  const results = useQuery(api.flags.results, { key: flag.key });
  const v = results && verdict(flag.spec, results);
  const value = !v ? '…' : v.kind === 'few' ? f('fewCell', { seen: v.seen, min: v.min }) : v.line;
  return <Fact icon="chart" wide label={f('result')} value={value} state={v?.kind === 'done' ? 'ok' : 'waiting'} onPress={onPress} />;
}

/**
 * The rare things behind ···: the editor, planning, the full history, and "Auf diesem Gerät" (FLAGS.md §6) as one choice
 * right here: a tap applies it and closes. In the menu and not in a sheet of its own, so no sheet opens out of another.
 */
function MenuSheet({ flag, forced, onClose }: { flag: FlagRow; forced: FlagValue | undefined; onClose: () => void }) {
  const router = useRouter();
  const { spec, key } = flag;
  const go = (href: Href) => () => {
    onClose();
    router.push(href);
  };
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
  // A kill switch is tested by switching it: forcing it on one device would hide what everyone sees.
  const device = spec.kind !== 'kill';
  return (
    <SheetHost onClose={onClose}>
      {/* The title is a word, never the key: a key is one long camelCase word, which the display font can only break mid-word. */}
      <Sheet title={f(`kind.${spec.kind}`)} body={`${key} · ${spec.about}`} footnote={device ? f('deviceServer') : undefined} onClose={onClose}>
        <Section>
          <ListRow icon="edit" title={f('menu.edit')} onPress={go(editHref(key))} />
          <ListRow icon="time" title={f('menu.plan')} onPress={go(editHref(key, { plan: true }))} />
          <ListRow icon="history" title={f('logAll')} onPress={go(logHref(key))} />
        </Section>
        {device ? (
          <Section title={f('deviceTitle')} footer={f('deviceBody')}>
            <ChoiceChips
              single
              options={choices}
              value={[current.value]}
              onChange={([next]) => {
                onClose();
                if (next !== current.value) setOverride(key as FlagKey, choices.find((c) => c.value === next)!.force);
              }}
            />
          </Section>
        ) : null}
      </Sheet>
    </SheetHost>
  );
}

/**
 * The newest changes, each with "Rückgängig": the newest at once, an older one through the review (it undoes what came
 * after too). Three of the five the query sends: a sheet does not scroll on iOS, and five rows of two or three lines
 * are taller than a small phone. The rest is one row away, in the admin log.
 */
const LOG_ROWS = 3;
function LogSheet({ flag, city, onClose }: { flag: FlagRow; city: CityName; onClose: () => void }) {
  const router = useRouter();
  const undo = useMutation(api.flags.undo);
  const act = useRowAction();
  const newest = flag.log.find((l) => l.action === 'flag.set')?.id;
  return (
    <SheetHost onClose={onClose}>
      <Sheet title={f('log')} body={flag.key} onClose={onClose}>
        <Section>
          {flag.log.slice(0, LOG_ROWS).map((l) => {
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
                trailing={
                  d ? (
                    <IconButton
                      icon="undo"
                      label={`${f('undo')}: ${change}`}
                      onPress={() => {
                        onClose();
                        if (l.id === newest) void act(() => undo({ logId: l.id as Id<'auditLog'> }), f('undone'));
                        else router.push(editHref(flag.key, { undo: l.id }));
                      }}
                    />
                  ) : undefined
                }
              />
            );
          })}
        </Section>
        <Section>
          <ListRow
            icon="history"
            title={f('logAll')}
            onPress={() => {
              onClose();
              router.push(logHref(flag.key));
            }}
          />
        </Section>
      </Sheet>
    </SheetHost>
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
function ResultSheet({ flag, now, onClose }: { flag: FlagRow; now: number; onClose: () => void }) {
  const results = useQuery(api.flags.results, { key: flag.key });
  const setFlag = useSetFlag();
  const spec = flag.spec;
  if (spec.kind !== 'experiment') return null;
  const goals = spec.goals.map((g) => t(`manage.admin.pulse.use.${g}`)).join(', ');
  const since = flag.rule?.state === 'targeted' && flag.updatedAt ? flag.updatedAt : null;
  const body = since ? f('resultBody', { since: formatDate(since), goals }) : f('resultBodyNew', { goals });
  // The tile's cell already holds this query, so it is here at once. Until it is, no sheet: one that opens empty and
  // then grows is a jump.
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
    <SheetHost onClose={onClose}>
      <Sheet
        title={f('result')}
        body={`${flag.key} · ${body}`}
        onClose={onClose}
        actions={
          winner ? (
            // No glyph: the trophy already marks the winning variant above.
            <Button
              label={f('winnerAction', { variant: variantName(winner) })}
              onPress={() => {
                onClose();
                void setFlag(flag.key, { state: 'everyone', value: winner, audience: {}, percent: 100 }, f('winnerDone', { variant: variantName(winner) }), flag.rule);
              }}
            />
          ) : (
            <Button
              variant="plain"
              label={f('endAction')}
              onPress={() => {
                onClose();
                confirm({ title: f('endAsk'), body: f('endBody', { variant: variantName(spec.default) }), action: f('endConfirm'), onConfirm: () => void setFlag(flag.key, null, f('ended'), flag.rule) });
              }}
            />
          )
        }
        footnote={winner ? f('winnerNote', { variant: variantName(winner), expires }) : undefined}>
        <View style={{ gap: space.sm }}>
          {results.variants.map((x) => (
            <Variant key={x.variant} v={x} top={top} win={x.variant === winner} few={few} />
          ))}
        </View>
        <View style={{ gap: space.xs, padding: space.md, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: few ? colors.tertiaryLabel : colors.label }}>
          <ThemedText variant="headline">{v?.kind === 'done' ? v.line : f('few')}</ThemedText>
          <ThemedText variant="subhead" tone="secondaryLabel">
            {v?.kind === 'done'
              ? v.body
              : [v ? f('fewBody', { seen: v.seen, min: v.min }) : '', eta ? f('fewEta', { when: `${formatDate(eta)}` }) : ''].filter(Boolean).join(' ')}
          </ThemedText>
        </View>
      </Sheet>
    </SheetHost>
  );
}
