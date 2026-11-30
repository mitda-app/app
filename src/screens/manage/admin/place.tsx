// The page of one place, for admins (docs/tech/ADMIN.md "Rework v4"): its tile with every fact edited in place, then
// what only we set, each saved where it is. Only a new place has a form, and a short one: the rest is filled in as facts.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { TIERS } from '@convex/lib/rank';
import { Button } from '@/components/button';
import { ChoiceChips, Field, ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import type { LatLng } from '@/components/pin-picker';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate } from '@/utils/format';
import { PLACE_PRESETS } from '@/utils/presets';

import { AddressField } from '../address-field';
import { HypeSection } from '../content/rank';
import { PlaceTile } from '../facts/place';
import { gapLabel } from '../gaps';
import { LinksSection } from '../links';
import { Actions, NotFound, PageSkeleton, SegmentedRow } from '../page';
import { useRowAction } from './actions';
import { AdminScreen, dots, Submit, VenueFilter, type PaneProps } from './panes';
import { EntrancesSection, PinField, type Entrance } from './pin';

type Place = NonNullable<FunctionReturnType<typeof api.adminContent.place>>;

const TIER_OPTIONS = TIERS.map((value) => ({ value, label: t(`manage.admin.tier.${value}`) }));
const PRESETS = Object.keys(PLACE_PRESETS).map((value) => ({ value, label: t(`manage.shell.preset.${value}`) }));
const padded = { padding: space.lg } as const;

/** A new place: name, address (a picked suggestion sets the pin), pin, kind and whose it is. Everything else is a fact on its page. */
function Create({ swap }: Pick<PaneProps, 'swap'>) {
  const { venue } = useLocalSearchParams<{ venue?: string }>();
  const organizers = useQuery(api.admin.organizers);
  const { slug } = useCity();
  const house = useQuery(api.adminContent.houseOrganizer, { citySlug: slug });
  const createPlace = useMutation(api.adminContent.createPlace);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [pin, setPin] = useState<LatLng | null>(null);
  const [kind, setKind] = useState<string>();
  // From a venue's page (`?venue=`) the place is that venue's; otherwise the editorial's until one is picked.
  const [picked, setPicked] = useState(venue as Id<'organizers'> | undefined);
  const { busy, error, run, fail } = useRun();
  const organizerId = picked ?? house ?? undefined;

  const submit = () => {
    if (!organizerId) return fail(t('manage.admin.newNeedsHouse'));
    if (!pin) return fail(t('manage.admin.pinMissing'));
    const preset = kind ? PLACE_PRESETS[kind] : undefined;
    run(
      () => createPlace({ organizerId, name, address, ...pin, categories: [...(preset?.categories ?? [])], tags: preset?.tags && [...preset.tags], setting: preset?.setting, priceLevel: preset?.priceLevel }),
      (id) => {
        swap(id);
        return t('manage.admin.placeCreated');
      },
    );
  };

  return (
    <>
      <Section>
        <Field label={t('manage.shell.name')} value={name} onChangeText={setName} maxLength={80} />
        <AddressField label={t('manage.shell.address')} value={address} onChangeText={setAddress} onPick={(at) => at && setPin(at)} />
      </Section>
      <Section title={t('manage.admin.pin')}>
        <PinField value={pin} onChange={setPin} address={address} />
      </Section>
      <Section title={t('manage.venues.place.kind')}>
        <ChoiceChips single options={PRESETS} value={kind ? [kind] : []} onChange={([key]) => setKind(key)} />
      </Section>
      <Section title={t('manage.admin.venue')} footer={t('manage.admin.venueHint')}>
        <View style={[padded, { alignItems: 'flex-start' }]}>
          <VenueFilter organizers={organizers} value={organizerId} active={!!picked} onChange={setPicked} />
        </View>
      </Section>
      <Submit label={t('manage.admin.createPlace')} onPress={submit} busy={busy} error={error}>
        <ThemedText variant="caption" tone="secondaryLabel">
          {t('manage.venues.place.createHint')}
        </ThemedText>
      </Submit>
    </>
  );
}

/**
 * Visible or hidden, and "Stimmt noch", under the tile's cells. `dirty`: an editor holds unsaved changes, so the place
 * is not published as it stands on screen (contract rule 6). Publishing with gaps names them first, and never blocks.
 */
function Visibility({ place, dirty }: { place: Place; dirty: boolean }) {
  const act = useRowAction();
  const updatePlace = useMutation(api.admin.updatePlace);
  const published = place.status === 'published';
  const gaps = place.gaps.map(gapLabel).join(' · ');
  const set = (status: Place['status'], done: string) => () => void act(() => updatePlace({ placeId: place._id, status }), done);
  const publish = set('published', t('manage.venues.published'));
  return (
    <View style={{ gap: space.sm }}>
      <ThemedText variant="subhead" tone="secondaryLabel">
        {dots(t(published ? 'manage.venues.place.isVisible' : 'manage.venues.place.isHidden'), t(place.stale ? 'manage.admin.verifiedStale' : 'manage.admin.verifiedAt', { date: formatDate(place.verifiedAt) }))}
      </ThemedText>
      <StatusLine text={dirty ? t('manage.venues.place.saveFirst') : undefined} />
      <Actions>
        {published ? (
          <Button
            variant="tonal"
            icon="eyeOff"
            label={t('manage.venues.place.hide')}
            disabled={dirty}
            onPress={() =>
              confirm({ title: t('manage.venues.place.hideTitle', { name: place.name }), body: t('manage.venues.place.hideBody'), action: t('manage.venues.place.hide'), destructive: false, onConfirm: set('hidden', t('manage.venues.place.hiddenDone')) })
            }
          />
        ) : (
          <Button
            variant="tonal"
            icon="eye"
            label={t('manage.venues.place.publish')}
            disabled={dirty}
            onPress={() =>
              gaps
                ? confirm({ title: t('manage.venues.publishTitle', { name: place.name }), body: t('manage.admin.publishWithGaps', { list: gaps }), action: t('manage.venues.place.publish'), destructive: false, onConfirm: publish })
                : publish()
            }
          />
        )}
        <Button variant="tonal" icon="shield" label={t('manage.admin.stillRight')} onPress={() => void act(() => updatePlace({ placeId: place._id, verified: true }), t('manage.admin.verifiedDone'))} />
      </Actions>
    </View>
  );
}

