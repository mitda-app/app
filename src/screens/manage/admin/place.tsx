// The page of one place, for admins (docs/tech/ADMIN.md "Rework v4"): its tile with its facts, then what only we set as
// cells that say what is stored. The page has no fields: a tap on a cell opens a choice in a sheet, an ask, or (the
// site's size and entrances, which is a map) its own page. Only a new place has a form, and a short one.
import { useAction, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Prefill } from '@convex/maps';
import type { Id } from '@convex/_generated/dataModel';
import { OVERRIDES, type HypeOverride } from '@convex/lib/hype';
import { TIERS } from '@convex/lib/rank';
import { MIN } from '@convex/lib/time';
import { Button } from '@/components/button';
import { CampaignLogo } from '@/components/campaign';
import { ChoiceChips, Field, ListRow, Section, useLeaveGuard } from '@/components/form';
import type { LatLng } from '@/components/pin-picker';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { StatusLine } from '@/components/status-line';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { useRowAction } from '@/hooks/use-row-action';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { confirm } from '@/utils/confirm';
import { formatDate } from '@/utils/format';
import { PLACE_PRESETS } from '@/utils/presets';

import { AddressField } from '../address-field';
import { BinButton } from '../bin';
import { PlaceTile } from '../facts/place';
import { gapLabel } from '../gaps';
import { LinksSection } from '../links';
import { Block, NotFound, PageSkeleton } from '../page';
import { EntrancesSection, PinField, useLocate, type Entrance } from '../pin';
import { Fact, Facts } from '../tile';
import { AdminScreen, DetailTitle, dots, Submit, VenueFilter, type PaneProps } from './panes';
import { TipSection } from './tip';
import { AccountSheet } from './venues/assign';

type Place = NonNullable<FunctionReturnType<typeof api.adminContent.place>>;

const tierOptions = () => TIERS.map((value) => ({ value, label: t(`manage.admin.tier.${value}`) }));
const hypeOptions = () => (['auto', ...OVERRIDES] as const).map((value) => ({ value, label: t(`manage.admin.hype.${value}`) }));
const sitePath = (id: string) => `/manage/admin/place-site/${id}`;
const presets = () => Object.keys(PLACE_PRESETS).map((value) => ({ value, label: t(`manage.shell.preset.${value}`) }));
const padded = { padding: space.lg } as const;

/** The kind chip for a category read from Maps or a website ('bar' → bar): the preset that starts with it. */
const presetFor = (category: string | undefined) => Object.keys(PLACE_PRESETS).find((k) => PLACE_PRESETS[k].categories[0] === category);

/**
 * A new place: name, address (a picked suggestion sets the pin), pin, kind and whose it is. Everything else is a fact on its page.
 * "Automatisch ausfüllen" fills the form from a Maps link, a name or the website; what it read beyond the form comes along on create.
 */
