// "KI" (docs/tech/AI.md "The page", mock-up docs/design/mockups/ai-admin.html §1): what the model costs, how good it is,
// what it learned. The list has a row per task with its last ten decisions; a task's pane has its switch, its rules,
// the last corrections and 30 days.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { CITY_TZ, HOUR, localDate } from '@convex/lib/time';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Field, ListRow, Section, SwitchRow } from '@/components/form';
import { RollingNumber } from '@/components/rolling-number';
import { RouteSheet } from '@/components/route-sheet';
import { Message } from '@/components/screen-state';
import { Sheet } from '@/components/sheet';
import { StatTile, StatTiles } from '@/components/stat-tile';
import { ThemedText } from '@/components/themed-text';
import { colors, manageLayout, radius, space, type } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { useRun } from '@/hooks/use-run';
import { i18n, t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatDayMonth } from '@/utils/format';
import { formatEuro, parseEuro } from '@/utils/money';

import { AddRow, Block, NotFound } from '../../page';
import { useRowAction } from '../actions';
import { Meter } from '../outreach-kit';
import { AdminScreen, ListOrDetail, ListSkeleton, MoreRow, PaneHead, StaggerRow, ThumbIcon, useSelection, useShown, type Line, type PaneProps } from '../panes';
import { a, CorrectionRow, dollars, Dots, RuleRow, RuleSheet, taskName, useAnswerColors, type Rule, type Scope } from './kit';
import { GROUP_COLOR, groupOf, GROUPS, isKnown, quoted, TASK_ICON, weakest, type Group, type Known } from './model';

type Overview = FunctionReturnType<typeof api.ai.overview>;
type TaskRow = Overview['tasks'][number];
type Task = FunctionReturnType<typeof api.ai.task>;

const path = (id: string) => `/manage/admin/ai/${id}`;
const tabular = { fontVariant: ['tabular-nums'] } as const;
const month = new Intl.DateTimeFormat(i18n.locale, { month: 'long', timeZone: CITY_TZ });
const commas = (...parts: Line[]) => parts.filter(Boolean).join(', ');
const CENT = 10_000; // micro-dollars

/** The clock for the queries: only its day counts, so it moves by the hour. */
const useHour = () => queryClock(useNow(), HOUR);

/** What today and the month cost against the cap, the main switch, and the cap itself. */
function Bill({ data, now }: { data: Overview; now: number }) {
  const setOn = useMutation(api.ai.setOn);
  const act = useRowAction();
  const { kept } = useAnswerColors();
  const [cap, setCap] = useState(false);
  const left = Math.max(0, data.cap - data.today);
  return (
    <>
      <Section>
        <View style={{ padding: space.lg, gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md }}>
            <View>
              <RollingNumber value={data.today} variant="displayMedium">
                {dollars(data.today)}
              </RollingNumber>
              <ThemedText variant="subhead" tone="secondaryLabel">
                {a('today')}
              </ThemedText>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <RollingNumber value={data.month} variant="displayStub">
                {dollars(data.month)}
              </RollingNumber>
              <ThemedText variant="subhead" tone="secondaryLabel">
                {a('inMonth', { month: month.format(now) })}
              </ThemedText>
            </View>
          </View>
          <Meter value={data.cap ? data.today / data.cap : 1} color={kept} thick />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
            <ThemedText variant="caption" tone="secondaryLabel" style={tabular}>
              {a('left', { cost: dollars(left) })}
            </ThemedText>
            <ThemedText variant="caption" tone="secondaryLabel" style={tabular}>
              {a('cap', { cost: dollars(data.cap, true) })}
            </ThemedText>
          </View>
        </View>
        <SwitchRow leading={<ThumbIcon icon="power" family="violet" />} label={a('main')} hint={a('mainHint')} value={data.on} onValueChange={(on) => void act(() => setOn({ on }))} />
        <ListRow
          leading={<ThumbIcon icon="costs" />}
          title={a('capRow')}
          subtitle={a('capHint')}
          trailing={
            <ThemedText variant="label" style={tabular}>
              {dollars(data.cap, true)}
            </ThemedText>
          }
          onPress={() => setCap(true)}
        />
      </Section>
      {cap ? <CapSheet cap={data.cap} onClose={() => setCap(false)} /> : null}
    </>
  );
}

function CapSheet({ cap, onClose }: { cap: number; onClose: () => void }) {
  const save = useMutation(api.ai.setCap);
  const { busy, error, run } = useRun();
  const [text, setText] = useState(formatEuro(cap / CENT));
  const cents = parseEuro(text); // "5" or "5,50": the same typing as a price, whatever the currency
  const submit = async () => {
    if (cents !== undefined && (await run(() => save({ cap: cents * CENT }), t('manage.admin.saved')))) onClose();
  };
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={a('capRow')}
        body={a('capNote')}
        status={{ text: error, error: true }}
        actions={<Button label={busy ? t('manage.shell.saving') : t('common.save')} busy={busy} disabled={cents === undefined || cents * CENT === cap} onPress={submit} />}>
        <Section>
          <Field label={a('capField')} value={text} onChangeText={setText} keyboardType="decimal-pad" maxLength={7} error={text.trim() && cents === undefined ? t('manage.shell.badMoney') : undefined} />
        </Section>
      </Sheet>
    </RouteSheet>
  );
}

