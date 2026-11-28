import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { ChoiceChips, Field, FormScreen, ListRow, Section } from '@/components/form';
import { Segmented } from '@/components/segmented';
import { useToast } from '@/components/toast';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { de } from '@/i18n/de';
import { copyLink, shareLink } from '@/utils/share';

import { AwarenessSection } from './awareness';
import { useHours } from './hours';
import { imageArgs, imageOf, ImageSection, type ImageState } from './image';
import { LinksSection } from './links';
import { InfoCard, PageState } from './page';

type Place = NonNullable<FunctionReturnType<typeof api.manage.place>>;

// The lists of both place forms (this one and the admin's, admin/place.tsx).
// Venue kinds out of category.*; the rest of that list describes events.
export const CATEGORIES = ['bar', 'club', 'beergarden', 'cafe', 'culture', 'sport', 'games', 'activity', 'market'];
export const SETTINGS = (['indoor', 'outdoor', 'mixed'] as const).map((value) => ({ value, label: t(`setting.${value}`) }));
export const PRICE_LEVELS = ['1', '2', '3'].map((value) => ({ value, label: '€'.repeat(Number(value)) }));

/** Known keys plus whatever the place already has, so saving never drops a label we have no copy for. */
export const options = (scope: 'category' | 'tag', known: string[], current: string[]) =>
  [...new Set([...known, ...current])].map((value) => ({ value, label: t(`${scope}.${value}`, { defaultValue: value }) }));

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
  const updatePlace = useMutation(api.manage.updatePlace);
  const [name, setName] = useState(place.name);
  const [address, setAddress] = useState(place.address);
  const [categories, setCategories] = useState(place.categories);
  const [tags, setTags] = useState(place.tags);
  const [awareness, setAwareness] = useState(place.awareness);
  const [setting, setSetting] = useState(place.setting);
  const [priceLevel, setPriceLevel] = useState(place.priceLevel);
  const [image, setImage] = useState(() => imageOf(place));
  const patchImage = (patch: Partial<ImageState>) => setImage((prev) => ({ ...prev, ...patch }));
  const hours = useHours(place.hours);
  const { busy, error, run, fail } = useRun();

  const submit = () => {
    if (image.uploading) return fail(t('manage.shell.image.wait'));
    if (hours.bad) return fail(t('hours.formError'));
    run(
      () => updatePlace({ organizerId: org, placeId: place._id, name, address, categories, tags, awareness, setting, priceLevel, hours: hours.value, ...imageArgs(image) }),
      (saved) => {
        // The toast lives at the app root, so it stays while this screen closes.
        router.back();
        return t(saved.pendingChange ? 'manage.shell.savedPending' : 'manage.shell.saved');
      },
    );
  };

  const pending = place.pendingChange;
  const publicPath = `/p/${place._id}`;
  const share = async () => {
    if ((await shareLink(publicPath, place.name)) === 'copied') toast.show(t('manage.shell.linkCopied'));
  };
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
          <ListRow icon="eye" title={t('manage.shell.viewPublic')} onPress={() => router.push(publicPath as Href)} />
          <ListRow icon="share" title={t('manage.shell.sharePublic')} onPress={share} />
          <ListRow icon="copy" title={t('manage.shell.copyPublic')} onPress={copy} />
        </Section>
      ) : (
        <Section>
          <ListRow icon="eyeOff" title={t('manage.shell.notPublic')} subtitle={t('manage.shell.notPublicHint')} />
        </Section>
      )}
      <Section footer={pending ? `${t('manage.shell.identityHint')} ${t('manage.shell.pendingChange', pending)}` : t('manage.shell.identityHint')}>
        <Field label={t('manage.shell.name')} value={name} onChangeText={setName} maxLength={80} />
        <Field label={t('manage.shell.address')} value={address} onChangeText={setAddress} maxLength={200} />
      </Section>
      <Section title={t('manage.shell.categories')}>
        <ChoiceChips options={options('category', CATEGORIES, place.categories)} value={categories} onChange={setCategories} />
      </Section>
      <Section title={t('manage.shell.tags')}>
        <ChoiceChips options={options('tag', Object.keys(de.tag), place.tags)} value={tags} onChange={setTags} />
      </Section>
      <AwarenessSection value={awareness} onChange={setAwareness} pending={place.awarenessPending} note={place.awarenessNote} />
      <Section title={t('manage.shell.setting')}>
        <View style={{ padding: space.lg }}>
          <Segmented options={SETTINGS} value={setting} onChange={setSetting} />
        </View>
      </Section>
      <Section title={t('place.priceLevel')}>
        <View style={{ padding: space.lg }}>
          <Segmented options={PRICE_LEVELS} value={String(priceLevel)} onChange={(v) => setPriceLevel(Number(v))} />
        </View>
      </Section>
      {hours.section}
      <ImageSection org={org} image={image} set={patchImage} />
      <LinksSection placeId={place._id} />
    </FormScreen>
  );
}
