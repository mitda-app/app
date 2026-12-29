import { useQuery } from 'convex/react';
import { useMemo, useState } from 'react';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { MenuPill } from '@/components/menu-pill';
import { Message } from '@/components/screen-state';
import { Thumb } from '@/components/thumb';
import { useCities } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';

import { ItemList } from './list';
import { AdminScreen, ListOrDetail, ListSkeleton, useSelection, type PaneProps } from './panes';
import { CreateVenue } from './venues/create';
import { byMove, nextStep, stuckFor } from './venues/status';
import { stepWhat } from './venues/step';
import { Journey } from './venues/tile';
import { VenuePane } from './venues/venue';

const path = (id: string) => `/manage/admin/organizer/${id}`;

function OrganizerPane(props: PaneProps) {
  return props.id === 'new' ? <CreateVenue swap={props.swap} /> : <VenuePane {...props} />;
}

/** "Wer braucht mich?": the venues by whose move it is, each with what comes next; the step's buttons are on its page. */
function List({ initial }: { initial?: string }) {
  const { selected, open, swap, done } = useSelection(initial, path);
  const cities = useCities();
  const [citySlug, setCitySlug] = useState<string>();
  const [search, setSearch] = useState('');
  // Ticks, rounded to the hour ("hängt seit" counts whole days), so the subscription is shared and moves on.
  const now = queryClock(useNow(), HOUR);
  // A new search or city keeps the rows on screen until the new ones are in.
  const found = useQuery(api.adminContent.venues, { citySlug, text: search || undefined, now });
  const venues = useKept(found);
  // Sorted once per answer, not on every pick.
  const rows = useMemo(() => byMove(venues ?? []), [venues]);
  const add = { label: t('manage.admin.newVenue'), onPress: () => open('new') };

  return (
    <AdminScreen title={t('manage.venues.title')} section="organizers" add={add} thing={selected ? { kind: 'venue', id: selected } : undefined} detail={selected ? <OrganizerPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!venues ? (
        <ListSkeleton />
      ) : (
        <ItemList
          names={{ line: t('manage.frame.col.next'), with: t('manage.frame.col.steps'), when: t('manage.frame.col.since') }}
          search={t('manage.venues.search')}
          onSearch={setSearch}
          filters={(['venue', 'none'] as const).map((tag) => ({ tag, label: t(`manage.venues.move.${tag}`) }))}
          tools={
            cities && cities.length > 1 ? (
              <MenuPill
                label={cities.find((c) => c.slug === citySlug)?.name ?? t('manage.venues.allCities')}
                active={!!citySlug}
                sections={[{ options: cities.map((c) => ({ value: c.slug, label: c.name })) }]}
                selected={citySlug ? [citySlug] : []}
                onSelect={(next) => setCitySlug(next === citySlug ? undefined : next)}
              />
            ) : null
          }
          selected={selected}
          // Only on its own answer: the kept rows of a search that found nothing are no empty list.
          empty={search || citySlug || !found ? undefined : <Message icon="calm-blob" title={t('manage.venues.empty')} action={add} />}
          items={rows.map((v) => {
            const step = nextStep(v);
            const move = step.who ?? 'none';
            // "Since when" is the stage's age: said only for a step that is the stage (a message or an entry came later).
            const stuck = step.kind === 'publish' || step.kind === 'profile' || step.kind === 'post' ? stuckFor(v.stage, v.stuckDays) : null;
            const since = stuck && t(`manage.venues.stuck.${stuck.key}`, { count: stuck.count });
            return {
              key: v._id,
              lead: (small) => <Thumb image={v.image} kind="place" seed={v._id} small={small} />,
              title: v.name,
              line: stepWhat(v),
              // What it hangs together with is its own Place, which it already looks like; how far it has come says more.
              aside: <Journey journey={v.journey} />,
              when: since || undefined,
              at: stuck ? v.stageAt : undefined,
              badge: v.status === 'suspended' ? { label: t('manage.venues.suspended'), tone: 'alert' } : move === 'us' ? { label: t('manage.venues.ours'), tone: 'wait' } : { label: t(`manage.venues.level.${v.trust}`), tone: 'muted' },
              tags: [move],
              onPress: () => open(v._id),
            };
          })}
        />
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
      kind="venue"
      title={t(selected === 'new' ? 'manage.admin.newVenue' : 'manage.venues.venue')}
      pane={OrganizerPane}
      list={<List initial={selected} />}
    />
  );
}