function Create({ swap }: Pick<PaneProps, 'swap'>) {
  const { venue } = useLocalSearchParams<{ venue?: string }>();
  const organizers = useQuery(api.admin.organizers);
  const { slug, city } = useCity();
  const prefill = useAction(api.maps.prefill);
  const filling = useRun();
  const [source, setSource] = useState('');
  const [found, setFound] = useState<Prefill['spot']>();
  const { find } = useLocate(undefined);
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

  const fill = () =>
    filling.run(
      async () => {
        const r = await prefill({ text: source, near: { lat: city?.lat ?? 0, lng: city?.lng ?? 0 }, city: city?.name ?? '' });
        // A website gives no pin: the address's, as "Pin auf die Adresse" finds it.
        const at = r.lat !== undefined && r.lng !== undefined ? { lat: r.lat, lng: r.lng } : r.address ? await find(r.address) : null;
        return { ...r, at };
      },
      (r) => {
        if (r.name) setName(r.name);
        if (r.address) setAddress(r.address);
        if (r.at) setPin(r.at);
        if (presetFor(r.category)) setKind(presetFor(r.category));
        setFound(r.spot);
        return t('manage.admin.prefillDone');
      },
    );

  const submit = () => {
    if (!organizerId) return fail(t('manage.admin.newNeedsHouse'));
    if (!pin) return fail(t('manage.admin.pinMissing'));
    const preset = kind ? PLACE_PRESETS[kind] : undefined;
    run(
      () =>
        createPlace({ organizerId, name, address, ...pin, categories: [...(preset?.categories ?? [])], tags: preset?.tags && [...preset.tags], setting: preset?.setting, priceLevel: preset?.priceLevel, spot: found }),
      (id) => {
        swap(id);
        return t('manage.admin.placeCreated');
      },
    );
  };

  return (
    <>
      <Section footer={t('manage.admin.prefillHint')}>
        <Field label={t('manage.admin.prefill')} value={source} onChangeText={setSource} placeholder={t('manage.admin.prefillPlaceholder')} autoCapitalize="none" keyboardType="url" maxLength={500} onSubmit={fill} />
        <View style={[padded, { paddingTop: 0, gap: space.sm, alignItems: 'flex-start' }]}>
          <StatusLine text={filling.error} error />
          <Button variant="tonal" icon="drop" label={t('manage.admin.prefillAction')} busy={filling.busy} disabled={source.trim().length < 2} onPress={fill} />
        </View>
      </Section>
      <Section>
        <Field label={t('manage.shell.name')} value={name} onChangeText={setName} maxLength={80} />
        <AddressField label={t('manage.shell.address')} value={address} onChangeText={setAddress} onPick={(at) => at && setPin(at)} />
      </Section>
      <Section title={t('manage.admin.pin')}>
        <PinField value={pin} onChange={setPin} address={address} />
      </Section>
      <Section title={t('manage.venues.place.kind')}>
        <ChoiceChips single options={presets()} value={kind ? [kind] : []} onChange={([key]) => setKind(key)} />
      </Section>
      <Section title={t('manage.admin.venue')} footer={t('manage.admin.venueHint')}>
        <View style={[padded, { alignItems: 'flex-start' }]}>
          <VenueFilter organizers={organizers} value={organizerId} active={!!picked} onChange={setPicked} />
        </View>
      </Section>
      <Submit label={t('manage.admin.createPlace')} onPress={submit} busy={busy} error={error} note={t('manage.venues.place.createHint')} />
    </>
  );
}

/** One choice in a sheet: a tap on another option saves it and closes. `hint`: what the choice means, as fine print. */
function ChoiceSheet<T extends string>({ title, hint, options, value, onPick, onClose }: { title: string; hint: string; options: readonly { value: T; label: string }[]; value: T; onPick: (value: T) => void; onClose: () => void }) {
  return (
    <RouteSheet onClose={onClose}>
      <Sheet title={title} footnote={hint}>
        <Section>
          <ChoiceChips
            single
            options={options}
            value={[value]}
            onChange={([next]) => {
              onClose();
              if (next !== value) onPick(next);
            }}
          />
        </Section>
      </Sheet>
    </RouteSheet>
  );
}

/**
 * What only we set, as cells under the place's facts: visible or hidden, when it was last checked, the site's size, the
 * ranking and the forced label. Each says what is stored; a tap asks (visible, "Stimmt noch"), opens a choice in a sheet
 * or the site's page. Publishing with gaps names them first, and never blocks.
 */
