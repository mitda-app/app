import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Doc } from '@convex/_generated/dataModel';
import { ChoiceChips, Field, FormScreen, ListRow, Section } from '@/components/form';
import { useToast } from '@/components/toast';
import { useRun } from '@/hooks/use-run';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { de } from '@/i18n/de';
import { copyLink } from '@/utils/share';

import { CATEGORIES as ALL_CATEGORIES, VENUE_KINDS } from '@/utils/categories';
import { PLACE_PRESETS, presetOf } from '@/utils/presets';
import { AwarenessSection } from './awareness';
import { gapHint, gapLabel } from './gaps';
import { useHours } from './hours';
import { imageArgs, imageOf, ImageSection, type ImageState } from './image';
import { LinksSection } from './links';
import { InfoCard, PageState, SegmentedRow } from './page';

type Place = NonNullable<FunctionReturnType<typeof api.manage.place>>;

// The lists of both place forms (this one and the admin's, admin/place.tsx), and the event forms' (content/shared.tsx).
/** A place: its kind first, then what goes on there. */
const CATEGORIES: string[] = [...VENUE_KINDS, ...ALL_CATEGORIES.filter((c) => !VENUE_KINDS.includes(c))];
export const SETTINGS = (['indoor', 'outdoor', 'mixed'] as const).map((value) => ({ value, label: t(`setting.${value}`) }));
const PRESETS = Object.keys(PLACE_PRESETS).map((value) => ({ value, label: t(`manage.shell.preset.${value}`) }));
const PRICE_LEVELS = ['1', '2', '3'].map((value) => ({ value, label: '€'.repeat(Number(value)) }));

/** Known keys plus whatever the place already has, so saving never drops a label we have no copy for. */
export const options = (scope: 'category' | 'tag', known: string[], current: string[]) =>
  [...new Set([...known, ...current])].map((value) => ({ value, label: t(`${scope}.${value}`, { defaultValue: value }) }));

/**
 * The fields both place forms share (this one and admin/place.tsx), from the place's values or a new place's defaults.
 * `what`: its categories and tags; `kind`: indoors or out, and how pricey.
 */
export function usePlaceFields(place?: Pick<Doc<'places'>, 'categories' | 'tags' | 'setting' | 'priceLevel'>) {
  const [categories, setCategories] = useState(place?.categories ?? []);
  const [tags, setTags] = useState(place?.tags ?? []);
  const [setting, setSetting] = useState(place?.setting ?? 'indoor');
  const [priceLevel, setPriceLevel] = useState(place?.priceLevel ?? 2);
  return {
    values: { categories, tags, setting, priceLevel },
    what: (
      <>
        {/* A template sets kind, tags, setting and price level in one tap; the chips below fine-tune. */}
        <Section title={t('manage.shell.presetTitle')}>
          <ChoiceChips
            single
            options={PRESETS}
            value={[presetOf(PLACE_PRESETS, categories)].filter((k): k is string => !!k)}
            onChange={([key]) => {
              const p = key && PLACE_PRESETS[key];
              if (!p) return;
              setCategories([...p.categories]);
              setTags([...(p.tags ?? [])]);
              if (p.setting) setSetting(p.setting);
              if (p.priceLevel) setPriceLevel(p.priceLevel);
            }}
          />
        </Section>
        <Section title={t('manage.shell.categories')}>
          <ChoiceChips options={options('category', CATEGORIES, place?.categories ?? [])} value={categories} onChange={setCategories} />
        </Section>
        <Section title={t('manage.shell.tags')}>
          <ChoiceChips options={options('tag', Object.keys(de.tag), place?.tags ?? [])} value={tags} onChange={setTags} />
        </Section>
      </>
    ),
    kind: (
      <>
        <Section title={t('manage.shell.setting')}>
          <SegmentedRow options={SETTINGS} value={setting} onChange={setSetting} />
        </Section>
        <Section title={t('place.priceLevel')}>
          <SegmentedRow options={PRICE_LEVELS} value={String(priceLevel)} onChange={(v) => setPriceLevel(Number(v))} />
        </Section>
      </>
    ),
  };
}

