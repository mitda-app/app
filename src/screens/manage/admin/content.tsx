import { BottomSheet } from '@expo/ui';
import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ListRow, reviewBadge, Section, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { MenuPill } from '@/components/menu-pill';
import { Message } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, space, touchTarget, type icons } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDate, formatTime, formatWeekdays } from '@/utils/format';

import { useToast } from '../toast';
import { ReasonForm, useRun } from './actions';
import { AdminScreen, ItemRow, ListSkeleton, SearchField, Thumb, ThumbIcon, useSelection } from './panes';
import { PlacePane } from './place';

type Tab = 'places' | 'events' | 'deals' | 'series';
type Scope = 'upcoming' | 'past' | 'all';
type Row = {
  id: string;
  title: string;
  subtitle: string;
  thumb: ReactNode;
  badges: (BadgeSpec | undefined | null | false)[];
  organizerId: string | null;
  /** Venue form of the item; places open the admin editor instead. */
  edit?: string;
  /** Guest-facing page. */
  page?: string;
  hide?: 'event' | 'deal' | 'place';
  place?: { hidden: boolean };
};

const TABS = (['places', 'events', 'deals', 'series'] as const).map((value) => ({ value, label: t(`manage.admin.tab.${value}`) }));
const STATUSES: Record<Tab, readonly string[]> = {
  places: ['published', 'hidden'],
  events: ['draft', 'published', 'cancelled', 'hidden'],
  deals: ['draft', 'active', 'paused'],
  series: ['active', 'ended'],
};
const NEW_KIND = { events: 'event', deals: 'deal', series: 'series' } as const;
const HIDE_REASONS = (['wrongInfo', 'outdated', 'duplicate', 'notAllowed'] as const).map((k) => t(`manage.admin.reasons.${k}`));
const dots = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' · ');
const muted = (label: string): BadgeSpec => ({ label, tone: 'muted' });

/** Row actions in one native sheet; "hide" asks for the reason in the same sheet (two sheets in a row don't chain on iOS). */
function RowSheet({ row, onClose }: { row: Row; onClose: () => void }) {
  const router = useRouter();
  const run = useRun();
  const hide = useMutation(api.admin.hide);
  const updatePlace = useMutation(api.admin.updatePlace);
  const [asking, setAsking] = useState(false);
  const placeId = row.id as Id<'places'>;
  const go = (path: string) => () => {
    onClose();
    router.push(path as Href);
  };
  const act = (action: () => Promise<unknown>, done: string) => () => {
    onClose();
    run(action, done);
  };
  const actions: (false | undefined | { icon: keyof typeof icons; label: string; onPress: () => void })[] = [
    row.place && { icon: 'shield', label: t('manage.admin.stillRight'), onPress: act(() => updatePlace({ placeId, verified: true }), t('manage.admin.verifiedDone')) },
    row.place?.hidden && { icon: 'eye', label: t('manage.admin.publish'), onPress: act(() => updatePlace({ placeId, status: 'published' }), t('manage.admin.published')) },
    row.hide && !row.place?.hidden && { icon: 'eyeOff', label: t('manage.admin.hide'), onPress: () => setAsking(true) },
    row.page ? { icon: 'external', label: t('manage.admin.openPage'), onPress: go(row.page) } : undefined,
    row.organizerId ? { icon: 'store', label: t('manage.admin.openVenue'), onPress: go(`/manage/admin/organizer/${row.organizerId}`) } : undefined,
    { icon: 'history', label: t('manage.admin.history'), onPress: go(`/manage/admin/log?target=${row.id}`) },
  ];
  return (
    <BottomSheet isPresented onDismiss={onClose}>
      {asking ? (
        <ReasonForm
          title={t('manage.admin.hideTitle', { name: row.title })}
          presets={HIDE_REASONS}
          action={t('manage.admin.hide')}
          onClose={onClose}
          onSubmit={(reason) => act(() => hide({ kind: row.hide!, id: row.id, reason }), t('manage.admin.hiddenDone'))()}
        />
      ) : (
        <View style={{ gap: space.md, paddingBottom: space.xl }}>
          <ThemedText variant="title" accessibilityRole="header" style={{ paddingHorizontal: space.lg }}>
            {row.title}
          </ThemedText>
          <Section>
            {actions.map((a) => (a ? <ListRow key={a.label} icon={a.icon} title={a.label} onPress={a.onPress} /> : null))}
          </Section>
        </View>
      )}
    </BottomSheet>
  );
}

/** Shown while curated content has no owner: without the house organizer admins can't open it in the venue forms. */
function House({ missing }: { missing: boolean }) {
  const run = useRun();
  const ensureHouse = useMutation(api.adminContent.ensureHouse);
  const adoptCurated = useMutation(api.adminContent.adoptCurated);
  const adoptAll = async () => {
    const sum = { places: 0, events: 0 };
    // Each call moves up to 200 places and 200 events; the cap only guards against a server that never finishes.
    for (let i = 0; i < 50; i++) {
      const batch = await adoptCurated({});
      sum.places += batch.places;
      sum.events += batch.events;
      if (!batch.more) break;
    }
    return sum;
  };
  return (
    <Section title={t('manage.admin.houseTitle')} footer={t('manage.admin.houseHint')}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, padding: space.lg }}>
        {missing ? <Button variant="tonal" icon="add" label={t('manage.admin.houseCreate')} onPress={() => run(() => ensureHouse({}), t('manage.admin.houseCreated'))} /> : null}
        <Button variant="tonal" label={t('manage.admin.adopt')} onPress={() => run(adoptAll, (sum) => t('manage.admin.adopted', sum))} />
      </View>
    </Section>
  );
}