function Ours({ place }: { place: Place }) {
  const router = useRouter();
  const act = useRowAction();
  const updatePlace = useMutation(api.admin.updatePlace);
  const [choosing, setChoosing] = useState<'tier' | 'hype' | 'account'>();
  const close = () => setChoosing(undefined);
  const published = place.status === 'published';
  const gaps = place.gaps.map(gapLabel).join(' · ');
  const set = (status: Place['status'], done: string) => () => void act(() => updatePlace({ placeId: place._id, status }), done);
  const visibility = () =>
    published
      ? confirm({ title: t('manage.venues.place.hideTitle', { name: place.name }), body: t('manage.venues.place.hideBody'), action: t('manage.venues.place.hide'), destructive: false, onConfirm: set('hidden', t('manage.venues.place.hiddenDone')) })
      : confirm({
          title: t('manage.venues.publishTitle', { name: place.name }),
          body: gaps ? t('manage.admin.publishWithGaps', { list: gaps }) : t('manage.venues.publishBody', { address: place.address }),
          action: t('manage.venues.place.publish'),
          destructive: false,
          onConfirm: set('published', t('manage.venues.published')),
        });
  const check = () =>
    confirm({
      title: t('manage.venues.place.checkTitle', { name: place.name }),
      body: t('manage.venues.place.checkBody'),
      action: t('manage.admin.stillRight'),
      destructive: false,
      onConfirm: () => void act(() => updatePlace({ placeId: place._id, verified: true }), t('manage.admin.verifiedDone')),
    });
  const hype = place.hypeOverride ?? 'auto';
  return (
    <Block title={t('manage.venues.place.ours')}>
      <Facts>
        <Fact
          wide
          label={t('manage.venues.venue')}
          value={place.organizerId && !place.isHouse ? (place.organizerName ?? t('manage.admin.unknown')) : t('manage.venues.assign.nobody')}
          state={place.organizerId && !place.isHouse ? 'ok' : 'missing'}
          onPress={() => setChoosing('account')}
        />
        <Fact
          label={t('manage.venues.place.visibility')}
          value={t(published ? 'manage.venues.place.visible' : 'manage.venues.place.hidden')}
          state={published ? 'ok' : 'missing'}
          onPress={visibility}
        />
        <Fact label={t('manage.venues.place.checked')} value={formatDate(place.verifiedAt)} state={place.stale ? 'waiting' : 'ok'} origin={place.stale ? t('manage.venues.place.stale') : undefined} onPress={check} />
        <Fact
          label={t('manage.venues.place.siteTitle')}
          value={place.radiusM ? dots(t('manage.venues.place.siteRadius', { m: place.radiusM }), t('manage.venues.place.siteEntrances', { count: place.entrances.length })) : t('manage.venues.place.sitePoint')}
          onPress={() => router.push(sitePath(place._id) as Href)}
        />
        <Fact label={t('manage.admin.tier.title')} value={t(`manage.admin.tier.${place.tier}`)} onPress={() => setChoosing('tier')} />
        <Fact
          label={t('manage.admin.hype.title')}
          value={t(`manage.admin.hype.${hype}`)}
          origin={hype === 'auto' ? t(`manage.admin.hype.${place.hype ?? 'none'}`) : undefined}
          onPress={() => setChoosing('hype')}
        />
      </Facts>
      {choosing === 'account' ? <AccountSheet place={place} onClose={close} /> : null}
      {choosing === 'tier' ? (
        <ChoiceSheet
          title={t('manage.admin.tier.title')}
          hint={t('manage.admin.tier.hint')}
          options={tierOptions()}
          value={place.tier}
          onPick={(tier) => void act(() => updatePlace({ placeId: place._id, tier }), t('manage.venues.place.tierSaved'))}
          onClose={close}
        />
      ) : null}
      {choosing === 'hype' ? (
        <ChoiceSheet<HypeOverride | 'auto'>
          title={t('manage.admin.hype.title')}
          hint={t('manage.admin.hype.hint', { now: t(`manage.admin.hype.${place.hype ?? 'none'}`) })}
          options={hypeOptions()}
          value={hype}
          onPick={(next) => void act(() => updatePlace({ placeId: place._id, hypeOverride: next === 'auto' ? null : next }), t('manage.venues.place.hypeSaved'))}
          onClose={close}
        />
      ) : null}
    </Block>
  );
}