/** A task: its last ten decisions as dots, then what it did today. One nobody has judged yet says why it is quiet. */
function TaskLine({ row, group, selected, onPress }: { row: TaskRow; group: Group; selected?: boolean; onPress: () => void }) {
  const task = row.task as Known;
  const line = commas(
    row.on === false && a('switchedOff'),
    row.calls > 0 && a('calls', { count: row.calls }),
    row.up > 0 && a('up', { count: row.up }),
    row.last.length === 0 && row.calls === 0 && row.on !== false && a(`tasks.${task}.quiet`),
  );
  return (
    <ListRow
      leading={<ThumbIcon icon={TASK_ICON[task]} family={GROUP_COLOR[group]} />}
      // The day's cost ends the title's line, where a list has its amounts: the dots keep the row's whole width.
      above={
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <ThemedText variant="headline" style={{ flex: 1 }}>
            {taskName(task)}
          </ThemedText>
          {row.cost > 0 ? (
            <ThemedText variant="label" style={tabular}>
              {dollars(row.cost)}
            </ThemedText>
          ) : null}
        </View>
      }
      below={
        <View style={{ flex: 1, gap: space.xxs }}>
          {row.last.length > 0 ? <Dots last={row.last} /> : null}
          {line ? (
            <ThemedText variant="subhead" tone="secondaryLabel" style={tabular}>
              {line}
            </ThemedText>
          ) : null}
        </View>
      }
      accessory={null}
      selected={selected}
      onPress={onPress}
    />
  );
}

function List({ initial }: { initial?: string }) {
  const { wide, selected, open, swap, done } = useSelection(initial, path);
  const now = useHour();
  const data = useKept(useQuery(api.ai.overview, { now }));
  const known = data?.tasks.filter((x) => isKnown(x.task)) ?? [];
  const weak = weakest(known);
  const line = !data ? undefined : !data.on ? a('off') : data.today >= data.cap ? a('capped') : weak && a('most', { name: taskName(weak.task) });
  return (
    <AdminScreen title={a('title')} section="ai" line={line} detail={selected ? <TaskPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!data ? (
        <ListSkeleton />
      ) : (
        <>
          <Bill data={data} now={now} />
          {(Object.keys(GROUPS) as Group[]).map((g, i) => (
            <Block key={g} title={a(`group.${g}`)}>
              <StaggerRow index={i}>
                <Section>
                  {GROUPS[g].flatMap((task) => {
                    const row = known.find((x) => x.task === task);
                    return row ? [<TaskLine key={task} row={row} group={g} selected={wide ? selected === task : undefined} onPress={() => open(task)} />] : [];
                  })}
                </Section>
              </StaggerRow>
            </Block>
          ))}
        </>
      )}
    </AdminScreen>
  );
}

