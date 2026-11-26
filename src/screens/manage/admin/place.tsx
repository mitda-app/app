import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { ChoiceChips, Field, ListRow, Section, SwitchRow } from '@/components/form';
import { MenuPill } from '@/components/menu-pill';
import type { LatLng } from '@/components/pin-picker';
import { PlacePreview } from '@/components/preview';
import { Message } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { de } from '@/i18n/de';
import { formatDate } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { useToast } from '../toast';
import { useRun } from './actions';
import { ListSkeleton, Submit, type PaneProps } from './panes';
import { PinField } from './pin';

type Place = FunctionReturnType<typeof api.adminContent.places>[number];

// Same lists as the venue's place form (src/screens/manage/place.tsx).
const CATEGORIES = ['bar', 'club', 'beergarden', 'cafe', 'culture', 'sport', 'games', 'activity', 'market'];
const SETTINGS = (['indoor', 'outdoor', 'mixed'] as const).map((value) => ({ value, label: t(`setting.${value}`) }));
const PRICE_LEVELS = ['1', '2', '3'].map((value) => ({ value, label: '€'.repeat(Number(value)) }));
const STATUSES = (['published', 'hidden'] as const).map((value) => ({ value, label: t(`manage.admin.status.${value}`) }));
/** Known keys plus whatever the place already has, so saving never drops a label we have no copy for. */
const options = (scope: 'category' | 'tag', known: string[], current: string[]) =>
  [...new Set([...known, ...current])].map((value) => ({ value, label: t(`${scope}.${value}`, { defaultValue: value }) }));
const padded = { padding: space.lg } as const;

/** The fields both forms share. */
function useFields(place?: Place) {
  const [name, setName] = useState(place?.name ?? '');
  const [address, setAddress] = useState(place?.address ?? '');
  const [categories, setCategories] = useState(place?.categories ?? []);
  const [tags, setTags] = useState(place?.tags ?? []);
  const [setting, setSetting] = useState(place?.setting ?? 'indoor');
  const [priceLevel, setPriceLevel] = useState(place?.priceLevel ?? 2);
  const [pin, setPin] = useState<LatLng | null>(place ? { lat: place.lat, lng: place.lng } : null);
  const [imageUrl, setImageUrl] = useState(place?.imageUrl ?? '');
  const linkBad = !!imageUrl.trim() && !imageUrl.trim().startsWith('https://');
  return {
    values: { name, address, categories, tags, setting, priceLevel, pin, imageUrl: imageUrl.trim() },
    linkBad,
    identity: (
      <Section>
        <Field label={t('manage.shell.name')} value={name} onChangeText={setName} maxLength={80} />
        <Field label={t('manage.shell.address')} value={address} onChangeText={setAddress} maxLength={200} />
      </Section>
    ),
    rest: (
      <>
        <Section title={t('manage.admin.pin')}>
          <PinField value={pin} onChange={setPin} />
        </Section>
        <Section title={t('manage.shell.categories')}>
          <ChoiceChips options={options('category', CATEGORIES, place?.categories ?? [])} value={categories} onChange={setCategories} />
        </Section>
        <Section title={t('manage.shell.tags')}>
          <ChoiceChips options={options('tag', Object.keys(de.tag), place?.tags ?? [])} value={tags} onChange={setTags} />
        </Section>
        <Section title={t('manage.shell.setting')}>
          <View style={padded}>
            <Segmented options={SETTINGS} value={setting} onChange={setSetting} />
          </View>
        </Section>
        <Section title={t('place.priceLevel')}>
          <View style={padded}>
            <Segmented options={PRICE_LEVELS} value={String(priceLevel)} onChange={(v) => setPriceLevel(Number(v))} />
          </View>
        </Section>
        <Section title={t('manage.shell.image.title')} footer={t('manage.admin.imageHint')}>
          <Field
            label={t('manage.shell.image.link')}
            value={imageUrl}
            onChangeText={setImageUrl}
            placeholder="https://"
            keyboardType="url"
            autoCapitalize="none"
            maxLength={500}
            error={linkBad ? t('manage.shell.image.linkBad') : undefined}
          />
        </Section>
      </>
    ),
  };
}

