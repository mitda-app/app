import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ListRow, reviewBadge, Section, type BadgeSpec } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { MenuPill } from '@/components/menu-pill';
import { Appear, slide, Swap, useFadeThrough } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { colors, space, type icons } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';
import { formatDate, formatTime, formatWeekdays } from '@/utils/format';

import { Actions } from '../page';
import { ReasonForm, SheetHost, useRowAction } from './actions';
import { OsmHours } from './osm-hours';
import { AdminScreen, dots, ItemRow, ListOrDetail, ListSkeleton, SearchField, StaggerRow, Thumb, ThumbIcon, useSelection, VenueFilter } from './panes';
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
  /** The place an event or deal is at: the sheet jumps there. */
  placeId?: string | null;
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
const muted = (label: string): BadgeSpec => ({ label, tone: 'muted' });

/** Row actions in one native sheet; "hide" asks for the reason in the same sheet (two sheets in a row don't chain on iOS). */
function RowSheet({ row, onClose }: { row: Row; onClose: () => void }) {
  const router = useRouter();
  const run = useRowAction();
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
  const actions: (false | null | undefined | { icon: keyof typeof icons; label: string; onPress: () => void })[] = [
    row.place && { icon: 'shield', label: t('manage.admin.stillRight'), onPress: act(() => updatePlace({ placeId, verified: true }), t('manage.admin.verifiedDone')) },
    row.place?.hidden && { icon: 'eye', label: t('manage.admin.publish'), onPress: act(() => updatePlace({ placeId, status: 'published' }), t('manage.admin.published')) },
    row.hide && !row.place?.hidden && { icon: 'eyeOff', label: t('manage.admin.hide'), onPress: () => setAsking(true) },
    !!row.place && !!row.organizerId && { icon: 'add', label: t('manage.admin.eventHere'), onPress: go(`/manage/${row.organizerId}/event/new?place=${row.id}`) },
    row.placeId ? { icon: 'place', label: t('manage.admin.openPlace'), onPress: go(`/manage/admin/place/${row.placeId}`) } : undefined,
    row.page ? { icon: 'external', label: t('manage.admin.openPage'), onPress: go(row.page) } : undefined,
    row.organizerId ? { icon: 'store', label: t('manage.admin.openVenue'), onPress: go(`/manage/admin/organizer/${row.organizerId}`) } : undefined,
    { icon: 'history', label: t('manage.admin.history'), onPress: go(`/manage/admin/log?target=${row.id}`) },
  ];
  return (
    <SheetHost onClose={onClose}>
      {asking ? (
        <ReasonForm
          onClose={onClose}
          title={t('manage.admin.hideTitle', { name: row.title })}
          presets={HIDE_REASONS}
          action={t('manage.admin.hide')}
          onSubmit={(reason) => act(() => hide({ kind: row.hide!, id: row.id, reason }), t('manage.admin.hiddenDone'))()}
        />
      ) : (
        <Sheet title={row.title} onClose={onClose}>
          <Section>
            {actions.map((a) => (a ? <ListRow key={a.label} icon={a.icon} title={a.label} onPress={a.onPress} /> : null))}
          </Section>
        </Sheet>
      )}
    </SheetHost>
  );
}

/** Shown while curated content has no owner: without the house organizer admins can't open it in the venue forms. */
function House({ missing }: { missing: boolean }) {
  const run = useRowAction();
  const ensureHouse = useMutation(api.adminContent.ensureHouse);
  const adoptCurated = useMutation(api.adminContent.adoptCurated);
  const { slug } = useCity();
  const adoptAll = async () => {
    const sum = { places: 0, events: 0 };
    // Each call moves up to 200 places and 200 events; the cap only guards against a server that never finishes.
    for (let i = 0; i < 50; i++) {
      const batch = await adoptCurated({ citySlug: slug });
      sum.places += batch.places;
      sum.events += batch.events;
      if (!batch.more) break;
    }
    return sum;
  };
  return (
    <Section title={t('manage.admin.houseTitle')} footer={t('manage.admin.houseHint')}>
      <Actions style={{ padding: space.lg }}>
        {missing ? <Button variant="tonal" icon="add" label={t('manage.admin.houseCreate')} onPress={() => run(() => ensureHouse({ citySlug: slug }), t('manage.admin.houseCreated'))} /> : null}
        <Button variant="tonal" label={t('manage.admin.adopt')} onPress={() => run(adoptAll, (sum) => t('manage.admin.adopted', sum))} />
      </Actions>
    </Section>
  );
}