/** A big site's reach and its ways in, saved together: the entrances are checked against the reach. The body of its own page. */
function Site({ place, onDone }: { place: Place; onDone: () => void }) {
  const updatePlace = useMutation(api.admin.updatePlace);
  const { busy, error, run } = useRun();
  const stored = { radius: place.radiusM ? String(place.radiusM) : '', entrances: place.entrances.map((e) => ({ name: e.name ?? '', lat: e.lat, lng: e.lng })) };
  // Digits only, so empty is 0, a point. Too big is the server's to refuse (`bad radius`).
  const [radius, setRadius] = useState(stored.radius);
  const [entrances, setEntrances] = useState<Entrance[]>(() => stored.entrances.map((e, i) => ({ ...e, key: i + 1 })));
  const value = entrances.map(({ name, lat, lng }) => ({ name, lat, lng }));
  const dirty = radius !== stored.radius || JSON.stringify(value) !== JSON.stringify(stored.entrances);
  const allow = useLeaveGuard(dirty);
  const radiusM = Number(radius);
  const save = async () => {
    // Both always go along: 0 and [] make the place a point without entrances again.
    if (!(await run(() => updatePlace({ placeId: place._id, radiusM, entrances: value }), t('manage.venues.place.siteSaved')))) return;
    allow();
    onDone();
  };
  return (
    <>
      <DetailTitle>{place.name}</DetailTitle>
      <Section footer={t('manage.admin.siteHint')}>
        <Field label={t('manage.admin.siteRadius')} value={radius} onChangeText={(text) => setRadius(text.replace(/\D/g, ''))} placeholder="0" keyboardType="number-pad" maxLength={4} />
      </Section>
      <EntrancesSection pin={{ lat: place.lat, lng: place.lng }} radiusM={radiusM} value={entrances} onChange={setEntrances} />
      <Submit label={t('common.save')} busy={busy} disabled={!dirty} error={error} onPress={save} />
    </>
  );
}

/**
 * The brands' campaigns this place is in, and the ones we can add it to ourselves (docs/tech/CAMPAIGNS.md): a tap asks,
 * then the campaign's deal is live here. Nothing while we run no campaign.
 */
function Campaigns({ place }: { place: Place }) {
  const router = useRouter();
  const act = useRowAction();
  const [now] = useState(() => Date.now());
  const add = useMutation(api.campaigns.adminJoin);
  const list = useQuery(api.campaigns.forPlace, { placeId: place._id, now });
  if (!list?.length) return null;
  return (
    <Section title={t('campaign.admin.title')}>
      {list.map((c) => (
        <ListRow
          key={c._id}
          leading={<CampaignLogo look={c.look} size="sm" />}
          title={c.look.name}
          subtitle={c.joined ? t('campaign.admin.placeIn') : t('campaign.admin.placeAdd', { perk: c.perk })}
          onPress={() =>
            c.joined
              ? router.push(`/manage/admin/campaigns/${c._id}` as Href)
              : confirm({
                  title: t('campaign.admin.addConfirm', { name: place.name, brand: c.look.name }),
                  body: t('campaign.admin.addBody'),
                  action: t('campaign.admin.add'),
                  destructive: false,
                  onConfirm: () => void act(() => add({ campaignId: c._id, placeId: place._id }), t('campaign.admin.added', { name: place.name })),
                })
          }
        />
      ))}
    </Section>
  );
}

/**
 * "Löschen": the Place into the bin with its events, series and deals. The ask names what goes along (its next events
 * and deals as its relations know them), and who would notice: its team in Mein Place, a claim link we sent it.
 */
