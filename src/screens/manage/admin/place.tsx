import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { TIERS } from '@convex/lib/rank';
import { Field, ListRow, Section, SwitchRow } from '@/components/form';
import { Appear } from '@/components/motion';
import type { LatLng } from '@/components/pin-picker';
import { PlacePreview } from '@/components/preview';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { formatDate } from '@/utils/format';

import { HypeSection } from '../content/rank';
import { gapLabel } from '../gaps';
import { imageArgs, imageOf, ImageSection, isImageLink, type ImageState } from '../image';
import { AddressField } from '../address-field';
import { useHours } from '../hours';
import { LinksSection } from '../links';
import { InfoCard, ListSkeleton, NotFound, SegmentedRow } from '../page';
import { usePlaceFields } from '../place';
import { useRowAction } from './actions';
import { Submit, VenueFilter, type PaneProps } from './panes';
import { EntrancesSection, PinField, type Entrance } from './pin';

type Place = NonNullable<FunctionReturnType<typeof api.adminContent.place>>;

const TIER_OPTIONS = TIERS.map((value) => ({ value, label: t(`manage.admin.tier.${value}`) }));
const STATUSES = (['published', 'hidden'] as const).map((value) => ({ value, label: t(`manage.admin.status.${value}`) }));
const padded = { padding: space.lg } as const;

