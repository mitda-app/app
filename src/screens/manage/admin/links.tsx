import { useQuery } from 'convex/react';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { ThumbIcon } from '@/components/form';
import { sourceText } from '@/components/link-card';
import { Message } from '@/components/screen-state';
import { Thumb } from '@/components/thumb';
import { useCity } from '@/hooks/use-city';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { formatAgo } from '@/utils/format';

import { AddLinkSheet, linkTitle } from '../links';
import { ItemList } from './list';
import { AdminScreen, ListOrDetail, ListSkeleton, useSelection } from './panes';
import { LinkPane } from './panels';
import { kindName } from './thing';

const path = (id: string) => `/manage/admin/links?id=${id}`;

function List({ initial }: { initial?: string }) {
  // The admin's current region (Account).
  const { slug, city } = useCity();
  const { selected, open, swap, done } = useSelection(initial, path);
  const links = useQuery(api.links.adminList, { citySlug: slug });
  const [adding, setAdding] = useState(false);
  const add = { label: t('manage.shell.links.add'), onPress: () => setAdding(true) };
  const cityName = city?.name ?? DEFAULT_CITY_NAME;
  const now = useNow();

  return (
    <AdminScreen title={t('links.edit.admin')} section="links" add={add} thing={selected ? { kind: 'link', id: selected } : undefined} detail={selected ? <LinkPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!links ? (
        <ListSkeleton />
      ) : (
        <ItemList
          filters={[
            { tag: 'feed', label: t('manage.shell.links.inFeed') },
            { tag: 'city', label: cityName },
          ]}
          selected={selected}
          footer={t('links.edit.adminHint', { city: cityName })}
          empty={<Message icon="calm-blob" title={t('manage.more.links.emptyTitle')} body={t('links.edit.empty')} action={add} />}
          items={links.map((l) => ({
            key: l._id,
            lead: (small) => (l.image ? <Thumb image={l.image} kind="place" seed={l._id} small={small} /> : <ThumbIcon icon="link" small={small} />),
            title: linkTitle(l),
            line: l.pending ? t('links.edit.reading') : sourceText(l),
            with: [l.about && { kind: l.about.kind, id: l.about._id, title: l.about.name }],
            when: formatAgo(l.at, now),
            at: l.at,
            find: l.about?.name ?? cityName,
            badge: l.inFeed ? { label: t('manage.shell.links.inFeed'), tone: 'live' } : null,
            tags: [l.inFeed ? 'feed' : '', l.about ? '' : 'city'],
            onPress: () => open(l._id),
          }))}
        />
      )}
      {adding ? <AddLinkSheet target={{ citySlug: slug }} onClose={() => setAdding(false)} /> : null}
    </AdminScreen>
  );
}

/** /manage/admin/links (+ `?id=`): every link of the city, what it is about and whether it is in Discover. "Neu" adds one about the city itself. */
export function AdminLinks() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <ListOrDetail selected={id} path={path} section="links" kind="link" title={kindName('link')} pane={LinkPane} list={<List initial={id} />} />;
}