function List({ initial, initialStale }: { initial?: string; initialStale: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const { wide, selected, open, swap, done } = useSelection(initial, (id) => `/manage/admin/place/${id}`);
  const [now] = useState(() => Date.now());
  const [tab, setTab] = useState<Tab>('places');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>();
  const [organizerId, setOrganizerId] = useState<Id<'organizers'>>();
  const [scope, setScope] = useState<Scope>('upcoming');
  const [flags, setFlags] = useState({ noImage: false, stale: initialStale, review: false });
  const [menu, setMenu] = useState<Row>();

  const organizers = useQuery(api.admin.organizers);
  const house = useQuery(api.adminContent.houseOrganizer, {});
  const review = flags.review ? ('pending' as const) : undefined;
  const places = useQuery(
    api.adminContent.places,
    tab === 'places'
      ? { search, now, filter: { status: status as 'published' | 'hidden' | undefined, organizerId, noImage: flags.noImage || undefined, stale: flags.stale || undefined, review: flags.review || undefined } }
      : 'skip',
  );
  const events = useQuery(
    api.adminContent.events,
    tab === 'events'
      ? { search, now, scope, filter: { status: status as 'draft' | 'published' | 'cancelled' | 'hidden' | undefined, organizerId, noImage: flags.noImage || undefined, review } }
      : 'skip',
  );
  const deals = useQuery(api.adminContent.deals, tab === 'deals' ? { search, filter: { status: status as 'draft' | 'active' | 'paused' | undefined, organizerId, review } } : 'skip');
  const series = useQuery(api.adminContent.series, tab === 'series' ? { search, filter: { status: status as 'active' | 'ended' | undefined, organizerId, review } } : 'skip');

  const rows: Row[] | undefined =
    tab === 'places'
      ? places?.map((p) => ({
          id: p._id,
          title: p.name,
          subtitle: dots(p.address, p.organizerName),
          thumb: <Thumb image={p.image} kind="place" seed={p._id} categories={p.categories} />,
          badges: [
            p.status === 'hidden' && muted(t('manage.shell.hidden')),
            p.pendingChange && { label: t('manage.shell.changePending'), tone: 'default' as const },
            p.stale && { label: t('manage.admin.staleBadge'), tone: 'default' as const },
            p.isHouse && muted(t('manage.admin.house')),
          ],
          organizerId: p.organizerId,
          page: `/p/${p._id}`,
          hide: 'place' as const,
          place: { hidden: p.status === 'hidden' },
        }))
      : tab === 'events'
        ? events?.map((e) => ({
            id: e._id,
            title: e.title,
            subtitle: dots(`${formatDate(e.startsAt)}, ${formatTime(e.startsAt)}`, e.placeName, e.organizerName),
            thumb: <Thumb image={e.image} kind="event" seed={e._id} categories={e.categories} />,
            badges: [reviewBadge(e.review, e.status), !e.organizerId && muted(t('manage.admin.noVenue'))],
            organizerId: e.organizerId,
            edit: e.organizerId ? `/manage/${e.organizerId}/event/${e._id}` : undefined,
            page: `/e/${e._id}`,
            hide: e.status === 'hidden' ? undefined : ('event' as const),
          }))
        : tab === 'deals'
          ? deals?.map((d) => ({
              id: d._id,
              title: d.title,
              subtitle: dots(d.placeName, d.organizerName),
              thumb: <ThumbIcon icon="deal" />,
              badges: [reviewBadge(d.review, d.status)],
              organizerId: d.organizerId,
              edit: d.organizerId ? `/manage/${d.organizerId}/deal/${d._id}` : undefined,
              page: `/p/${d.placeId}`,
              hide: 'deal' as const,
            }))
          : series?.map((s) => ({
              id: s._id,
              title: s.title,
              subtitle: dots(t(`manage.admin.freq.${s.freq}`), formatWeekdays([s.weekday]), s.startTime, s.placeName, s.organizerName),
              thumb: <ThumbIcon icon="repeat" />,
              badges: [reviewBadge(s.review, s.status), s.status === 'ended' && muted(t('manage.admin.ended'))],
              organizerId: s.organizerId,
              edit: `/manage/${s.organizerId}/series/${s._id}`,
            }));

  const venueName = organizers?.find((o) => o._id === organizerId)?.name;
  const filtered = !!(search || status || organizerId || flags.noImage || flags.stale || flags.review);
  const reset = () => {
    setStatus(undefined);
    setOrganizerId(undefined);
    setFlags({ noImage: false, stale: false, review: false });
  };
  const flag = (key: keyof typeof flags) => (
    <Chip label={t(`manage.admin.flag.${key}`)} selected={flags[key]} onPress={() => setFlags({ ...flags, [key]: !flags[key] })} />
  );
  const create = () => {
    if (tab === 'places') return open('new');
    const venue = organizerId ?? house;
    if (venue) router.push(`/manage/${venue}/${NEW_KIND[tab]}/new` as Href);
    else toast.show(t('manage.admin.newNeedsHouse'));
  };
  const press = (row: Row) => (tab === 'places' ? open(row.id) : router.push((row.edit ?? row.page ?? '/manage/admin/content') as Href));

  return (
    <AdminScreen
      title={t('manage.admin.nav.content')}
      section="content"
      accessory={<Button variant="tonal" icon="add" label={t('manage.admin.new')} onPress={create} />}
      detail={tab === 'places' ? (selected ? <PlacePane key={selected} id={selected} swap={swap} done={done} /> : null) : undefined}>
      <Segmented
        options={TABS}
        value={tab}
        onChange={(next) => {
          setTab(next);
          setStatus(undefined);
        }}
      />
      <View style={{ gap: space.md }}>
        <SearchField label={t('manage.admin.search.content')} onSearch={setSearch} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, alignItems: 'center' }}>
          <MenuPill
            label={status ? t(`manage.admin.status.${status}`) : t('manage.admin.filter.status')}
            active={!!status}
            sections={[{ options: STATUSES[tab].map((value) => ({ value, label: t(`manage.admin.status.${value}`) })) }]}
            selected={status ? [status] : []}
            onSelect={(value) => setStatus(value === status ? undefined : value)}
          />
          <MenuPill
            label={venueName ?? t('manage.admin.filter.venue')}
            active={!!organizerId}
            sections={[{ options: (organizers ?? []).map((o) => ({ value: o._id, label: o.name })) }]}
            selected={organizerId ? [organizerId] : []}
            onSelect={(value) => setOrganizerId(value === organizerId ? undefined : (value as Id<'organizers'>))}
          />
          {tab === 'events' ? (
            <MenuPill
              label={t(`manage.admin.scope.${scope}`)}
              active={scope !== 'upcoming'}
              sections={[{ options: (['upcoming', 'past', 'all'] as const).map((value) => ({ value, label: t(`manage.admin.scope.${value}`) })) }]}
              selected={[scope]}
              onSelect={(value) => setScope(value as Scope)}
            />
          ) : null}
          {flag('review')}
          {tab === 'places' || tab === 'events' ? flag('noImage') : null}
          {tab === 'places' ? flag('stale') : null}
        </ScrollView>
        {tab === 'places' ? null : (
          <ThemedText variant="caption" tone="secondaryLabel" style={{ paddingHorizontal: space.xs }}>
            {venueName || house ? t('manage.admin.newAt', { name: venueName ?? t('manage.admin.houseName') }) : t('manage.admin.newNeedsHouse')}
          </ThemedText>
        )}
      </View>

      {house === null || rows?.some((r) => !r.organizerId) ? <House missing={house === null} /> : null}

      {!rows ? (
        <ListSkeleton />
      ) : rows.length === 0 ? (
        <Message
          icon="empty"
          title={t('manage.admin.noResults')}
          body={t(filtered ? 'manage.admin.noResultsFiltered' : 'manage.admin.noResultsEmpty')}
          action={filtered ? { label: t('manage.admin.resetFilters'), onPress: reset } : { label: t('manage.admin.new'), onPress: create }}
        />
      ) : (
        <Section footer={t(rows.length >= 200 ? 'manage.admin.rowsCapped' : 'manage.admin.rows', { count: rows.length })}>
          {rows.map((row) => (
            <ItemRow
              key={row.id}
              thumb={row.thumb}
              title={row.title}
              subtitle={row.subtitle}
              badges={row.badges}
              selected={wide && row.id === selected}
              onPress={() => press(row)}
              trailing={
                <Touchable
                  accessibilityRole="button"
                  accessibilityLabel={t('manage.admin.moreFor', { name: row.title })}
                  onPress={() => setMenu(row)}
                  style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="more" color={colors.secondaryLabel} />
                </Touchable>
              }
            />
          ))}
        </Section>
      )}
      {menu ? <RowSheet row={menu} onClose={() => setMenu(undefined)} /> : null}
    </AdminScreen>
  );
}

/** /manage/admin/content (+ /manage/admin/place/<id|new>): every place, event, deal and series; search, filters, create. */
export function AdminContent({ selected, filter }: { selected?: string; filter?: string }) {
  const { wide, swap, done } = useSelection(selected, (id) => `/manage/admin/place/${id}`);
  // Phone: the place editor is its own pushed screen.
  if (selected && !wide) {
    return (
      <AdminScreen title={t(selected === 'new' ? 'manage.admin.newPlace' : 'manage.admin.editPlace')} section="content" hero={false}>
        <PlacePane id={selected} swap={swap} done={done} />
      </AdminScreen>
    );
  }
  return <List initial={selected} initialStale={filter === 'stale'} />;
}
