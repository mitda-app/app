// An event's programme (its acts) inside the event form. Not ./program.ts: that is the week view of a venue's events.
import { View } from 'react-native';

import { Button } from '@/components/button';
import { DateTimeField, Field, ListRow, Section, SwitchRow } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { colors, space } from '@/constants/theme';
import { t } from '@/i18n';
import { formatShort, formatTime } from '@/utils/format';
import { HOUR, nextSlotStart, shiftSlots } from '@/utils/manage-dates';

import { ExpandRow } from '../page';
import { PickOne } from './shared';

const MAX_ACTS = 150; // convex/lib/manage.ts checkProgram

/** One act in the form. `key`: its identity in the list; `stage`: '' for none. */
export type Act = { key: number; title: string; startsAt: number; endsAt: number | undefined; stage: string };

/** Form state from an event's programme, moved by `shift` ms (a duplicate lands a week later, its acts with it). */
export const actsOf = (program: readonly { title: string; startsAt: number; endsAt?: number; stage?: string }[] = [], shift = 0): Act[] =>
  shiftSlots(program, shift).map((a, key) => ({ key, title: a.title, startsAt: a.startsAt, endsAt: a.endsAt, stage: a.stage ?? '' }));

/** Mutation args: an unset end or stage is left out (Convex rejects `undefined` inside arrays). */
export const programArgs = (acts: readonly Act[]) =>
  acts.map((a) => {
    const stage = a.stage.trim();
    return { title: a.title.trim(), startsAt: a.startsAt, ...(a.endsAt !== undefined && { endsAt: a.endsAt }), ...(stage !== '' && { stage }) };
  });

/**
 * "Programm": who plays when. Each act is one row (time · stage, name); only the one being edited (`open`) shows its
 * fields, so thirty acts stay readable on a phone. Empty, it is just the "Act hinzufügen" row.
 */
export function ProgramSection({
  acts,
  onChange,
  open,
  onOpen,
  start,
}: {
  acts: Act[];
  onChange: (acts: Act[]) => void;
  /** Key of the act being edited. */
  open: number | undefined;
  onOpen: (key: number | undefined) => void;
  /** The event's start: where the first act begins. */
  start: number;
}) {
  const set = (key: number, patch: Partial<Act>) => onChange(acts.map((a) => (a.key === key ? { ...a, ...patch } : a)));
  const add = () => {
    const key = Math.max(-1, ...acts.map((a) => a.key)) + 1;
    // The next act of a stage usually follows on the same one.
    onChange([...acts, { key, title: '', startsAt: nextSlotStart(acts, start), endsAt: undefined, stage: acts.at(-1)?.stage ?? '' }]);
    onOpen(key);
  };
  return (
    <Section title={t('manage.content.lineup')} footer={t('manage.content.lineupHint')}>
      {acts.flatMap((a) => {
        if (a.key !== open) {
          const time = formatShort(a.startsAt) + (a.endsAt === undefined ? '' : `–${formatTime(a.endsAt)}`);
          return [<ExpandRow key={a.key} meta={[time, a.stage.trim()].filter(Boolean).join(' · ')} title={a.title.trim() || t('manage.content.newAct')} open={false} onToggle={() => onOpen(a.key)} />];
        }
        // A stage is typed once: after that it is one tap for every other act.
        const stages = [...new Set(acts.filter((x) => x.key !== a.key && x.stage.trim()).map((x) => x.stage.trim()))];
        const stage = a.stage.trim();
        return [
          <Field key={`${a.key}n`} label={t('manage.content.actName')} value={a.title} onChangeText={(title) => set(a.key, { title })} placeholder={t('manage.content.actPlaceholder')} maxLength={80} />,
          <DateTimeField
            key={`${a.key}s`}
            label={t('manage.content.start')}
            mode="datetime"
            value={a.startsAt}
            // The end keeps its distance to the start.
            onChange={(startsAt) => set(a.key, { startsAt, endsAt: a.endsAt === undefined ? undefined : a.endsAt + startsAt - a.startsAt })}
          />,
          <SwitchRow key={`${a.key}h`} label={t('manage.content.hasEnd')} value={a.endsAt !== undefined} onValueChange={(on) => set(a.key, { endsAt: on ? a.startsAt + HOUR : undefined })} />,
          a.endsAt === undefined ? null : <DateTimeField key={`${a.key}e`} label={t('manage.content.end')} mode="datetime" value={a.endsAt} onChange={(endsAt) => set(a.key, { endsAt })} />,
          <View key={`${a.key}b`}>
            <Field label={t('manage.content.stage')} value={a.stage} onChangeText={(next) => set(a.key, { stage: next })} placeholder={t('manage.content.stagePlaceholder')} maxLength={40} />
            {stages.length > 0 ? (
              <PickOne options={stages.map((value) => ({ value, label: value }))} value={stages.includes(stage) ? stage : undefined} onChange={(next) => set(a.key, { stage: next ?? '' })} />
            ) : null}
          </View>,
          // Not asked about: nothing is saved until the form is.
          <View key={`${a.key}x`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.sm }}>
            <IconButton
              variant="plain"
              icon="trash"
              color={colors.destructive}
              label={t('manage.content.removeAct')}
              onPress={() => {
                onChange(acts.filter((x) => x.key !== a.key));
                onOpen(undefined);
              }}
            />
            <Button variant="plain" label={t('manage.content.ok')} onPress={() => onOpen(undefined)} />
          </View>,
        ];
      })}
      {acts.length < MAX_ACTS ? <ListRow key="add" title={t('manage.content.addAct')} accessory="add" onPress={add} /> : null}
    </Section>
  );
}