export function ManagePlace({ org, id }: { org: string; id: string }) {
  const router = useRouter();
  const place = useQuery(api.manage.place, { organizerId: org, placeId: id });
  if (!place) {
    return (
      <PageState title={t('manage.shell.placeTitle')} loading={place === undefined} back={t('manage.shell.title')} onBack={() => router.replace(`/manage/${org}` as Href)} />
    );
  }
  return <PlaceForm org={org} place={place} />;
}

// Mounted once the place has loaded, so the fields can start from its values.
function PlaceForm({ org, place }: { org: string; place: Place }) {
  const router = useRouter();
  const toast = useToast();
  const shareLink = useShareLink();
  const updatePlace = useMutation(api.manage.updatePlace);
  const [name, setName] = useState(place.name);
  const [address, setAddress] = useState(place.address);
  const fields = usePlaceFields(place);
  const [awareness, setAwareness] = useState(place.awareness);
  const [image, setImage] = useState(() => imageOf(place));
  const patchImage = (patch: Partial<ImageState>) => setImage((prev) => ({ ...prev, ...patch }));
  const hours = useHours(place.hours);
  const { busy, error, run, fail } = useRun();

  const submit = () => {
    if (image.uploading) return fail(t('manage.shell.image.wait'));
    if (hours.bad) return fail(t('hours.formError'));
    run(
      () => updatePlace({ organizerId: org, placeId: place._id, name, address, ...fields.values, awareness, hours: hours.value, ...imageArgs(image) }),
      (saved) => {
        // The toast lives at the app root, so it stays while this screen closes.
        router.back();
        return t(saved.pendingChange ? 'manage.shell.savedPending' : 'manage.shell.saved');
      },
    );
  };

  const pending = place.pendingChange;
  const publicPath = `/p/${place._id}`;
  const share = () => shareLink(publicPath, place.name, t('manage.shell.linkCopied'));
  const copy = async () => {
    await copyLink(publicPath);
    toast.show(t('manage.shell.linkCopied'));
  };
  return (
    <FormScreen title={t('manage.shell.placeTitle')} submitLabel={t('manage.shell.save')} onSubmit={submit} busy={busy} error={error}>
      {/* The reason stays until the next name/address change is sent in. */}
      {place.reviewNote && !pending ? (
        <InfoCard
          alert
          icon="warning"
          title={t(place.status === 'hidden' ? 'manage.shell.placeHidden' : 'manage.shell.placeRejected')}
          body={place.reviewNote}
          hint={place.status === 'hidden' ? undefined : t('manage.shell.placeRejectedHint')}
        />
      ) : null}
      {place.status === 'published' ? (
        <Section>
          <ListRow icon="eye" title={t('manage.shell.viewPublic')} href={publicPath as Href} />
          <ListRow icon="share" title={t('manage.shell.sharePublic')} onPress={share} />
          <ListRow icon="copy" title={t('manage.shell.copyPublic')} onPress={copy} />
        </Section>
      ) : (
        <Section>
          <ListRow icon="eyeOff" title={t('manage.shell.notPublic')} subtitle={t('manage.shell.notPublicHint')} />
        </Section>
      )}
      {/* What the profile lacks, as it was when the form opened; the fields below are where it is filled. */}
      {place.gaps.length > 0 ? (
        <Section title={t('manage.shell.profile.title', { count: place.gaps.length })} footer={t('manage.shell.profile.hint')}>
          {place.gaps.map((g) => (
            <ListRow key={g.key} icon="unchecked" title={gapLabel(g)} subtitle={gapHint(g)} />
          ))}
        </Section>
      ) : null}
      <Section footer={pending ? `${t('manage.shell.identityHint')} ${t('manage.shell.pendingChange', pending)}` : t('manage.shell.identityHint')}>
        <Field label={t('manage.shell.name')} value={name} onChangeText={setName} maxLength={80} />
        <Field label={t('manage.shell.address')} value={address} onChangeText={setAddress} maxLength={200} />
      </Section>
      {/* What guests decide by comes first: the kind, when it is open, the picture. */}
      {fields.what}
      {hours.section}
      <ImageSection org={org} image={image} set={patchImage} />
      <AwarenessSection value={awareness} onChange={setAwareness} pending={place.awarenessPending} note={place.awarenessNote} />
      {fields.kind}
      <LinksSection placeId={place._id} />
    </FormScreen>
  );
}
