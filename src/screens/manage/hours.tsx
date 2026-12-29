import { useAction } from 'convex/react';
import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { ALWAYS_WEEK, clock, isAlways, MAX_EXCEPTIONS, MAX_RANGES, validHours, type Hours, type Range } from '@convex/lib/hours';
import { Button } from '@/components/button';
import { ChoiceChips, DateTimeField, Field, ListRow, Section, SwitchRow } from '@/components/form';
import { weekday } from '@/components/hours';
import { Appear, slide } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { toYmd } from '@/utils/manage-dates';

import {
  copyDay,
  dateLabel,
  datesBetween,
  defaultRanges,
  fromHours,
  groupExceptions,
  missingDays,
  toHours,
  withExceptions,
} from './hours-model';
import { AddRow, DangerButton } from './page';
import { useSuggestRun } from './suggest/run';

const DAYS = [0, 1, 2, 3, 4, 5, 6];

// A DateTimeField carries epoch ms: the time of day rides on a fixed winter day (no clock change on it).
const toMs = (min: number) => new Date(2024, 0, 1, 0, min).getTime();
const toMin = (ms: number) => new Date(ms).getHours() * 60 + new Date(ms).getMinutes();

/** "18:00–01:00", "0–24", or closed. */
export const rangesText = (ranges: Range[]) => (ranges.length ? ranges.map((r) => (r.from === 0 && r.to === 0 ? '0–24' : `${clock(r.from)}–${clock(r.to)}`)).join(', ') : t('hours.closedDay'));

/** A special day being entered: `ranges` [] = closed. */
type Draft = { date?: number; several: boolean; end?: number; ranges: Range[] };

/** The time spans of one day as rows of a `Section`: from, to, a note when it runs past midnight, remove, "another one". */
export function spanRows(id: string, ranges: Range[], onChange: (ranges: Range[]) => void) {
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
      <AddRow key={`${id}a`} label={t('hours.addSpan')} onPress={() => onChange([...ranges, { from: (last.to + 240) % 1440, to: (last.to + 480) % 1440 }])} />
    ) : null,
  ];
}

/**
 * The opening-hours editor: a row per weekday and per special day (a dated exception). A tap opens it in the
 * dashboard's one editor sheet (open / closed, time pickers, copy to other days); nothing unfolds inside the list. A weekday nobody answered says so.
 * A Place without regular hours turns on "Nur bei Events offen" and has no weekdays to fill in; nor has one
 * that never closes ("Durchgehend offen", a park): that switch is the week itself, all day on every day.
 * `value` is what `manage.updatePlace` takes: undefined while untouched (imported hours keep their OpenStreetMap
 * credit), null when nothing at all is answered (= unknown). `bad`: don't send (a special day is still being entered).
 */
