import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { ChoiceChips, Field, FormScreen, Section } from '@/components/form';
import { DetailState } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { de } from '@/i18n/de';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

type Place = NonNullable<FunctionReturnType<typeof api.manage.place>>;

// Venue kinds out of category.*; the rest of that list describes events.
const CATEGORIES = ['bar', 'club', 'beergarden', 'cafe', 'culture', 'sport', 'games', 'activity', 'market'];
const SETTINGS = (['indoor', 'outdoor', 'mixed'] as const).map((value) => ({ value, label: t(`setting.${value}`) }));
const PRICE_LEVELS = ['1', '2', '3'].map((value) => ({ value, label: '€'.repeat(Number(value)) }));

/** Known keys plus whatever the place already has, so saving never drops a label we have no copy for. */
const options = (scope: 'category' | 'tag', known: string[], current: string[]) =>
  [...new Set([...known, ...current])].map((value) => ({ value, label: t(`${scope}.${value}`, { defaultValue: value }) }));

export function ManagePlace({ org, id }: { org: string; id: string }) {
  const router = useRouter();
  const place = useQuery(api.manage.place, { organizerId: org, placeId: id });
  if (!place) {
    return (
      <DetailState
        loading={place === undefined}
        notFound={{ title: t('common.notFound'), back: t('manage.shell.title'), onBack: () => router.replace(`/manage/${org}` as Href) }}
      />
    );
  }
  return <PlaceForm org={org} place={place} />;
}

// Mounted once the place has loaded, so the fields can start from its values.
function PlaceForm({ org, place }: { org: string; place: Place }) {
  const router = useRouter();
  const updatePlace = useMutation(api.manage.updatePlace);
  const [name, setName] = useState(place.name);
  const [address, setAddress] = useState(place.address);
  const [categories, setCategories] = useState(place.categories);
  const [tags, setTags] = useState(place.tags);
  const [setting, setSetting] = useState(place.setting);
  const [priceLevel, setPriceLevel] = useState(place.priceLevel);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await updatePlace({ organizerId: org, placeId: place._id, name, address, categories, tags, setting, priceLevel });
      haptic.success();
      router.back();
    } catch (e) {
      haptic.error();
      setError(errorText(e));
      setBusy(false);
    }
  };

  const pending = place.pendingChange;
  return (
    <FormScreen title={t('manage.shell.placeTitle')} submitLabel={t('manage.shell.save')} onSubmit={submit} busy={busy} error={error}>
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
    </FormScreen>
  );
}