function Create({ swap }: Pick<PaneProps, 'swap'>) {
  const toast = useToast();
  const organizers = useQuery(api.admin.organizers);
  const house = useQuery(api.adminContent.houseOrganizer, {});
  const createPlace = useMutation(api.adminContent.createPlace);
  const form = useFields();
  const [picked, setPicked] = useState<Id<'organizers'>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const organizerId = picked ?? house ?? undefined;
  const venue = organizers?.find((o) => o._id === organizerId);

  const submit = async () => {
    const { pin, imageUrl, ...values } = form.values;
    if (!organizerId) return setError(t('manage.admin.newNeedsHouse'));
    if (!pin) return setError(t('manage.admin.pinMissing'));
    setBusy(true);
    setError(undefined);
    try {
      const id = await createPlace({ organizerId, ...values, ...pin, imageUrl: imageUrl || undefined });
      haptic.success();
      toast.show(t('manage.admin.placeCreated'));
      swap(id);
    } catch (e) {
      haptic.error();
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <>
      <PlacePreview name={form.values.name || t('manage.shell.name')} image={form.linkBad ? null : form.values.imageUrl || null} noImage={false} categories={form.values.categories} priceLevel={form.values.priceLevel} />
      {form.identity}
      <Section title={t('manage.admin.venue')} footer={t('manage.admin.venueHint')}>
        <View style={[padded, { alignItems: 'flex-start' }]}>
          <MenuPill
            label={venue?.name ?? t('manage.admin.filter.venue')}
            active={!!picked}
            sections={[{ options: (organizers ?? []).map((o) => ({ value: o._id, label: o.name })) }]}
            selected={organizerId ? [organizerId] : []}
            onSelect={(value) => setPicked(value as Id<'organizers'>)}
          />
        </View>
      </Section>
      {form.rest}
      <Submit label={t('manage.admin.createPlace')} onPress={submit} busy={busy} error={error} />
    </>
  );
}

function Edit({ place, done }: { place: Place; done: PaneProps['done'] }) {
  const router = useRouter();
  const toast = useToast();
  const run = useRun();
  const updatePlace = useMutation(api.admin.updatePlace);
  const form = useFields(place);
  const [status, setStatus] = useState(place.status);
  const [imageHidden, setImageHidden] = useState(place.noImage);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async () => {
    const { pin, imageUrl, name, address, ...values } = form.values;
    setBusy(true);
    setError(undefined);
    try {
      await updatePlace({
        placeId: place._id,
        ...values,
        // Sending name or address applies it at once and drops a change that waits for review, so only when edited.
        ...(name !== place.name && { name }),
        ...(address !== place.address && { address }),
        ...(pin && pin),
        status,
        imageUrl: imageUrl || null,
        imageHidden,
      });
      haptic.success();
      toast.show(t('manage.admin.saved'));
      setBusy(false);
      done();
    } catch (e) {
      haptic.error();
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <>
      <PlacePreview name={form.values.name} image={form.values.imageUrl && !form.linkBad ? form.values.imageUrl : place.image} noImage={imageHidden} categories={form.values.categories} priceLevel={form.values.priceLevel} />
      {place.pendingChange ? (
        <ThemedText variant="subhead" tone="secondaryLabel" style={{ paddingHorizontal: space.xs }}>
          {t('manage.shell.pendingChange', place.pendingChange)}
        </ThemedText>
      ) : null}
      {form.identity}
      <Section title={t('manage.admin.filter.status')} footer={t(place.stale ? 'manage.admin.verifiedStale' : 'manage.admin.verifiedAt', { date: formatDate(place.verifiedAt) })}>
        <View style={padded}>
          <Segmented options={STATUSES} value={status} onChange={setStatus} />
        </View>
        <ListRow icon="shield" title={t('manage.admin.stillRight')} onPress={() => run(() => updatePlace({ placeId: place._id, verified: true }), t('manage.admin.verifiedDone'))} />
      </Section>
      {form.rest}
      <Section>
        <SwitchRow label={t('manage.shell.image.hidden')} hint={t('manage.shell.image.hiddenHint')} value={imageHidden} onValueChange={setImageHidden} />
      </Section>
      <Submit label={t('manage.shell.save')} onPress={submit} busy={busy} error={error} />
      <Section title={t('manage.admin.moreSection')}>
        {place.organizerId ? (
          <ListRow icon="store" title={place.organizerName ?? t('manage.admin.venue')} subtitle={t('manage.admin.venueFormHint')} onPress={() => router.push(`/manage/${place.organizerId}/place/${place._id}` as Href)} />
        ) : null}
        <ListRow icon="external" title={t('manage.admin.openPage')} onPress={() => router.push(`/p/${place._id}` as Href)} />
        <ListRow icon="history" title={t('manage.admin.history')} onPress={() => router.push(`/manage/admin/log?target=${place._id}` as Href)} />
      </Section>
    </>
  );
}

/** Admin place form: `id === 'new'` creates (for any venue, the house organizer by default), otherwise every field `admin.updatePlace` takes. */
export function PlacePane({ id, swap, done }: PaneProps) {
  // shortcut: there is no single-place admin query, so the editor reads the list (first 200 places by name);
  // add `adminContent.place` when a city has more places than that.
  const [now] = useState(() => Date.now());
  const places = useQuery(api.adminContent.places, id === 'new' ? 'skip' : { now });
  if (id === 'new') return <Create swap={swap} />;
  if (!places) return <ListSkeleton rows={4} />;
  const place = places.find((p) => p._id === id);
  if (!place) return <Message icon="empty" title={t('common.notFound')} />;
  // Mounted once the place has loaded, so the fields can start from its values.
  return <Edit key={place._id} place={place} done={done} />;
}
