import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { TIERS } from '@convex/lib/rank';
import { ChoiceChips, Field, ListRow, Section, SwitchRow } from '@/components/form';
import { MenuPill } from '@/components/menu-pill';
import type { LatLng } from '@/components/pin-picker';
import { PlacePreview } from '@/components/preview';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { de } from '@/i18n/de';
import { formatDate } from '@/utils/format';

import { HypeSection } from '../content/rank';
import { LinksSection } from '../links';
import { ListSkeleton, NotFound } from '../page';
import { CATEGORIES, options, PRICE_LEVELS, SETTINGS } from '../place';
import { useRowAction } from './actions';
import { Submit, type PaneProps } from './panes';
import { EntrancesSection, PinField, type Entrance } from './pin';

type Place = FunctionReturnType<typeof api.adminContent.places>[number];

const TIER_OPTIONS = TIERS.map((value) => ({ value, label: t(`manage.admin.tier.${value}`) }));
const STATUSES = (['published', 'hidden'] as const).map((value) => ({ value, label: t(`manage.admin.status.${value}`) }));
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
  // A big site's reach in metres: digits only, so empty is 0, a point. Too big is the server's to refuse (`bad radius`).
  const [radius, setRadius] = useState(place?.radiusM ? String(place.radiusM) : '');
  const [entrances, setEntrances] = useState<Entrance[]>(() => (place?.entrances ?? []).map((e, i) => ({ key: i + 1, name: e.name ?? '', lat: e.lat, lng: e.lng })));
  const radiusM = Number(radius);
  const [imageUrl, setImageUrl] = useState(place?.imageUrl ?? '');
  const linkBad = !!imageUrl.trim() && !imageUrl.trim().startsWith('https://');
  return {
    // Both always go along: 0 and [] make an edited place a point without entrances again.
    values: { name, address, categories, tags, setting, priceLevel, pin, radiusM, entrances: entrances.map(({ name, lat, lng }) => ({ name, lat, lng })), imageUrl: imageUrl.trim() },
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
          <PinField value={pin} onChange={setPin} radiusM={radiusM} />
        </Section>
        <Section title={t('manage.admin.site')} footer={t('manage.admin.siteHint')}>
          <Field label={t('manage.admin.siteRadius')} value={radius} onChangeText={(text) => setRadius(text.replace(/\D/g, ''))} placeholder="0" keyboardType="number-pad" maxLength={4} />
        </Section>
        <EntrancesSection pin={pin} radiusM={radiusM} value={entrances} onChange={setEntrances} />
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
  const organizers = useQuery(api.admin.organizers);
  const { slug } = useCity();
  const house = useQuery(api.adminContent.houseOrganizer, { citySlug: slug });
  const createPlace = useMutation(api.adminContent.createPlace);
  const form = useFields();
  const [picked, setPicked] = useState<Id<'organizers'>>();
  const { busy, error, run, fail } = useRun();
  const organizerId = picked ?? house ?? undefined;
  const venue = organizers?.find((o) => o._id === organizerId);

  const submit = () => {
    const { pin, imageUrl, ...values } = form.values;
    if (!organizerId) return fail(t('manage.admin.newNeedsHouse'));
    if (!pin) return fail(t('manage.admin.pinMissing'));
    run(
      () => createPlace({ organizerId, ...values, ...pin, imageUrl: imageUrl || undefined }),
      (id) => {
        swap(id);
        return t('manage.admin.placeCreated');
      },
    );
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
  const act = useRowAction();
  const updatePlace = useMutation(api.admin.updatePlace);
  const form = useFields(place);
  const [status, setStatus] = useState(place.status);
  const [tier, setTier] = useState(place.tier);
  const [hype, setHype] = useState(place.hypeOverride ?? ('auto' as const));
  const [imageHidden, setImageHidden] = useState(place.noImage);
  const { busy, error, run } = useRun();

  const submit = async () => {
    const { pin, imageUrl, name, address, ...values } = form.values;
    const saved = await run(
      () =>
        updatePlace({
          placeId: place._id,
          ...values,
          // Sending name or address applies it at once and drops a change that waits for review, so only when edited.
          ...(name !== place.name && { name }),
          ...(address !== place.address && { address }),
          ...(pin && pin),
          status,
          tier,
          hypeOverride: hype === 'auto' ? null : hype,
          imageUrl: imageUrl || null,
          imageHidden,
        }),
      t('manage.admin.saved'),
    );
    if (saved) done();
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
        <ListRow icon="shield" title={t('manage.admin.stillRight')} onPress={() => act(() => updatePlace({ placeId: place._id, verified: true }), t('manage.admin.verifiedDone'))} />
      </Section>
      <Section title={t('manage.admin.tier.title')} footer={t('manage.admin.tier.hint')}>
        <View style={padded}>
          <Segmented options={TIER_OPTIONS} value={tier} onChange={setTier} />
        </View>
      </Section>
      <HypeSection computed={place.hype} value={hype} onChange={setHype} />
      {form.rest}
      <Section>
        <SwitchRow label={t('manage.shell.image.hidden')} hint={t('manage.shell.image.hiddenHint')} value={imageHidden} onValueChange={setImageHidden} />
      </Section>
      <Submit label={t('manage.shell.save')} onPress={submit} busy={busy} error={error} />
      <LinksSection placeId={place._id} />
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
  if (!place) return <NotFound back={t('manage.shell.notice.back')} onBack={() => done(true)} />;
  // Mounted once the place has loaded, so the fields can start from its values.
  return <Edit key={place._id} place={place} done={done} />;
}
