// Programm (docs/tech/ADMIN.md "Rework v4"): everything that is listed. The week of events as days in rows, and
// series, deals and places as a switch on the same page; the picked event or place opens beside it on the desk.
import { useQuery } from 'convex/react';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Chip } from '@/components/chip';
import { ListRow, Section } from '@/components/form';
import { MenuPill } from '@/components/menu-pill';
import { Appear, slide, Swap } from '@/components/motion';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { manageLayout, space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';

import { SheetHost } from '../actions';
import { AdminScreen, ListOrDetail, SearchField, useSelection, VenueFilter } from '../panes';
import { PlacePane } from '../place';
import { Week } from './days';
import { Rows, type Kind } from './lists';
import { EventPane } from './pane';

const VIEWS = ['events', 'series', 'deals', 'places'] as const satisfies readonly Kind[];
const STATUSES: Record<Kind, readonly string[]> = {
  events: ['draft', 'published', 'cancelled', 'hidden'],
  series: ['active', 'ended'],
  deals: ['draft', 'active', 'paused'],
  places: ['published', 'hidden'],
};
const NO_FLAGS = { noImage: false, stale: false, review: false, gaps: false };
const p = (key: string, options?: Record<string, unknown>) => t(`manage.program.${key}`, options);
const viewOf = (view?: string): Kind => VIEWS.find((v) => v === view) ?? 'events';
const pathOf = (view: Kind) => (id: string) => (view === 'places' ? `/manage/admin/place/${id}` : `/manage/admin/event/${id}`);

function Program({ initial, view, day }: { initial?: string; view: Kind; day?: string }) {
  const router = useRouter();
  const toast = useToast();
  // On the desk an event's own address shows this list too: from there another view is the list's address.
  const onList = usePathname().endsWith('/program');
  const { wide, selected, open, swap, done } = useSelection(initial, pathOf(view));
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>();
  // A status is one view's (an event's "draft" is no place's): another view from the address (back, a link) drops it.
  const [statusView, setStatusView] = useState(view);
  if (statusView !== view) {
    setStatusView(view);
    setStatus(undefined);
  }
  const [organizerId, setOrganizerId] = useState<Id<'organizers'>>();
  const [flags, setFlags] = useState(NO_FLAGS);
  const [asking, setAsking] = useState(false);

  const organizers = useQuery(api.admin.organizers);
  const { slug } = useCity();
  const house = useQuery(api.adminContent.houseOrganizer, { citySlug: slug });
  const venue = organizerId ?? house;
  const venueName = organizers?.find((o) => o._id === organizerId)?.name;
  const newAt = venueName || house ? t('manage.admin.newAt', { name: venueName ?? t('manage.admin.houseName') }) : t('manage.admin.newNeedsHouse');

  const show = (next: Kind) => {
    if (next === view) return;
    setStatus(undefined);
    // The view is in the address, and the pick leaves it: an event is not a place.
    if (onList) router.setParams({ view: next, id: undefined } as object);
    else router.replace(`/manage/admin/program?view=${next}` as Href);
  };
  const reset = () => {
    setStatus(undefined);
    setOrganizerId(undefined);
    setFlags(NO_FLAGS);
  };
  const create = (kind: Kind) => () => {
    setAsking(false);
    // The quick form is a page of its own: nothing is appended to the week.
    if (kind === 'events') return router.push('/manage/admin/event/new' as Href);
    if (kind === 'places') {
      if (!wide || !onList) return router.push('/manage/admin/place/new' as Href);
      return router.setParams({ view: 'places', id: 'new' } as object);
    }
    // shortcut: a series and a deal are made in the venue's form (no quick form for them); the picked venue's, else the house organizer's.
    if (venue) router.push(`/manage/${venue}/${kind === 'deals' ? 'deal' : 'series'}/new` as Href);
    else toast.show(t('manage.admin.newNeedsHouse'));
  };
  // Which flags there are depends on the view: one that comes or goes fades, the others slide.
  const flag = (key: keyof typeof flags) => (
    <Appear>
      <Chip label={t(`manage.admin.flag.${key}`)} selected={flags[key]} onPress={() => setFlags({ ...flags, [key]: !flags[key] })} />
    </Appear>
  );
  const pictures = view === 'places' || view === 'events';
  // One object per filter state: the week's memoized days and the list's key compare it.
  const filter = useMemo(
    () => ({ search, status, organizerId, noImage: pictures && flags.noImage, stale: view === 'places' && flags.stale, review: flags.review, gaps: view === 'places' && flags.gaps }),
    [search, status, organizerId, pictures, flags, view],
  );
  const week = view === 'events' && !search;
  const views = VIEWS.map((v) => <Chip key={v} label={t(`manage.admin.tab.${v}`)} selected={v === view} onPress={() => show(v)} />);
  const field = <SearchField label={p('search')} onSearch={setSearch} autoFocus={false} />;
  const filters = (
    <>
      {view === 'places' ? flag('stale') : null}
      {view === 'places' ? flag('gaps') : null}
      {flag('review')}
      {pictures ? flag('noImage') : null}
      <MenuPill
        label={status ? t(`manage.admin.status.${status}`) : t('manage.admin.filter.status')}
        active={!!status}
        sections={[{ options: STATUSES[view].map((value) => ({ value, label: t(`manage.admin.status.${value}`) })) }]}
        selected={status ? [status] : []}
        onSelect={(value) => setStatus(value === status ? undefined : value)}
      />
      <VenueFilter organizers={organizers} value={organizerId} onChange={setOrganizerId} />
    </>
  );

  return (
    <AdminScreen
      title={p('title')}
      section="program"
      add={{ label: t('manage.admin.newEntry'), onPress: () => setAsking(true) }}
      detail={view === 'events' ? (selected ? <EventPane key={selected} id={selected} swap={swap} done={done} /> : null) : view === 'places' ? (selected ? <PlacePane key={selected} id={selected} swap={swap} done={done} /> : null) : undefined}
      broad>
      {wide ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
          {views}
          <View style={{ width: manageLayout.search }}>{field}</View>
          {filters}
        </View>
      ) : (
        <View style={{ gap: space.md }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, alignItems: 'center' }}>
            {views}
          </ScrollView>
          {field}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, alignItems: 'center' }}>
            {filters}
          </ScrollView>
        </View>
      )}

      {/* The filters above come and go with the view: what follows glides to its place. Another view, or the week
          giving way to a search's hits, is a cross-fade. */}
      <Animated.View layout={slide}>
        <Swap id={week ? 'week' : view}>
          {week ? (
            <Week wide={wide} filter={filter} selected={selected} onOpen={open} day={day} />
          ) : (
            <Rows view={view} filter={filter} selected={selected} open={open} onReset={reset} onNew={() => setAsking(true)} />
          )}
        </Swap>
      </Animated.View>

      {asking ? (
        <SheetHost onClose={() => setAsking(false)}>
          <Sheet title={p('newTitle')} onClose={() => setAsking(false)}>
            <Section footer={newAt}>
              <ListRow icon="calendar" title={p('newEvent')} onPress={create('events')} />
              <ListRow icon="repeat" title={p('newSeries')} onPress={create('series')} />
              <ListRow icon="deal" title={p('newDeal')} onPress={create('deals')} />
              <ListRow icon="place" title={p('newPlace')} onPress={create('places')} />
            </Section>
          </Sheet>
        </SheetHost>
      ) : null}
    </AdminScreen>
  );
}

/**
 * /manage/admin/program (`view`: events | series | deals | places) and, with `selected`, the route of the picked
 * thing: an event's page (/manage/admin/event/<id>), or a place's when the view is `places`. On the desk the list
 * stays and the thing opens beside it.
 */
export function AdminProgram({ view, selected, day }: { view?: string; selected?: string; day?: string }) {
  const start = viewOf(view);
  return (
    <ListOrDetail
      selected={selected}
      path={pathOf(start)}
      section="program"
      title={start === 'places' ? t(selected === 'new' ? 'manage.admin.newPlace' : 'manage.admin.editPlace') : p('event')}
      pane={start === 'places' ? PlacePane : EventPane}
      list={<Program initial={selected} view={start} day={day} />}
    />
  );
}
