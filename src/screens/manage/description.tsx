// "Worum geht's?" (docs/tech/DESCRIPTIONS.md): the description field of the event, series and place forms, with
// "Entwurf schreiben" under it. One component, so every form writes it the same way.
import { useAction } from 'convex/react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { MAX_DESCRIPTION } from '@convex/lib/description';
import { Button } from '@/components/button';
import { Field, Section } from '@/components/form';
import { slide } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { i18n, t } from '@/i18n';
import { confirm } from '@/utils/confirm';

/** What the draft is written from: the form's own facts, nothing else (descriptions.draft). */
export type DraftFacts = {
  kind: 'event' | 'place';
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
const a = (key: string, options?: Record<string, unknown>) => t(`manage.content.about.${key}`, options);

/**
 * The text field and "Entwurf schreiben". The draft fills the field; text already there is replaced only after our own
 * confirm sheet. `pending`: the text waits for review (a venue's place). Errors sit above the draft button.
 */
export function DescriptionField({ value, onChange, facts, pending }: { value: string; onChange: (text: string) => void; facts: DraftFacts; pending?: boolean }) {
  const draft = useAction(api.descriptions.draft);
  const { busy, error, run } = useRun();
  const write = () =>
    run(
      () => draft({ ...facts, title: facts.title.trim(), current: value.trim() || undefined, lang: i18n.locale === 'en' ? 'en' : 'de' }),
      (r) => onChange(r.text),
    );
  const ask = () => (value.trim() ? confirm({ title: a('replaceTitle'), body: a('replaceBody'), action: a('replace'), destructive: false, onConfirm: write }) : write());
  return (
    <Section footer={pending ? a('pending') : a('hint')}>
      <Field
        label={a('label')}
        value={value}
        onChangeText={onChange}
        placeholder={a(facts.kind === 'place' ? 'placePlaceholder' : 'placeholder')}
        multiline
        maxLength={MAX_DESCRIPTION}
        hint={value.length >= COUNT_FROM ? a('count', { count: value.length, max: MAX_DESCRIPTION }) : undefined}
      />
      <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.sm, alignItems: 'flex-start' }}>
        <StatusLine text={error} error />
        <Animated.View layout={slide}>
          {/* Without a title there is nothing to write about. */}
          <Button variant="tonal" icon="edit" label={a('draft')} busy={busy} disabled={facts.title.trim().length < 2} onPress={ask} />
        </Animated.View>
      </View>
    </Section>
  );
}
