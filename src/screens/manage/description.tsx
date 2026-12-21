// "Worum geht's?" (docs/tech/DESCRIPTIONS.md): the description field of the event, series and place forms, with
// "Entwurf schreiben" under it. One component, so every form writes it the same way.
import { useAction, useQuery } from 'convex/react';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { DraftChange } from '@convex/lib/describe';
import { MAX_DESCRIPTION } from '@convex/lib/description';
import { Button } from '@/components/button';
import { Field, ListRow, Section } from '@/components/form';
import { slide } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { StatusLine } from '@/components/status-line';
import { space } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { confirm } from '@/utils/confirm';

import { useSuggestRun } from './suggest/run';

/** What the draft is written from: the form's own facts, nothing else (descriptions.draft). */
export type DraftFacts = {
  kind: 'event' | 'place';
  placeId?: string; // whose words go along (convex/descriptions.ts)
  title: string;
  categories: string[];
  placeName?: string;
  startsAt?: number;
  program?: string[];
  isFree?: boolean;
  priceMin?: number;
  priceMax?: number;
  ageMin?: number;
  setting?: 'indoor' | 'outdoor' | 'mixed';
};

// The counter shows only near the limit: below it, a number is noise.
const COUNT_FROM = MAX_DESCRIPTION - 100;
const CHANGES: DraftChange[] = ['shorter', 'longer', 'precise', 'reword'];
const a = (key: string, options?: Record<string, unknown>) => t(`manage.content.about.${key}`, options);

/**
 * The text field and "Entwurf schreiben". The draft fills the field; text already there is replaced only after our own
 * confirm sheet. "Anpassen" opens a sheet that rewrites it: a note for the model, and shorter / longer / more precise /
 * reworded in one tap. `pending`: the text waits for review (a venue's place). Errors sit above the draft button.
 */
export function DescriptionField({ value, onChange, facts, pending }: { value: string; onChange: (text: string) => void; facts: DraftFacts; pending?: boolean }) {
  const draft = useAction(api.descriptions.draft);
  const { busy, error, run } = useSuggestRun();
  const mine = useQuery(api.manage.myOrganizers); // we call it by its name among ourselves only
  const [note, setNote] = useState<string>(); // set: the "Anpassen" sheet is open
  // What is in the field as typed, for the draft's answer: typed on while it was writing, that text is not lost unasked.
  const typed = useRef(value);
  const type = (text: string) => {
    typed.current = text;
    onChange(text);
  };
  const write = (change?: DraftChange) => {
    const from = value;
    run(
      () => draft({ ...facts, title: facts.title.trim(), current: value.trim() || undefined, change, note: note?.trim() || undefined, lang: i18n.locale === 'en' ? 'en' : 'de' }),
      (r) => {
        setNote(undefined);
        if (typed.current === from) type(r.text);
        else confirm({ title: a('replaceTitle'), body: a('replaceBody'), action: a('replace'), destructive: false, onConfirm: () => type(r.text) });
      },
    );
  };
  const ready = facts.title.trim().length >= 2; // without a title there is nothing to write about
  const ask = () => (value.trim() ? confirm({ title: a('replaceTitle'), body: a('replaceBody'), action: a('replace'), destructive: false, onConfirm: () => write() }) : write());
  return (
    <Section footer={pending ? a('pending') : a('hint')}>
      <Field
        label={a('label')}
        value={value}
        onChangeText={type}
        placeholder={a(facts.kind === 'place' ? 'placePlaceholder' : 'placeholder')}
        multiline
        maxLength={MAX_DESCRIPTION}
        hint={value.length >= COUNT_FROM ? a('count', { count: value.length, max: MAX_DESCRIPTION }) : undefined}
      />
      <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.sm, alignItems: 'flex-start' }}>
        <StatusLine text={error} error />
        <Animated.View layout={slide} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          <Button variant="tonal" icon="edit" label={a('draft')} busy={busy && note === undefined} disabled={!ready} onPress={ask} />
          <Button variant="plain" label={a('adjust')} disabled={!ready} onPress={() => setNote('')} />
        </Animated.View>
      </View>
      {note !== undefined ? (
        <RouteSheet onClose={() => setNote(undefined)}>
          <Sheet title={a('adjustTitle')} status={{ text: error ?? (busy ? a('writing') : undefined), error: !!error }} actions={<Button label={a('draft')} busy={busy} onPress={() => write()} />}>
            <Section footer={a(mine?.isAdmin ? 'noteHint' : 'noteHintVenue')}>
              <Field label={a(mine?.isAdmin ? 'note' : 'noteVenue')} value={note} onChangeText={setNote} placeholder={a('notePlaceholder')} multiline maxLength={500} />
            </Section>
            {/* Ways to change a text that is there; an empty field only gets a draft. */}
            {value.trim() ? (
              <Section>
                {CHANGES.map((c) => (
                  <ListRow key={c} title={a(`change.${c}`)} accessory={null} onPress={() => write(c)} />
                ))}
              </Section>
            ) : null}
          </Sheet>
        </RouteSheet>
      ) : null}
    </Section>
  );
}
