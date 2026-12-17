// An event's programme (its acts) inside the event form. Not ./program.ts: that is the week view of a venue's events.
import { View } from 'react-native';

import { Button } from '@/components/button';
import { DateTimeField, Field, Section, SwitchRow } from '@/components/form';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { t } from '@/i18n';
import { HOUR, nextSlotStart, shiftSlots } from '@/utils/manage-dates';

import { AddRow, StubRow } from '../page';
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
 * "Programm": who plays when. Each act is one row (its time, name, stage); a tap opens it in the dashboard's one
 * editor sheet (`open`), so thirty acts stay readable on a phone and nothing unfolds inside the list. Empty, it is just the "Act hinzufügen" row.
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
  const editing = acts.find((a) => a.key === open);
  // A stage is typed once: after that it is one tap for every other act.
  const stages = editing ? [...new Set(acts.filter((x) => x.key !== editing.key && x.stage.trim()).map((x) => x.stage.trim()))] : [];
  return (
    <>
      <Section title={t('manage.content.lineup')} footer={t('manage.content.lineupHint')}>
        {acts.map((a) => (
          <StubRow key={a.key} time={a.startsAt} title={a.title.trim() || t('manage.content.newAct')} subtitle={a.stage.trim() || undefined} onPress={() => onOpen(a.key)} />
        ))}
        {acts.length < MAX_ACTS ? <AddRow key="add" label={t('manage.content.addAct')} onPress={add} /> : null}
      </Section>
      {editing ? (
        // Changes land in the form's draft as they are typed: nothing is saved until the form is, so removing asks nothing.
        <RouteSheet onClose={() => onOpen(undefined)}>
          <Sheet
            title={editing.title.trim() || t('manage.content.newAct')}
            actions={
              <>
                <Button label={t('common.done')} onPress={() => onOpen(undefined)} />
                <Button
                  variant="plain"
                  tone="destructive"
                  icon="trash"
                  label={t('manage.content.removeAct')}
                  onPress={() => {
                    onChange(acts.filter((x) => x.key !== editing.key));
                    onOpen(undefined);
                  }}
                />
              </>
            }>
            <Section>
              <Field label={t('manage.content.actName')} value={editing.title} onChangeText={(title) => set(editing.key, { title })} placeholder={t('manage.content.actPlaceholder')} maxLength={80} />
              <DateTimeField
                label={t('manage.content.start')}
                mode="datetime"
                value={editing.startsAt}
                // The end keeps its distance to the start.
                onChange={(startsAt) => set(editing.key, { startsAt, endsAt: editing.endsAt === undefined ? undefined : editing.endsAt + startsAt - editing.startsAt })}
              />
              <SwitchRow label={t('manage.content.hasEnd')} value={editing.endsAt !== undefined} onValueChange={(on) => set(editing.key, { endsAt: on ? editing.startsAt + HOUR : undefined })} />
              {editing.endsAt === undefined ? null : <DateTimeField label={t('manage.content.end')} mode="datetime" value={editing.endsAt} onChange={(endsAt) => set(editing.key, { endsAt })} />}
              <View>
                <Field label={t('manage.content.stage')} value={editing.stage} onChangeText={(next) => set(editing.key, { stage: next })} placeholder={t('manage.content.stagePlaceholder')} maxLength={40} />
                {stages.length > 0 ? (
                  <PickOne options={stages.map((value) => ({ value, label: value }))} value={stages.includes(editing.stage.trim()) ? editing.stage.trim() : undefined} onChange={(next) => set(editing.key, { stage: next ?? '' })} />
                ) : null}
              </View>
            </Section>
          </Sheet>
        </RouteSheet>
      ) : null}
    </>
  );
}