function PlaceBin({ place, done }: { place: Place; done: () => void }) {
  // The clock of `Connected` (thing.tsx), so both share one subscription.
  const now = queryClock(useNow(MIN), 10 * MIN);
  const rels = useKept(useQuery(api.relations.of, { kind: 'place', id: place._id, now }));
  const outreach = useQuery(api.outreach.detail, { placeId: place._id });
  const events = rels?.filter((r) => r.kind === 'event').length ?? 0;
  const deals = rels?.filter((r) => r.kind === 'deal').length ?? 0;
  // The relations show the next five events at most.
  const among = [events && t(events >= 5 ? 'bin.place.eventsMany' : 'bin.place.events', { count: events }), deals && t('bin.count.deal', { count: deals })].filter(Boolean).join(t('bin.place.and'));
  const body = [
    t('bin.place.body'),
    among && t('bin.place.among', { list: among }),
    place.organizerId && !place.isHouse && t('bin.place.team', { venue: place.organizerName ?? t('manage.admin.unknown') }),
    outreach?.code && t('bin.place.claim'),
  ];
  return <BinButton kind="place" id={place._id} title={place.name} body={body.filter(Boolean).join(' ')} onDone={done} />;
}

function PlacePage({ place, done }: { place: Place; done: () => void }) {
  const router = useRouter();
  const go = (path: string) => () => router.push(path as Href);
  const org = place.organizerId;
  return (
    <>
      <PlaceTile placeId={place._id} note={place.status === 'hidden' ? { text: t('manage.venues.place.hidden') } : place.stale ? { text: t('manage.venues.place.stale'), light: 'wait' } : null}>{() => <Ours place={place} />}</PlaceTile>
      <TipSection kind="place" id={place._id} />
      <LinksSection placeId={place._id} />
      <Campaigns place={place} />
      <Section>
        {org ? <ListRow icon="add" title={t('manage.admin.eventHere')} onPress={go(`/manage/${org}/event/new?place=${place._id}`)} /> : null}
        <ListRow icon="external" title={t('manage.venues.place.guestPage')} onPress={go(`/p/${place._id}`)} />
      </Section>
      <PlaceBin place={place} done={done} />
    </>
  );
}

/** A place as a pane or a pushed page: `id === 'new'` is the short create form, otherwise the place's page. */
export function PlacePane({ id, swap, done }: PaneProps) {
  const [now] = useState(() => Date.now());
  const place = useQuery(api.adminContent.place, id === 'new' ? 'skip' : { placeId: id, now });
  if (id === 'new') return <Create swap={swap} />;
  if (place === undefined) return <PageSkeleton />;
  if (!place) return <NotFound back={t('common.goBack')} onBack={() => done(true)} />;
  // Mounted once the place has loaded, so the site's fields start from its values.
  return <PlacePage key={place._id} place={place} done={() => done(true)} />;
}

/** /manage/admin/place/<id|new>: the page of any place, also one without a venue. */
export function AdminPlace({ id }: { id: string }) {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/manage/admin/organizers' as Href));
  return (
    <AdminScreen title={t(id === 'new' ? 'manage.admin.newPlace' : 'manage.venues.place.title')} section="organizers" opened thing={{ kind: 'place', id }}>
      <PlacePane key={id} id={id} swap={(next) => router.replace(`/manage/admin/place/${next}` as Href)} done={back} />
    </AdminScreen>
  );
}

/** /manage/admin/place-site/<id>: the size of a big site and its entrances, on a page of its own (a map and a row per entrance). */
export function AdminPlaceSite({ id }: { id: string }) {
  const router = useRouter();
  const place = useQuery(api.adminContent.place, { placeId: id });
  const back = () => (router.canGoBack() ? router.back() : router.replace(`/manage/admin/place/${id}` as Href));
  return (
    <AdminScreen title={t('manage.venues.place.siteTitle')} section="organizers">
      {place === undefined ? <PageSkeleton /> : place ? <Site key={place._id} place={place} onDone={back} /> : <NotFound back={t('common.goBack')} onBack={back} />}
    </AdminScreen>
  );
}