/** A big site's reach and its ways in, saved together and on their own: the entrances are checked against the reach. */
function Site({ place }: { place: Place }) {
  const updatePlace = useMutation(api.admin.updatePlace);
  const { busy, error, run } = useRun();
  const stored = { radius: place.radiusM ? String(place.radiusM) : '', entrances: place.entrances.map((e) => ({ name: e.name ?? '', lat: e.lat, lng: e.lng })) };
  // Digits only, so empty is 0, a point. Too big is the server's to refuse (`bad radius`).
  const [radius, setRadius] = useState(stored.radius);
  const [entrances, setEntrances] = useState<Entrance[]>(() => stored.entrances.map((e, i) => ({ ...e, key: i + 1 })));
  const value = entrances.map(({ name, lat, lng }) => ({ name, lat, lng }));
  const dirty = radius !== stored.radius || JSON.stringify(value) !== JSON.stringify(stored.entrances);
  const radiusM = Number(radius);
  return (
    <>
      <Section title={t('manage.venues.place.siteTitle')} footer={t('manage.admin.siteHint')}>
        <Field label={t('manage.admin.siteRadius')} value={radius} onChangeText={(text) => setRadius(text.replace(/\D/g, ''))} placeholder="0" keyboardType="number-pad" maxLength={4} />
      </Section>
      <EntrancesSection pin={{ lat: place.lat, lng: place.lng }} radiusM={radiusM} value={entrances} onChange={setEntrances} />
      {dirty ? (
        <Appear>
          {/* Both always go along: 0 and [] make the place a point without entrances again. */}
          <Submit variant="tonal" label={t('manage.shell.save')} busy={busy} error={error} onPress={() => run(() => updatePlace({ placeId: place._id, radiusM, entrances: value }), t('manage.venues.place.siteSaved'))} />
        </Appear>
      ) : null}
    </>
  );
}

function PlacePage({ place }: { place: Place }) {
  const router = useRouter();
  const act = useRowAction();
  const updatePlace = useMutation(api.admin.updatePlace);
  const go = (path: string) => () => router.push(path as Href);
  const org = place.organizerId;
  return (
    <>
      <PlaceTile placeId={place._id}>{({ dirty }) => <Visibility place={place} dirty={dirty} />}</PlaceTile>
      <Site place={place} />
      {/* A single choice saves on the tap. */}
      <Section title={t('manage.admin.tier.title')} footer={t('manage.admin.tier.hint')}>
        <SegmentedRow options={TIER_OPTIONS} value={place.tier} onChange={(tier) => void act(() => updatePlace({ placeId: place._id, tier }), t('manage.venues.place.tierSaved'))} />
      </Section>
      <HypeSection
        computed={place.hype}
        value={place.hypeOverride ?? 'auto'}
        onChange={(hype) => void act(() => updatePlace({ placeId: place._id, hypeOverride: hype === 'auto' ? null : hype }), t('manage.venues.place.hypeSaved'))}
      />
      <LinksSection placeId={place._id} />
      <Section>
        {org ? <ListRow icon="add" title={t('manage.admin.eventHere')} onPress={go(`/manage/${org}/event/new?place=${place._id}`)} /> : null}
        {org ? <ListRow icon="store" title={t('manage.venues.place.venue')} subtitle={place.organizerName ?? undefined} onPress={go(`/manage/admin/organizer/${org}`)} /> : null}
        <ListRow icon="external" title={t('manage.venues.place.guestPage')} onPress={go(`/p/${place._id}`)} />
        <ListRow icon="history" title={t('manage.admin.history')} onPress={go(`/manage/admin/log?target=${place._id}`)} />
      </Section>
    </>
  );
}

/** A place as a pane or a pushed page: `id === 'new'` is the short create form, otherwise the place's page. */
export function PlacePane({ id, swap, done }: PaneProps) {
  const [now] = useState(() => Date.now());
  const place = useQuery(api.adminContent.place, id === 'new' ? 'skip' : { placeId: id, now });
  if (id === 'new') return <Create swap={swap} />;
  if (place === undefined) return <PageSkeleton />;
  if (!place) return <NotFound back={t('manage.shell.notice.back')} onBack={() => done(true)} />;
  // Mounted once the place has loaded, so the site's fields start from its values.
  return <PlacePage key={place._id} place={place} />;
}

/** /manage/admin/place/<id|new>: the page of any place, also one without a venue. */
export function AdminPlace({ id }: { id: string }) {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/manage/admin/organizers' as Href));
  return (
    <AdminScreen title={t(id === 'new' ? 'manage.admin.newPlace' : 'manage.venues.place.title')} section="organizers">
      <PlacePane key={id} id={id} swap={(next) => router.replace(`/manage/admin/place/${next}` as Href)} done={back} />
    </AdminScreen>
  );
}