export function useHours(initial: Hours | null) {
  const [today] = useState(() => toYmd(Date.now()));
  const [form, setForm] = useState(() => fromHours(initial, today));
  const [start] = useState(() => JSON.stringify(form));
  const [before, setBefore] = useState(() => fromHours(null, today).week); // the week "Durchgehend offen" replaced
  const [open, setOpen] = useState<number>(); // the weekday in the editor sheet
  const [special, setSpecial] = useState<string>(); // the special day (its first date) in the sheet
  const [draft, setDraft] = useState<Draft>();
  const [pasted, setPasted] = useState<string>(); // the text in the "Aus Text übernehmen" sheet
  const read = useAction(api.descriptions.hours);
  const reading = useSuggestRun();

  const hours = toHours(form);
  const always = !form.eventsOnly && isAlways(form.week);
  const missing = form.eventsOnly ? [] : missingDays(form.week);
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

  const day = open === undefined ? undefined : form.week[open];
  const others = missing.filter((m) => m !== open);
  const groups = groupExceptions(form.exceptions);
  const shown = groups.find((g) => g.from === special);

  return {
    bad: draft?.date !== undefined || (hours !== null && !validHours(hours)),
    value: JSON.stringify(form) === start ? undefined : hours,
    section: (
      <>
        <Section
          title={t('hours.title')}
          footer={[missing.length > 0 && t('hours.missing', { count: missing.length, days: missing.map((d) => weekday(d)).join(', ') }), t('hours.live')].filter(Boolean).join(' ')}>
          <SwitchRow
            key="always"
            label={t('hours.openAlways')}
            hint={t('hours.openAlwaysHint')}
            value={always}
            onValueChange={(on) => {
              if (on && !isAlways(form.week)) setBefore(form.week);
              setForm({ ...form, week: on ? ALWAYS_WEEK : before, eventsOnly: undefined });
            }}
          />
          <SwitchRow key="events" label={t('hours.eventsOnly')} hint={t('hours.eventsOnlyHint')} value={!!form.eventsOnly} onValueChange={(on) => setForm({ ...form, eventsOnly: on || undefined })} />
          {(form.eventsOnly || always ? [] : DAYS).map((d) => {
            const ranges = form.week[d];
            return <ListRow key={d} title={weekday(d, 'long')} subtitle={ranges ? rangesText(ranges) : undefined} badge={ranges ? undefined : { label: t('hours.missingBadge'), tone: 'default' }} onPress={() => setOpen(d)} />;
          })}
          {form.eventsOnly || always ? null : <ListRow key="text" icon="edit" title={t('hours.fromText')} onPress={() => setPasted('')} />}
        </Section>
        <Section title={t('hours.special')} footer={t('hours.specialHint')}>
          {groups.map((g) => (
            <ListRow key={g.from} title={dateLabel(g.from, g.to)} subtitle={rangesText(g.ranges)} onPress={() => setSpecial(g.from)} />
          ))}
          <AddRow key="add" label={t('hours.addSpecial')} onPress={() => setDraft({ several: false, ranges: [] })} />
        </Section>
        {/* Everything below lands in the form's draft: nothing is saved until the form is, so removing asks nothing. */}
        {open !== undefined ? (
          <RouteSheet onClose={() => setOpen(undefined)}>
            <Sheet title={weekday(open, 'long')} actions={<Button label={t('common.done')} onPress={() => setOpen(undefined)} />}>
              <Section>
                <ChoiceChips
                  single
                  options={[
                    { value: 'open', label: t('hours.openDay') },
                    { value: 'closed', label: t('hours.closedDay') },
                  ]}
                  value={day ? [day.length ? 'open' : 'closed'] : []}
                  onChange={([next]) => setDay(open, next === 'closed' ? [] : day?.length ? day : defaultRanges(form.week, open))}
                />
                {day?.length ? spanRows(String(open), day, (next) => setDay(open, next)) : null}
              </Section>
              {day ? (
                <Section>
                  <ListRow title={t('hours.copyAll')} accessory="copy" onPress={() => (copy(open, 'all'), setOpen(undefined))} />
                  {/* Only when it is not the same thing as "all other days". */}
                  {others.length > 0 && others.length < 6 ? <ListRow title={t('hours.copyMissing')} accessory="copy" onPress={() => (copy(open, 'missing'), setOpen(undefined))} /> : null}
                </Section>
              ) : null}
            </Sheet>
          </RouteSheet>
        ) : null}
        {pasted !== undefined ? (
          <RouteSheet onClose={() => setPasted(undefined)}>
            <Sheet
              title={t('hours.fromText')}
              status={{ text: reading.error, error: true }}
              actions={
                <Button
                  label={t('hours.fromTextAction')}
                  busy={reading.busy}
                  disabled={pasted.trim().length < 4}
                  onPress={() =>
                    reading.run(
                      () => read({ text: pasted }),
                      // Only the days the text speaks of: the rest keep their answer.
                      (r) => (setForm({ ...form, week: form.week.map((old, d) => r.week[d] ?? old), eventsOnly: r.eventsOnly }), setPasted(undefined)),
                    )
                  }
                />
              }>
              <Section footer={t('hours.fromTextHint')}>
                <Field label={t('hours.fromTextLabel')} value={pasted} onChangeText={setPasted} placeholder={t('hours.fromTextPlaceholder')} multiline maxLength={2000} />
              </Section>
            </Sheet>
          </RouteSheet>
        ) : null}
        {shown ? (
          <RouteSheet onClose={() => setSpecial(undefined)}>
            <Sheet
              title={dateLabel(shown.from, shown.to)}
              body={rangesText(shown.ranges)}
              actions={
                <Button
                  variant="tonal"
                  tone="destructive"
                  icon="trash"
                  label={t('hours.removeSpecial', { date: dateLabel(shown.from, shown.to) })}
                  onPress={() => {
                    setForm({ ...form, exceptions: form.exceptions.filter((e) => e.date < shown.from || e.date > shown.to) });
                    setSpecial(undefined);
                  }}
                />
              }
            />
          </RouteSheet>
        ) : null}
        {draft ? (
          <RouteSheet onClose={() => setDraft(undefined)}>
            <Sheet
              title={t('hours.addSpecial')}
              status={{ text: problem, error: true }}
              actions={
                <Button
                  label={t('hours.add')}
                  disabled={dates.length === 0 || !!problem}
                  onPress={() => {
                    setForm({ ...form, exceptions: withExceptions(form.exceptions, dates, draft.ranges) });
                    setDraft(undefined);
                  }}
                />
              }>
              <Section>
                <DateTimeField label={t(draft.several ? 'hours.firstDay' : 'hours.date')} mode="date" value={draft.date} onChange={(date) => patch({ date })} />
                <SwitchRow label={t('hours.several')} hint={t('hours.severalHint')} value={draft.several} onValueChange={(several) => patch({ several })} />
                {draft.several ? <DateTimeField label={t('hours.lastDay')} mode="date" value={draft.end} onChange={(end) => patch({ end })} /> : null}
                <ChoiceChips
                  single
                  options={[
                    { value: 'closed', label: t('hours.closedDay') },
                    { value: 'open', label: t('hours.otherTimes') },
                  ]}
                  value={[draft.ranges.length ? 'open' : 'closed']}
                  onChange={([next]) => patch({ ranges: next === 'closed' ? [] : draft.ranges.length ? draft.ranges : defaultRanges(form.week, 0) })}
                />
                {draft.ranges.length ? spanRows('x', draft.ranges, (ranges) => patch({ ranges })) : null}
              </Section>
            </Sheet>
          </RouteSheet>
        ) : null}
      </>
    ),
  };
}