/** The fields both forms share. */
function useFields(place?: Place) {
  const [name, setName] = useState(place?.name ?? '');
  const [address, setAddress] = useState(place?.address ?? '');
  const fields = usePlaceFields(place);
  const [pin, setPin] = useState<LatLng | null>(place ? { lat: place.lat, lng: place.lng } : null);
  // A big site's reach in metres: digits only, so empty is 0, a point. Too big is the server's to refuse (`bad radius`).
  const [radius, setRadius] = useState(place?.radiusM ? String(place.radiusM) : '');
  const [entrances, setEntrances] = useState<Entrance[]>(() => (place?.entrances ?? []).map((e, i) => ({ key: i + 1, name: e.name ?? '', lat: e.lat, lng: e.lng })));
  const radiusM = Number(radius);
  const [imageUrl, setImageUrl] = useState(place?.imageUrl ?? '');
  const linkBad = !!imageUrl.trim() && !isImageLink(imageUrl.trim());
  return {
    // Both always go along: 0 and [] make an edited place a point without entrances again.
    values: { name, address, ...fields.values, pin, radiusM, entrances: entrances.map(({ name, lat, lng }) => ({ name, lat, lng })), imageUrl: imageUrl.trim() },
    linkBad,
    identity: (
      <Section>
        <Field label={t('manage.shell.name')} value={name} onChangeText={setName} maxLength={80} />
        {/* Picking a suggestion also sets the pin: no separate trip to the map for a new place. */}
        <AddressField label={t('manage.shell.address')} value={address} onChangeText={setAddress} onPick={(at) => at && setPin(at)} />
      </Section>
    ),
    rest: (
      <>
        <Section title={t('manage.admin.pin')}>
          <PinField value={pin} onChange={setPin} radiusM={radiusM} address={address} />
        </Section>
        <Section title={t('manage.admin.site')} footer={t('manage.admin.siteHint')}>
          <Field label={t('manage.admin.siteRadius')} value={radius} onChangeText={(text) => setRadius(text.replace(/\D/g, ''))} placeholder="0" keyboardType="number-pad" maxLength={4} />
        </Section>
        <EntrancesSection pin={pin} radiusM={radiusM} value={entrances} onChange={setEntrances} />
        {fields.what}
        {fields.kind}
      </>
    ),
    /** The picture as a link only: a place without a venue has nowhere to upload to. */
    link: (
      <>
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
          <VenueFilter organizers={organizers} value={organizerId} active={!!picked} onChange={setPicked} />
        </View>
      </Section>
      {form.rest}
      {form.link}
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
  const [imageHidden, setImageHidden] = useState(place.imageHidden);
  // With a venue the picture group is the venue form's (upload, link, switch); without one, a link only.
  const org = place.organizerId;
  const [image, setImage] = useState(() => imageOf(place));
  const patchImage = (patch: Partial<ImageState>) => setImage((prev) => ({ ...prev, ...patch }));
  const hours = useHours(place.hours);
  const { busy, error, run, fail } = useRun();
  const gaps = place.gaps.map(gapLabel).join(' · ');
  const venueForm = place.organizerId ? () => router.push(`/manage/${place.organizerId}/place/${place._id}` as Href) : undefined;
  // A notice, never a block: the admin may publish a thin profile on purpose.
  const publishing = status === 'published' && place.status === 'hidden';

  const submit = async () => {
    const { pin, imageUrl, name, address, ...values } = form.values;
    if (image.uploading) return fail(t('manage.shell.image.wait'));
    if (hours.bad) return fail(t('hours.formError'));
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
          ...(org ? { image: imageArgs(image) } : { imageUrl: imageUrl || null, imageHidden }),
          hours: hours.value,
        }),
      t('manage.admin.saved'),
    );
    if (saved) done();
  };

  return (
    <>
      <PlacePreview
        name={form.values.name}
        image={org ? (image.preview ?? (isImageLink(image.imageUrl.trim()) ? image.imageUrl.trim() : place.image)) : form.values.imageUrl && !form.linkBad ? form.values.imageUrl : place.image}
        noImage={org ? image.imageHidden : imageHidden} categories={form.values.categories} priceLevel={form.values.priceLevel} />
      {place.pendingChange ? (
        <ThemedText variant="subhead" tone="secondaryLabel" style={{ paddingHorizontal: space.xs }}>
          {t('manage.shell.pendingChange', place.pendingChange)}
        </ThemedText>
      ) : null}
      {gaps ? (
        <Appear>
          <InfoCard
            icon="warning"
            title={t('manage.admin.gapsTitle')}
            body={gaps}
            hint={t(venueForm && !place.isHouse ? 'manage.admin.gapsVenueHint' : 'manage.admin.gapsHere')}
          />
        </Appear>
      ) : null}
      {form.identity}
      <Section
        title={t('manage.admin.filter.status')}
        footer={
          publishing && gaps
            ? t('manage.admin.publishWithGaps', { list: gaps })
            : t(place.stale ? 'manage.admin.verifiedStale' : 'manage.admin.verifiedAt', { date: formatDate(place.verifiedAt) })
        }>
        <SegmentedRow options={STATUSES} value={status} onChange={setStatus} />
        <ListRow icon="shield" title={t('manage.admin.stillRight')} onPress={() => act(() => updatePlace({ placeId: place._id, verified: true }), t('manage.admin.verifiedDone'))} />
      </Section>
      <Section title={t('manage.admin.tier.title')} footer={t('manage.admin.tier.hint')}>
        <SegmentedRow options={TIER_OPTIONS} value={tier} onChange={setTier} />
      </Section>
      <HypeSection computed={place.hype} value={hype} onChange={setHype} />
      {hours.section}
      {form.rest}
      {org ? (
        <ImageSection org={org} image={image} set={patchImage} />
      ) : (
        <>
          {form.link}
          <Section>
            <SwitchRow label={t('manage.shell.image.hidden')} hint={t('manage.shell.image.hiddenHint')} value={imageHidden} onValueChange={setImageHidden} />
          </Section>
        </>
      )}
      <Submit label={t('manage.shell.save')} onPress={submit} busy={busy} error={error} />
      <LinksSection placeId={place._id} />
      <Section title={t('manage.admin.moreSection')}>
        {/* A → B: what happens here, and the venue behind it. */}
        {org ? <ListRow icon="add" title={t('manage.admin.eventHere')} onPress={() => router.push(`/manage/${org}/event/new?place=${place._id}` as Href)} /> : null}
        {org ? <ListRow icon="store" title={place.organizerName ?? t('manage.admin.venue')} subtitle={t('manage.admin.venueFormHint')} onPress={() => router.push(`/manage/admin/organizer/${org}` as Href)} /> : null}
        {venueForm ? <ListRow icon="edit" title={t('manage.admin.asVenue')} subtitle={t('manage.admin.asVenueHint')} onPress={venueForm} /> : null}
        <ListRow icon="external" title={t('manage.admin.openPage')} onPress={() => router.push(`/p/${place._id}` as Href)} />
        <ListRow icon="history" title={t('manage.admin.history')} onPress={() => router.push(`/manage/admin/log?target=${place._id}` as Href)} />
      </Section>
    </>
  );
}

/** Admin place form: `id === 'new'` creates (for any venue, the house organizer by default), otherwise every field `admin.updatePlace` takes. */
export function PlacePane({ id, swap, done }: PaneProps) {
  const [now] = useState(() => Date.now());
  const place = useQuery(api.adminContent.place, id === 'new' ? 'skip' : { placeId: id, now });
  if (id === 'new') return <Create swap={swap} />;
  if (place === undefined) return <ListSkeleton rows={4} />;
  if (!place) return <NotFound back={t('manage.shell.notice.back')} onBack={() => done(true)} />;
  // Mounted once the place has loaded, so the fields can start from its values.
  return <Edit key={place._id} place={place} done={done} />;
}
