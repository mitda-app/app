// /manage/admin/flags: Schalter (docs/tech/FLAGS.md §6–§8). The admin's one list (../list.tsx): a row per flag with its
// state in a sentence; a kill switch carries its native switch. Editing is the route /flag-edit; the row's menu (with
// "Auf diesem Gerät" in it), its history and an experiment's result are short sheets here. Each is its own sheet,
// mounted while it is open and never swapped for another: a native sheet is sized to its content once, so new content in
// an open one left it too tall (empty glass under the rows) or made it jump.
import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import type { FlagKey, FlagRule, FlagSpec, FlagValue } from '@convex/lib/flags';
import { DAY } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ChoiceChips, ListRow, Section, Toggle } from '@/components/form';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Sheet } from '@/components/sheet';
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

import { ListSkeleton } from '../../page';
import { ThumbIcon } from '../thumb';
import { SheetHost, useRowAction } from '../actions';
import { cols, ItemList, type Item } from '../list';
import { AdminScreen, dots, useWide } from '../panes';
import { diffLine, diffRows, expiry, f, isOff, killRule, parse, ratePercent, shortText, stateText, variantName, verdict, type CityName, type FlagRow, type Results } from './model';

type Open = { kind: 'menu' | 'log' | 'result'; key: string } | null;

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

export function AdminFlags() {
  const data = useQuery(api.flags.list, {});
  const options = useQuery(api.flags.audienceOptions, {});
  const forced = useOverrides();
  const [open, setOpen] = useState<Open>(null);
  const now = useNow();
  const wide = useWide();
  const router = useRouter();
  const names = new Map(options?.cities.map((c) => [c.slug, c.name]));
  const city: CityName = (slug) => names.get(slug) ?? slug;

  const setFlag = useSetFlag();
  const once = useOnce();
  // Off hits everyone: our sheet first; back on (the normal case) needs none.
  const toggle = (x: FlagRow, on: boolean) => {
    const set = (value: boolean, done: string) => void setFlag(x.key, killRule(x.spec, value), done, x.rule);
    if (on) return set(true, f('revived', { key: x.key }));
    once(() => confirm({ title: f('killAsk'), body: f('killBody', { key: x.key }), action: f('killAction'), onConfirm: () => set(false, f('killed', { key: x.key })) }));
  };

  // Kill switches first, then by last change (FLAGS.md §6).
  const flags = [...(data?.flags ?? [])].sort((a, b) => Number(b.spec.kind === 'kill') - Number(a.spec.kind === 'kill') || (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  const flag = open && flags.find((x) => x.key === open.key);
  const item = (x: FlagRow): Item => {
    const { spec, rule, key } = x;
    const kill = spec.kind === 'kill';
    const killed = kill && isOff(spec, rule);
    const state = killed && x.updatedAt ? f('state.killOffSince', { when: formatStamp(x.updatedAt), who: x.updatedBy ?? f('someone') }) : stateText(spec, rule, city);
    const exp = expiry(spec, now);
    const next = x.schedules[0];
    const here = forced[key as FlagKey];
    const running = spec.kind === 'experiment' && rule?.state === 'targeted';
    const sheet = (kind: NonNullable<Open>['kind'], icon: 'history' | 'chart' | 'more', label: string) => (
      <IconButton variant="plain" icon={icon} iconSize="body" color={colors.secondaryLabel} label={label} onPress={() => setOpen({ kind, key })} />
    );
    return {
      key,
      lead: (small) => <ThumbIcon icon={KIND_ICON[spec.kind]} light={killed ? 'act' : exp.soon ? 'wait' : undefined} small={small} />,
      title: key,
      line: dots(state, next && f('plannedValue', { when: formatStamp(next.at), state: shortText(spec, next.rule) }), here !== undefined && f('device', { value: forcedText(here) }), !wide && spec.about),
      find: spec.about,
      cells: [spec.about, exp.text, x.updatedAt ? formatDate(x.updatedAt) : f('lastNever')],
      sort: [undefined, undefined, undefined, spec.expires === 'never' ? undefined : spec.expires, x.updatedAt ? -x.updatedAt : undefined],
      badge: killed ? { label: f('Off'), tone: 'alert' } : exp.soon ? { label: t('manage.frame.col.until'), tone: 'wait' } : null,
      tags: [spec.kind, here === undefined ? '' : 'device'],
      group: kill ? f('groupKill') : f('groupRest'),
      trailing: (
        <>
          {kill ? <Toggle label={key} value={!killed} onValueChange={(on) => toggle(x, on)} /> : null}
          {running ? sheet('result', 'chart', `${f('result')}: ${key}`) : x.log.length > 0 ? sheet('log', 'history', `${f('log')}: ${key}`) : null}
          {/* A kill switch has nothing in the menu its editor does not have. */}
          {kill ? null : sheet('menu', 'more', f('moreFor', { key }))}
        </>
      ),
      onPress: () => once(() => router.push(editHref(key))),
    };
  };

  return (
    <AdminScreen title={f('title')} section="flags" broad>
      {!data ? (
        <ListSkeleton rows={4} />
      ) : (
        <ItemList columns={cols(['name', 3], ['state', 4], ['does', 5], ['until', 2], ['changed', 2])} filters={(['kill', 'release', 'experiment', 'device'] as const).map((tag) => ({ tag, label: f(`filter.${tag}`) }))} items={flags.map(item)} />
      )}
      {data?.unknown.length ? (
        <Section title={f('unknown')} footer={f('unknownHint')}>
          {data.unknown.map((key) => (
            <ListRow key={key} leading={<ThumbIcon icon="help" />} title={key} />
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
  // Until it is there, no sheet: one that opens empty and then grows is a jump.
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