function List({ initial, filter }: { initial?: string; filter?: string }) {
  const router = useRouter();
  const toast = useToast();
  const { wide, selected, open, swap, done } = useSelection(initial, (id) => `/manage/admin/place/${id}`);
  const [now] = useState(() => Date.now());
  const [tab, setTab] = useState<Tab>('places');
  const [search, setSearch] = useState('');
  // `?filter=gaps` ("Live-Orte mit unvollständigem Profil") opens with both set.
  const [status, setStatus] = useState<string | undefined>(filter === 'gaps' ? 'published' : undefined);
  const [organizerId, setOrganizerId] = useState<Id<'organizers'>>();
  const [scope, setScope] = useState<Scope>('upcoming');
  const [flags, setFlags] = useState({ noImage: false, stale: filter === 'stale', review: false, gaps: filter === 'gaps' });
  const [menu, setMenu] = useState<Row>();

  const organizers = useQuery(api.admin.organizers);
  const { slug } = useCity();
  const house = useQuery(api.adminContent.houseOrganizer, { citySlug: slug });
  const review = flags.review ? ('pending' as const) : undefined;
  // A new search or filter keeps the rows on screen until the new ones are in (no skeleton blink); another tab is another page (below).
  const places = useKept(useQuery(
    api.adminContent.places,
    tab === 'places'
      ? { search, now, filter: { status: status as 'published' | 'hidden' | undefined, organizerId, noImage: flags.noImage || undefined, stale: flags.stale || undefined, review: flags.review || undefined }, gaps: flags.gaps || undefined }
      : 'skip',
  ), tab);
  const events = useKept(useQuery(
    api.adminContent.events,
    tab === 'events'
      ? { search, now, scope, filter: { status: status as 'draft' | 'published' | 'cancelled' | 'hidden' | undefined, organizerId, noImage: flags.noImage || undefined, review } }
      : 'skip',
  ), tab);
  const deals = useKept(useQuery(api.adminContent.deals, tab === 'deals' ? { search, filter: { status: status as 'draft' | 'active' | 'paused' | undefined, organizerId, review } } : 'skip'), tab);
  const series = useKept(useQuery(api.adminContent.series, tab === 'series' ? { search, filter: { status: status as 'active' | 'ended' | undefined, organizerId, review } } : 'skip'), tab);

  const rows: Row[] | undefined = useMemo(
    () =>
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
              p.gaps.length > 0 && muted(t('manage.admin.gapsBadge', { count: p.gaps.length })),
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
              // What the feed would miss, at a glance: the sheet's "Ort bearbeiten" or the form fills it.
              badges: [
                reviewBadge(e.review, e.status),
                !e.organizerId && muted(t('manage.admin.noVenue')),
                !e.placeId && muted(t('manage.admin.noPlace')),
                e.categories.length === 0 && muted(t('manage.admin.noCategory')),
              ],
              placeId: e.placeId,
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
                placeId: d.placeId,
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
              })),
    [tab, places, events, deals, series],
  );
  // Another tab is another page: its rows fade through, and the skeleton only shows when the answer is slow (MOTION.md §3 "Reload").
  // Memoized, because the fade-through tells a new page by its identity; the page carries its tab for the list's key.
  const fresh = useMemo(() => rows && { tab, rows }, [tab, rows]);
  const { shown: page, pageStyle, skeletonStyle } = useFadeThrough(fresh, tab);
  const shown = page?.rows;

  const venueName = organizers?.find((o) => o._id === organizerId)?.name;
  const newAt = venueName || house ? t('manage.admin.newAt', { name: venueName ?? t('manage.admin.houseName') }) : t('manage.admin.newNeedsHouse');
  const filtered = !!(search || status || organizerId || flags.noImage || flags.stale || flags.review || flags.gaps);
  const reset = () => {
    setStatus(undefined);
    setOrganizerId(undefined);
    setFlags({ noImage: false, stale: false, review: false, gaps: false });
  };
  // Which flags there are depends on the tab: one that comes or goes fades, the others slide.
  const flag = (key: keyof typeof flags) => (
    <Appear>
      <Chip label={t(`manage.admin.flag.${key}`)} selected={flags[key]} onPress={() => setFlags({ ...flags, [key]: !flags[key] })} />
    </Appear>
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
        {/* The filters an admin reaches for most come first: the time range of events, then the places' checks
            ("Lange nicht geprüft", "Profil unvollständig"), what waits, and only then status and venue. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, alignItems: 'center' }}>
          {tab === 'events' ? (
            <Appear>
              <MenuPill
                label={t(`manage.admin.scope.${scope}`)}
                active={scope !== 'upcoming'}
                sections={[{ options: (['upcoming', 'past', 'all'] as const).map((value) => ({ value, label: t(`manage.admin.scope.${value}`) })) }]}
                selected={[scope]}
                onSelect={(value) => setScope(value as Scope)}
              />
            </Appear>
          ) : null}
          {tab === 'places' ? flag('stale') : null}
          {tab === 'places' ? flag('gaps') : null}
          {flag('review')}
          {tab === 'places' || tab === 'events' ? flag('noImage') : null}
          <MenuPill
            label={status ? t(`manage.admin.status.${status}`) : t('manage.admin.filter.status')}
            active={!!status}
            sections={[{ options: STATUSES[tab].map((value) => ({ value, label: t(`manage.admin.status.${value}`) })) }]}
            selected={status ? [status] : []}
            onSelect={(value) => setStatus(value === status ? undefined : value)}
          />
          <VenueFilter organizers={organizers} value={organizerId} onChange={setOrganizerId} />
        </ScrollView>
        {tab === 'places' ? null : (
          <Appear>
            <Swap id={newAt}>
              <ThemedText variant="caption" tone="secondaryLabel" style={{ paddingHorizontal: space.xs }}>
                {newAt}
              </ThemedText>
            </Swap>
          </Appear>
        )}
      </View>

      {house === null || shown?.some((r) => !r.organizerId) ? (
        <Appear>
          <House missing={house === null} />
        </Appear>
      ) : null}

      {/* What is above comes and goes with the tab: the list glides to its place. */}
      <Animated.View layout={slide}>
        {/* The old tab's rows are only a picture while the next ones load. */}
        <Animated.View style={pageStyle} pointerEvents={page === fresh ? 'auto' : 'none'}>
          {!shown ? (
            // First load: unseen, it only keeps the room for the skeleton over it.
            <ListSkeleton />
          ) : (
            // Rows ↔ "nothing found": a cross-fade, not a jump. Keyed by the tab, so the last tab's rows are gone at
            // once (unseen) instead of fading out under the page as it comes back.
            <Swap key={page?.tab} id={shown.length === 0 ? 'empty' : 'rows'}>
              {shown.length === 0 ? (
                <Message
                  icon="empty"
                  title={t('manage.admin.noResults')}
                  body={t(filtered ? 'manage.admin.noResultsFiltered' : 'manage.admin.noResultsEmpty')}
                  action={filtered ? { label: t('manage.admin.resetFilters'), onPress: reset } : { label: t('manage.admin.new'), onPress: create }}
                />
              ) : (
                <Section footer={t(shown.length >= 200 ? 'manage.admin.rowsCapped' : 'manage.admin.rows', { count: shown.length })}>
                  {shown.map((row, i) => (
                    <StaggerRow key={row.id} index={i}>
                      <ItemRow
                        thumb={row.thumb}
                        title={row.title}
                        subtitle={row.subtitle}
                        badges={row.badges}
                        selected={wide && row.id === selected}
                        onPress={() => press(row)}
                        trailing={<IconButton variant="plain" icon="more" iconSize="body" color={colors.secondaryLabel} label={t('manage.admin.moreFor', { name: row.title })} onPress={() => setMenu(row)} />}
                      />
                    </StaggerRow>
                  ))}
                </Section>
              )}
            </Swap>
          )}
        </Animated.View>
        {/* Only while there is nothing else to show: the first load, or a tab whose answer is slow (`useFadeThrough`). */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, skeletonStyle]}>
          <ListSkeleton />
        </Animated.View>
      </Animated.View>
      {tab === 'places' ? (
        <Appear>
          <OsmHours />
        </Appear>
      ) : null}
      {menu ? <RowSheet row={menu} onClose={() => setMenu(undefined)} /> : null}
    </AdminScreen>
  );
}

/** /manage/admin/content (+ /manage/admin/place/<id|new>): every place, event, deal and series; search, filters, create. */
export function AdminContent({ selected, filter }: { selected?: string; filter?: string }) {
  return (
    <ListOrDetail
      selected={selected}
      path={(id) => `/manage/admin/place/${id}`}
      section="content"
      title={t(selected === 'new' ? 'manage.admin.newPlace' : 'manage.admin.editPlace')}
      pane={PlacePane}
      list={<List initial={selected} filter={filter} />}
    />
  );
}
