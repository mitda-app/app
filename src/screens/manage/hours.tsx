import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { clock, validHours, type Hours, type Range } from '@convex/lib/hours';
import { Button } from '@/components/button';
import { ChoiceChips, DateTimeField, ListRow, Section, SwitchRow } from '@/components/form';
import { weekday } from '@/components/hours';
import { IconButton } from '@/components/icon-button';
import { Appear, slide } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { colors, space } from '@/constants/theme';
import { t } from '@/i18n';
import { toYmd } from '@/utils/manage-dates';

import {
  copyDay,
  dateLabel,
  datesBetween,
  defaultRanges,
  fromHours,
  groupExceptions,
  MAX_EXCEPTIONS,
  MAX_RANGES,
  missingDays,
  toHours,
  withExceptions,
} from './hours-model';
import { DangerButton, ExpandRow, Submit } from './page';

const DAYS = [0, 1, 2, 3, 4, 5, 6];

// A DateTimeField carries epoch ms: the time of day rides on a fixed winter day (no clock change on it).
const toMs = (min: number) => new Date(2024, 0, 1, 0, min).getTime();
const toMin = (ms: number) => new Date(ms).getHours() * 60 + new Date(ms).getMinutes();

const summary = (ranges: Range[]) => (ranges.length ? ranges.map((r) => `${clock(r.from)}–${clock(r.to)}`).join(', ') : t('hours.closedDay'));

/** A special day being entered: `ranges` [] = closed. */
type Draft = { date?: number; several: boolean; end?: number; ranges: Range[] };

