import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { Chip } from '@/components/chip';
import { Section } from '@/components/form';
import { MenuPill } from '@/components/menu-pill';
import { Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { space } from '@/constants/theme';
import { useCities } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { countText } from '@/utils/format';

import { Actions } from '../page';
import { AdminScreen, ListOrDetail, ListSkeleton, MoreRow, SearchField, StaggerRow, useSelection, useShown, type PaneProps } from './panes';
import { CreateVenue } from './venues/create';
import { byMove, type Filter } from './venues/status';
import { VenueTile } from './venues/tile';
import { VenuePane } from './venues/venue';

const FILTERS: readonly Filter[] = ['us', 'stuck', 'all'];
const path = (id: string) => `/manage/admin/organizer/${id}`;

function OrganizerPane(props: PaneProps) {
  return props.id === 'new' ? <CreateVenue swap={props.swap} /> : <VenuePane {...props} />;
}

/**
 * The tiles of one filter, the first `LIST_STEP` mounted: every tile is a picture, the journey's marks and the step's
 * buttons with their calls, and all of them used to mount at once. Keyed by its filter, so another one starts at the top.
 */
function Tiles({ rows, selected, onOpen, onTalk }: { rows: FunctionReturnType<typeof api.adminContent.venues>; selected?: string; onOpen: (id: string) => void; onTalk: (id: string) => void }) {
  const { shown, rest, more } = useShown(rows);
  return (
    <View style={{ gap: space.md }}>
      {shown.map((v, i) => (
        <StaggerRow key={v._id} index={i}>
          <VenueTile v={v} selected={v._id === selected} onOpen={onOpen} onTalk={onTalk} />
        </StaggerRow>
      ))}
      {rest > 0 ? (
        <Section>
          <MoreRow rest={rest} onPress={more} />
        </Section>
      ) : null}
    </View>
  );
}

/** "Wer braucht mich?": the venues by whose move it is, each tile with its next action. */
function List({ initial }: { initial?: string }) {
  const router = useRouter();
  const { wide, selected, open, swap, done } = useSelection(initial, path);
  const cities = useCities();
  const [citySlug, setCitySlug] = useState<string>();
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<Filter>();
  // Ticks, rounded to the hour ("hängt seit" counts whole days), so the subscription is shared and moves on.
  const now = queryClock(useNow(), HOUR);
  // A new search or city keeps the tiles on screen until the new ones are in.
  const venues = useKept(useQuery(api.adminContent.venues, { citySlug, text: search || undefined, now }));
  const narrowed = !!(search || citySlug);
  // Sorted once per answer, not on every pick.
  const lists = useMemo(() => byMove(venues ?? []), [venues]);
  // Until a chip is picked: what waits on us, or everything when nothing does (and for a search, which looks everywhere).
  const filter = picked ?? (lists.us.length > 0 && !search ? 'us' : 'all');
  const shown = lists[filter];
  // Beside the list the conversation is always in view; on the phone it is the venue's own tab.
  const talk = (id: string) => (wide ? open(id) : router.push(`${path(id)}?tab=talk` as Href));

  return (
    <AdminScreen
      title={t('manage.venues.title')}
      section="organizers"
      add={{ label: t('manage.admin.newVenue'), onPress: () => open('new') }}
      detail={selected ? <OrganizerPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      <SearchField label={t('manage.venues.search')} onSearch={setSearch} />
      <Actions>
        {FILTERS.map((f) => (
          <Chip key={f} label={venues ? t('manage.venues.filterCount', { label: t(`manage.venues.filter.${f}`), n: countText(lists[f].length) }) : t(`manage.venues.filter.${f}`)} selected={f === filter} onPress={() => setPicked(f)} />
        ))}
        {cities && cities.length > 1 ? (
          <MenuPill
            label={cities.find((c) => c.slug === citySlug)?.name ?? t('manage.venues.allCities')}
            active={!!citySlug}
            sections={[{ options: cities.map((c) => ({ value: c.slug, label: c.name })) }]}
            selected={citySlug ? [citySlug] : []}
            onSelect={(next) => setCitySlug(next === citySlug ? undefined : next)}
          />
        ) : null}
      </Actions>
      {!venues ? (
        <ListSkeleton />
      ) : (
        // Another filter, or tiles ↔ "nothing here": a cross-fade, not a jump.
        <Swap id={shown.length === 0 ? `empty:${filter}` : filter}>
          {shown.length > 0 ? (
            <Tiles key={`${filter} ${search} ${citySlug}`} rows={shown} selected={selected} onOpen={open} onTalk={talk} />
          ) : filter !== 'all' ? (
            <Message icon="cheering-blob" title={t(`manage.venues.filterEmpty.${filter}`)} action={{ label: t('manage.venues.showAll'), onPress: () => setPicked('all') }} />
          ) : (
            <Message
              icon="store"
              title={t(narrowed ? 'manage.admin.noResults' : 'manage.venues.empty')}
              body={narrowed ? t('manage.admin.noResultsFiltered') : undefined}
              action={narrowed ? undefined : { label: t('manage.admin.newVenue'), onPress: () => open('new') }}
            />
          )}
        </Swap>
      )}
    </AdminScreen>
  );
}

/** /manage/admin/organizers (+ /manage/admin/organizer/<id|new>): every venue by whose move it is; a venue and its place are one page. */
export function AdminOrganizers({ selected }: { selected?: string }) {
  return (
    <ListOrDetail
      selected={selected}
      path={path}
      section="organizers"
      title={t(selected === 'new' ? 'manage.admin.newVenue' : 'manage.venues.venue')}
      pane={OrganizerPane}
      list={<List initial={selected} />}
    />
  );
}