/** 30 days of decisions: what stayed under what we changed, and the day the newest rule was learned, so "it gets better" can be checked. */
function Days({ days, rules }: { days: Task['days']; rules: Rule[] }) {
  const c = useAnswerColors();
  const max = Math.max(1, ...days.map((d) => d.kept + d.changed));
  const learned = rules.filter((r) => r.learnedFrom > 0 && !r.by).sort((x, y) => y.at - x.at)[0];
  const at = learned ? days.findIndex((d) => d.day === localDate(learned.at, CITY_TZ)) : -1;
  const word = learned && quoted(learned.text);
  const right = at > days.length / 2; // its words run back into the chart
  const bar = manageLayout.bar.height;
  const date = (day: string) => formatDayMonth(Date.parse(`${day}T12:00:00Z`));
  const key = (color: string, label: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
      <View style={{ width: space.sm, height: space.sm, borderRadius: radius.xs, backgroundColor: color }} />
      <ThemedText variant="caption">{label}</ThemedText>
    </View>
  );
  return (
    <Card>
      <View>
        {at >= 0 ? (
          <View
            pointerEvents="none"
            style={{ position: 'absolute', top: 0, bottom: 0, ...(right ? { right: `${100 - (at / days.length) * 100}%`, borderRightWidth: 1, paddingRight: space.xs } : { left: `${(at / days.length) * 100}%`, borderLeftWidth: 1, paddingLeft: space.xs }), borderColor: colors.label }}>
            <ThemedText variant="caption" numberOfLines={1}>
              {word ? a('learnedMark', { word }) : a('learnedMarkPlain')}
            </ThemedText>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.xxs, height: bar + type.caption.lineHeight + space.sm }}>
          {days.map((d) => (
            <View key={d.day} accessible role="img" accessibilityLabel={a('day', { day: date(d.day), kept: d.kept, changed: d.changed })} style={{ flex: 1, gap: StyleSheet.hairlineWidth }}>
              {d.changed ? <View style={{ height: Math.max(space.xxs, (d.changed / max) * bar), borderRadius: radius.xs / 2, backgroundColor: c.changed }} /> : null}
              {d.kept || !d.changed ? <View style={{ height: d.kept ? Math.max(space.xxs, (d.kept / max) * bar) : space.xxs, borderRadius: radius.xs / 2, backgroundColor: d.kept ? c.kept : colors.fill }} /> : null}
            </View>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <ThemedText variant="caption" tone="secondaryLabel" style={tabular}>
          {date(days[0].day)}
        </ThemedText>
        <ThemedText variant="caption" tone="secondaryLabel">
          {a('today')}
        </ThemedText>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        {key(c.kept, a('staysSo'))}
        {key(c.changed, a('weChanged'))}
      </View>
    </Card>
  );
}

const CORRECTIONS = 5;

function TaskPane({ id, done }: PaneProps) {
  const now = useHour();
  const data = useKept(useQuery(api.ai.task, isKnown(id) ? { task: id, now } : 'skip'), id);
  const setOn = useMutation(api.ai.setOn);
  const act = useRowAction();
  const [sheet, setSheet] = useState<{ rule?: Rule } | null>(null);
  const { shown, rest, more } = useShown(data?.corrections ?? [], CORRECTIONS);
  if (!isKnown(id)) return <NotFound back={a('title')} onBack={() => done(true)} />;
  if (!data) return <ListSkeleton rows={4} />;
  const sum = (key: 'kept' | 'changed' | 'calls' | 'up' | 'cost') => data.days.reduce((n, d) => n + d[key], 0);
  const [calls, kept, changed] = [sum('calls'), sum('kept'), sum('changed')];
  // Where a new rule may hold: the sources and Places it was corrected at lately.
  const offer: Scope[] = data.corrections.flatMap(({ source, place }): Scope[] =>
    source ? [{ sourceId: source._id, name: source.name }] : place ? [{ placeId: place._id, name: place.name }] : [],
  );
  const near = [...new Map(offer.map((s) => [s.sourceId ?? s.placeId, s])).values()].slice(0, 4);
  return (
    <>
      <PaneHead leading={<ThumbIcon icon={TASK_ICON[id]} family={GROUP_COLOR[groupOf(id)!]} />} title={taskName(id)} line={a(`tasks.${id}.about`)} />
      {data.on === null ? null : (
        <Section>
          <SwitchRow leading={<ThumbIcon icon="power" family="violet" />} label={a(`tasks.${id}.on`)} hint={a(`tasks.${id}.off`)} value={data.on} onValueChange={(on) => void act(() => setOn({ task: id, on }))} />
        </Section>
      )}
      {data.learns || data.rules.length > 0 ? (
        <Block title={a('rules')}>
          <Section>
            {data.rules.map((r) => (
              <RuleRow key={r._id} rule={r} onOpen={() => setSheet({ rule: r })} />
            ))}
            {data.learns ? <AddRow key="add" label={a('addRule')} onPress={() => setSheet({})} /> : null}
          </Section>
        </Block>
      ) : null}
      {shown.length > 0 ? (
        <Block
          title={a('corrections')}
          accessory={
            <ThemedText variant="subhead" tone="secondaryLabel">
              {a('sides')}
            </ThemedText>
          }>
          <Section>
            {shown.map((c) => (
              <CorrectionRow key={c._id} c={c} now={now} />
            ))}
            {rest > 0 ? <MoreRow key="more" rest={rest} onPress={more} /> : null}
          </Section>
        </Block>
      ) : null}
      {calls + kept + changed > 0 ? (
        <Block
          title={a('days')}
          accessory={
            calls > 0 ? (
              <ThemedText variant="subhead" tone="secondaryLabel" style={tabular}>
                {a('daysCalls', { count: calls })}
              </ThemedText>
            ) : null
          }>
          {kept + changed > 0 ? <Days days={data.days} rules={data.rules} /> : null}
          <StatTiles>
            <StatTile third value={kept} label={a('total.kept')} />
            <StatTile third value={sum('up')} label={a('total.up')} />
            <StatTile third value={sum('cost')} text={dollars(sum('cost'))} label={a('total.cost')} />
          </StatTiles>
        </Block>
      ) : shown.length === 0 && data.rules.length === 0 ? (
        <Message icon="calm-blob" title={a('emptyTitle')} body={a('empty')} />
      ) : null}
      {sheet ? <RuleSheet ruleId={sheet.rule?._id} task={id} offer={sheet.rule ? undefined : near} onClose={() => setSheet(null)} /> : null}
    </>
  );
}

/** /manage/admin/ai (+ /manage/admin/ai/<task>) */
export function AdminAi({ selected }: { selected?: string }) {
  return <ListOrDetail selected={selected} path={path} section="ai" title={a('task')} pane={TaskPane} list={<List initial={selected} />} />;
}