/** The time spans of one day as rows of a `Section`: from, to, a note when it runs past midnight, remove, "another one". */
function spanRows(id: string, ranges: Range[], onChange: (ranges: Range[]) => void) {
  const set = (i: number, patch: Partial<Range>) => onChange(ranges.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const last = ranges[ranges.length - 1];
  return [
    ...ranges.map((r, i) => (
      <View key={`${id}r${i}`}>
        <DateTimeField label={t('hours.from')} mode="time" value={toMs(r.from)} onChange={(ms) => set(i, { from: toMin(ms) })} />
        <DateTimeField label={t('hours.to')} mode="time" value={toMs(r.to)} onChange={(ms) => set(i, { to: toMin(ms) })} />
        {r.to <= r.from ? (
          <Appear style={{ paddingHorizontal: space.lg, paddingBottom: space.md }}>
            <ThemedText variant="caption" tone="secondaryLabel">
              {t(r.to === r.from ? 'hours.allDay' : 'hours.nextDay')}
            </ThemedText>
          </Appear>
        ) : null}
        {ranges.length > 1 ? (
          // The note above comes and goes: the button glides.
          <Animated.View layout={slide}>
            <DangerButton label={t('hours.removeSpan')} onPress={() => onChange(ranges.filter((_, j) => j !== i))} />
          </Animated.View>
        ) : null}
      </View>
    )),
    ranges.length < MAX_RANGES ? (
      // Lunch, then the evening: the next span starts four hours after the last one ended.
      <ListRow key={`${id}a`} title={t('hours.addSpan')} accessory="add" onPress={() => onChange([...ranges, { from: (last.to + 240) % 1440, to: (last.to + 480) % 1440 }])} />
    ) : null,
  ];
}

/**
 * Opening hours in the place form: a row per weekday that opens its controls (open / closed, time pickers, copy to other
 * days), and the special days (dated exceptions) as their own group. A weekday nobody answered says so.
 * `value` is what `manage.updatePlace` takes: undefined while untouched (imported hours keep their OpenStreetMap
 * credit), null when nothing at all is answered (= unknown). `bad`: don't send (a special day is still being entered).
 */
export function useHours(initial: Hours | null) {
  const [today] = useState(() => toYmd(Date.now()));
  const [form, setForm] = useState(() => fromHours(initial, today));
  const [start] = useState(() => JSON.stringify(form));
  const [open, setOpen] = useState<number>(); // the weekday whose controls show
  const [draft, setDraft] = useState<Draft>();

  const hours = toHours(form);
  const missing = missingDays(form.week);
  const setDay = (d: number, ranges: Range[]) => setForm({ ...form, week: form.week.map((old, i) => (i === d ? ranges : old)) });
  const copy = (d: number, only: 'all' | 'missing') => setForm({ ...form, week: copyDay(form.week, d, only) });
  const patch = (next: Partial<Draft>) => setDraft((old) => old && { ...old, ...next });

  const first = draft?.date === undefined ? undefined : toYmd(draft.date);
  const last = !draft?.several ? first : draft.end === undefined ? undefined : toYmd(draft.end);
  const dates = first && last ? datesBetween(first, last) : [];
  const problem =
    !first || !last
      ? undefined
      : last < first
        ? t('hours.endBeforeStart')
        : first < today
          ? t('hours.past')
          : withExceptions(form.exceptions, dates, []).length > MAX_EXCEPTIONS
            ? t('hours.tooMany')
            : undefined;

  return {
    bad: draft?.date !== undefined || (hours !== null && !validHours(hours)),
    value: JSON.stringify(form) === start ? undefined : hours,
    section: (
      <>
        <Section
          title={t('hours.title')}
          footer={[missing.length > 0 && t('hours.missing', { count: missing.length, days: missing.map((d) => weekday(d)).join(', ') }), t('hours.live')].filter(Boolean).join(' ')}>
          {DAYS.flatMap((d) => {
            const ranges = form.week[d];
            const row = (
              <ExpandRow
                key={d}
                title={weekday(d, 'long')}
                subtitle={ranges ? summary(ranges) : undefined}
                badge={ranges ? undefined : { label: t('hours.missingBadge'), tone: 'default' }}
                open={open === d}
                onToggle={() => setOpen(open === d ? undefined : d)}
              />
            );
            if (open !== d) return [row];
            const others = missing.filter((m) => m !== d);
            return [
              row,
              <ChoiceChips
                key={`${d}c`}
                single
                options={[
                  { value: 'open', label: t('hours.openDay') },
                  { value: 'closed', label: t('hours.closedDay') },
                ]}
                value={ranges ? [ranges.length ? 'open' : 'closed'] : []}
                onChange={([next]) => setDay(d, next === 'closed' ? [] : ranges?.length ? ranges : defaultRanges(form.week, d))}
              />,
              ...(ranges?.length ? spanRows(String(d), ranges, (next) => setDay(d, next)) : []),
              ranges ? <ListRow key={`${d}all`} title={t('hours.copyAll')} accessory="copy" onPress={() => copy(d, 'all')} /> : null,
              // Only when it is not the same thing as "all other days".
              ranges && others.length > 0 && others.length < 6 ? <ListRow key={`${d}miss`} title={t('hours.copyMissing')} accessory="copy" onPress={() => copy(d, 'missing')} /> : null,
            ];
          })}
        </Section>
        <Section title={t('hours.special')} footer={t('hours.specialHint')}>
          {groupExceptions(form.exceptions).map((g) => {
            const label = dateLabel(g.from, g.to);
            return (
              <ListRow
                key={g.from}
                title={label}
                subtitle={summary(g.ranges)}
                trailing={
                  <IconButton
                    variant="plain"
                    icon="trash"
                    color={colors.destructive}
                    label={t('hours.removeSpecial', { date: label })}
                    // Not asked about: nothing is saved until the form is.
                    onPress={() => setForm({ ...form, exceptions: form.exceptions.filter((e) => e.date < g.from || e.date > g.to) })}
                  />
                }
              />
            );
          })}
          {draft
            ? [
                <DateTimeField key="xd" label={t(draft.several ? 'hours.firstDay' : 'hours.date')} mode="date" value={draft.date} onChange={(date) => patch({ date })} />,
                <SwitchRow key="xs" label={t('hours.several')} hint={t('hours.severalHint')} value={draft.several} onValueChange={(several) => patch({ several })} />,
                draft.several ? <DateTimeField key="xe" label={t('hours.lastDay')} mode="date" value={draft.end} onChange={(end) => patch({ end })} /> : null,
                <ChoiceChips
                  key="xc"
                  single
                  options={[
                    { value: 'closed', label: t('hours.closedDay') },
                    { value: 'open', label: t('hours.otherTimes') },
                  ]}
                  value={[draft.ranges.length ? 'open' : 'closed']}
                  onChange={([next]) => patch({ ranges: next === 'closed' ? [] : draft.ranges.length ? draft.ranges : defaultRanges(form.week, 0) })}
                />,
                ...(draft.ranges.length ? spanRows('x', draft.ranges, (ranges) => patch({ ranges })) : []),
                <View key="xb" style={{ padding: space.lg }}>
                  <Submit
                    variant="tonal"
                    label={t('hours.add')}
                    error={problem}
                    disabled={dates.length === 0 || !!problem}
                    onPress={() => {
                      setForm({ ...form, exceptions: withExceptions(form.exceptions, dates, draft.ranges) });
                      setDraft(undefined);
                    }}>
                    <Button variant="plain" tone="secondaryLabel" label={t('common.discard')} onPress={() => setDraft(undefined)} />
                  </Submit>
                </View>,
              ]
            : [<ListRow key="add" title={t('hours.addSpecial')} accessory="add" onPress={() => setDraft({ several: false, ranges: [] })} />]}
        </Section>
      </>
    ),
  };
}
