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
import { presetOf } from '@/utils/presets';

import { AwarenessSection } from '../awareness';
import { DescriptionField, type DraftFacts } from '../description';
import { imageArgs, imageOf, ImageSection, type ImageState } from '../image';
import { options } from '../place';
import type { ControlProps, Edit } from './kit';

/** A one-line text fact as a labelled field. `labelKey`: the field's label. */
export const textControl = (labelKey: string, field?: Partial<ComponentProps<typeof Field>>) =>
  function TextControl({ draft, set }: ControlProps<unknown, string>) {
    return (
      <Section>
        <Field label={t(labelKey)} value={draft} onChangeText={set} {...field} />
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
        <Section>
          <ChoiceChips options={options('category', [...known], card.categories)} value={draft} onChange={set} />
        </Section>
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
  ownTitle: true,
  undo: false,
});

/** "Worum geht's?" with "Entwurf schreiben". `facts`: what the draft is written from. */
export const descriptionControl = <C,>(facts: (card: C) => DraftFacts) =>
  function DescriptionControl({ card, draft, set }: ControlProps<C, string>) {
    return <DescriptionField value={draft} onChange={set} facts={facts(card)} />;
  };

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
  ownTitle: true,
});
