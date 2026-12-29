// The controls a place's and an event's facts share. Each is the dashboard's existing piece (the picture group, the
// description field, the awareness ticks, the chips), fed from one editor's draft (./kit).
import { useQuery } from 'convex/react';
import type { ComponentProps } from 'react';

import { api } from '@convex/_generated/api';
import { signals, type AwarenessKey } from '@convex/lib/awareness';
import type { Side } from '@convex/lib/facts';
import { ChoiceChips, Field, Section, SwitchRow } from '@/components/form';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';
import { GROUP_KEYS, groupOf } from '@/utils/categories';
import { presetOf } from '@/utils/presets';

import { AwarenessSection } from '../awareness';
import { options } from '../choices';
import { AgeSections } from '../content/shared';
import { DescriptionField, type DraftFacts } from '../description';
import { imageArgs, imageOf, ImageSection, type ImageState } from '../image';
import type { ControlProps, Edit } from './kit';

/** A one-line text fact as a labelled field. `labelKey`: the field's label. */
export const textControl = (labelKey: string, field?: Partial<ComponentProps<typeof Field>>, hintKey?: string) =>
  function TextControl({ draft, set }: ControlProps<unknown, string>) {
    return (
      <Section>
        <Field label={t(labelKey)} value={draft} onChangeText={set} hint={hintKey && t(hintKey)} {...field} />
      </Section>
    );
  };
/** The props of a link field. */
export const LINK = { placeholder: 'https://', keyboardType: 'url', autoCapitalize: 'none', maxLength: 500 } as const;

/**
 * Categories: a template sets the usual ones in one tap, the chips fine-tune. `presetLabels`: the i18n prefix of the
 * templates' names. Only the categories: a save sends one fact.
 */
export const categoriesControl = (known: readonly string[], presets: Record<string, { categories: readonly string[] }>, presetLabels: string) =>
  function CategoriesControl({ card, draft, set }: ControlProps<{ categories: string[] }, string[]>) {
    const picked = presetOf(presets, draft);
    return (
      <>
        <Section title={t('manage.shell.presetTitle')}>
          <ChoiceChips
            single
            options={Object.keys(presets).map((value) => ({ value, label: t(`${presetLabels}.${value}`) }))}
            value={picked ? [picked] : []}
            onChange={([key]) => key && set([...presets[key].categories])}
          />
        </Section>
        {/* Under the groups' names, so many chips read as a few short lines. Last: what it has that is no longer offered. */}
        {[...GROUP_KEYS.map((g) => [t(`group.${g}`), known.filter((c) => groupOf(c) === g)] as const), [undefined, card.categories.filter((c) => !known.includes(c))] as const].map(([title, own]) =>
          own.length ? (
            <Section key={title ?? ''} title={title}>
              <ChoiceChips options={options('category', own, [])} value={draft.filter((c) => own.includes(c))} onChange={(next) => set([...draft.filter((c) => !own.includes(c)), ...next])} />
            </Section>
          ) : null,
        )}
      </>
    );
  };

type Pictured = Parameters<typeof imageOf>[0] & { side: Side; organizerId: string | null };

function PictureControl({ card, draft, set }: ControlProps<Pictured, ImageState>) {
  const { slug } = useCity();
  // An upload belongs to a venue: a thing without one uses the house venue (as admin/place.tsx does for a new place).
  const house = useQuery(api.adminContent.houseOrganizer, card.side === 'admin' && !card.organizerId ? { citySlug: slug } : 'skip');
  const org = card.organizerId ?? house;
  // The upload patches three times from one tap: each on top of the one before.
  const patch = (next: Partial<ImageState>) => set((prev) => ({ ...prev, ...next }));
  if (org) return <ImageSection org={org} image={draft} set={patch} />;
  return (
    <Section title={t('manage.shell.image.title')} footer={t('manage.facts.edit.imageLinkOnly')}>
      <Field label={t('manage.shell.image.link')} value={draft.imageUrl} onChangeText={(imageUrl) => patch({ imageUrl, crop: null })} {...LINK} />
      <SwitchRow label={t('manage.shell.image.hidden')} hint={t('manage.shell.image.hiddenHint')} value={draft.imageHidden} onValueChange={(imageHidden) => patch({ imageHidden })} />
    </Section>
  );
}

/** The picture group of the forms. Not compared and without undo: the server deletes the upload a new one replaces. */
export const pictureEdit = <C extends Pictured>(): Edit<C, { image?: ReturnType<typeof imageArgs> }, ImageState> => ({
  keys: [],
  initial: (card) => imageOf(card),
  Control: PictureControl,
  args: (image) => ({ image: imageArgs(image) }),
  bad: (image) => image.uploading,
  undo: false,
});

/** "Worum geht's?" with "Entwurf schreiben". `facts`: what the draft is written from. */
export const descriptionControl = <C,>(facts: (card: C) => DraftFacts) =>
  function DescriptionControl({ card, draft, set }: ControlProps<C, string>) {
    return <DescriptionField value={draft} onChange={set} facts={facts(card)} />;
  };

type Aged = { ageMin: number | null; ageMax: number | null };
/** An age lock in a cell: "ab 18", "bis 17", "16 bis 20"; undefined without one. */
export const ageText = ({ ageMin, ageMax }: Aged) =>
  ageMin !== null && ageMax !== null
    ? t('manage.facts.value.ageRange', { min: ageMin, max: ageMax })
    : ageMin !== null
      ? t('feed.age', { age: ageMin })
      : ageMax !== null
        ? t('manage.content.ageTo', { age: ageMax })
        : undefined;

/** The age lock of an event or a place: both ends in one editor, saved together. `hint`: a line under it. */
export const ageEdit = <C extends Aged>(hintKey?: string): Edit<C, { ageMin?: number | null; ageMax?: number | null }, Aged> => ({
  keys: ['ageMin', 'ageMax'],
  initial: (card) => ({ ageMin: card.ageMin, ageMax: card.ageMax }),
  Control: function AgeControl({ draft, set }) {
    return <AgeSections ageMin={draft.ageMin} ageMax={draft.ageMax} onMin={(age) => set((d) => ({ ...d, ageMin: age ?? null }))} onMax={(age) => set((d) => ({ ...d, ageMax: age ?? null }))} footer={hintKey && t(hintKey)} />;
  },
  args: (age) => age,
  bad: (age) => age.ageMin !== null && age.ageMax !== null && age.ageMax < age.ageMin,
});

type Aware = { awareness: string[]; awarenessPending: string[]; awarenessNote: string | null };

/** The awareness ticks: the live ones, and with them the ones that wait for review. */
export const awarenessEdit = <C extends Aware>(event?: boolean): Edit<C, { awareness?: string[] }, AwarenessKey[]> => ({
  keys: ['awareness'],
  initial: (card) => signals(card.awareness),
  proposed: (card) => (card.awarenessPending.length ? signals(card.awareness, card.awarenessPending) : undefined),
  Control: function AwarenessControl({ card, draft, set }) {
    return <AwarenessSection value={draft} onChange={set} pending={signals(card.awarenessPending)} note={card.awarenessNote} event={event} />;
  },
  args: (awareness) => ({ awareness }),
});
