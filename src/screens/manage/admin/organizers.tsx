import { useQuery } from 'convex/react';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Section } from '@/components/form';
import { MenuPill } from '@/components/menu-pill';
import { Swap } from '@/components/motion';
import { pageContent } from '@/components/page';
import { Message } from '@/components/screen-state';
import { useCities } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { t } from '@/i18n';

import { Actions, Block, countText } from '../page';
import { AdminScreen, ItemRow, ListOrDetail, ListSkeleton, SearchField, StaggerRow, ThumbIcon, useSelection, type PaneProps } from './panes';
import { CreateVenue } from './venues/create';
import { groups } from './venues/status';
import { statusLine, VenuePane } from './venues/venue';

function OrganizerPane(props: PaneProps) {
  return props.id === 'new' ? <CreateVenue swap={props.swap} /> : <VenuePane {...props} />;
}

/** "Wer braucht mich, und wen rufe ich an?": stuck venues first ("Hängt gerade", longest on top), then the rest. */
function List({ initial }: { initial?: string }) {
  const { wide, selected, open, swap, done } = useSelection(initial, (id) => `/manage/admin/organizer/${id}`);
  const cities = useCities();
  const [citySlug, setCitySlug] = useState<string>();
  const [search, setSearch] = useState('');
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => Date.now());
  // A new search or city keeps the rows on screen until the new ones are in.
  const venues = useKept(useQuery(api.adminContent.venues, { citySlug, text: search || undefined, now }));
  const filtered = !!(search || citySlug);
  const { stuck, running } = groups(venues ?? []);

  const rows = (list: typeof stuck) => (
    <Section>
      {list.map((o, i) => (
        <StaggerRow key={o._id} index={i}>
          <ItemRow
            thumb={<ThumbIcon icon="store" />}
            title={o.name}
            subtitle={statusLine(o)}
            badges={[
              { label: t(`manage.venues.level.${o.trust}`), tone: 'muted' },
              o.status === 'suspended' && { label: t('manage.venues.suspended'), tone: 'default' },
              o.waiting > 0 && { label: t('manage.venues.waitingBadge', { n: countText(o.waiting) }), tone: 'default' },
              o.unread > 0 && { label: t('manage.shell.unreadCount', { n: countText(o.unread) }), tone: 'default' },
            ]}
            selected={wide && o._id === selected}
            onPress={() => open(o._id)}
          />
        </StaggerRow>
      ))}
    </Section>
  );

  return (
    <AdminScreen
      title={t('manage.venues.title')}
      section="organizers"
      accessory={<Button variant="tonal" icon="add" label={t('manage.admin.new')} onPress={() => open('new')} />}
      detail={selected ? <OrganizerPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      <SearchField label={t('manage.venues.search')} onSearch={setSearch} />
      {cities && cities.length > 1 ? (
        <Actions>
          <MenuPill
            label={cities.find((c) => c.slug === citySlug)?.name ?? t('manage.venues.allCities')}
            active={!!citySlug}
            sections={[{ options: cities.map((c) => ({ value: c.slug, label: c.name })) }]}
            selected={citySlug ? [citySlug] : []}
            onSelect={(next) => setCitySlug(next === citySlug ? undefined : next)}
          />
        </Actions>
      ) : null}
      {!venues ? (
        <ListSkeleton />
      ) : (
        // Rows ↔ "nothing found": a cross-fade, not a jump.
        <Swap id={venues.length === 0 ? 'empty' : 'rows'} style={{ gap: pageContent.gap }}>
          {venues.length === 0 ? (
            <Message
              icon="store"
              title={t(filtered ? 'manage.admin.noResults' : 'manage.venues.empty')}
              body={filtered ? t('manage.admin.noResultsFiltered') : undefined}
              action={filtered ? undefined : { label: t('manage.admin.newVenue'), onPress: () => open('new') }}
            />
          ) : (
            <>
              {stuck.length > 0 ? <Block title={t('manage.venues.stuckTitle')}>{rows(stuck)}</Block> : null}
              {running.length > 0 ? <Block title={t('manage.venues.runningTitle')}>{rows(running)}</Block> : null}
            </>
          )}
        </Swap>
      )}
    </AdminScreen>
  );
}

/** /manage/admin/organizers (+ /manage/admin/organizer/<id|new>): every venue by "stuck longest"; a venue's page is its journey. */
export function AdminOrganizers({ selected }: { selected?: string }) {
  return (
    <ListOrDetail
      selected={selected}
      path={(id) => `/manage/admin/organizer/${id}`}
      section="organizers"
      title={t(selected === 'new' ? 'manage.admin.newVenue' : 'manage.venues.venue')}
      pane={OrganizerPane}
      list={<List initial={selected} />}
    />
  );
}
