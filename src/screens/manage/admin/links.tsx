import { useQuery } from 'convex/react';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { sourceText } from '@/components/link-card';
import { Message } from '@/components/screen-state';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';
import { DEFAULT_CITY_NAME } from '@/utils/entry';

import { AddLinkSheet, LinkSheet, linkTitle } from '../links';
import { cols, ItemList } from './list';
import { AdminScreen, ListSkeleton, Thumb, ThumbIcon } from './panes';

/**
 * /manage/admin/links: every link of the city with its picture, whose it is and whether it is in Discover. "Neu" adds one
 * about the city itself; a tap opens the link's settings on a sheet.
 */
export function AdminLinks() {
  // The admin's current region (Account).
  const { slug, city } = useCity();
  const links = useQuery(api.links.adminList, { citySlug: slug });
  const [openId, setOpenId] = useState<string>();
  const [adding, setAdding] = useState(false);
  const open = links?.find((l) => l._id === openId);
  const add = { label: t('manage.shell.links.add'), onPress: () => setAdding(true) };
  const cityName = city?.name ?? DEFAULT_CITY_NAME;

  return (
    <AdminScreen title={t('links.edit.admin')} section="links" broad add={add} line={links?.length ? t('manage.more.links.all', { count: links.length, shown: links.filter((l) => l.inFeed).length }) : undefined}>
      {!links ? (
        <ListSkeleton />
      ) : (
        <ItemList
          columns={cols(['name', 6], ['who', 3], ['about', 3])}
          filters={[
            { tag: 'feed', label: t('manage.shell.links.inFeed') },
            { tag: 'city', label: cityName },
          ]}
          footer={t('links.edit.adminHint', { city: cityName })}
          empty={<Message icon="calm-blob" title={t('manage.more.links.emptyTitle')} body={t('links.edit.empty')} action={add} />}
          items={links.map((l) => ({
            key: l._id,
            lead: (small) => (l.image ? <Thumb image={l.image} kind="place" seed={l._id} small={small} /> : <ThumbIcon icon="link" small={small} />),
            title: linkTitle(l),
            line: l.pending ? t('links.edit.reading') : sourceText(l),
            cells: [l.about?.name ?? t('links.edit.city')],
            find: l.about?.name,
            badge: l.inFeed ? { label: t('manage.shell.links.inFeed'), tone: 'live' } : null,
            tags: [l.inFeed ? 'feed' : '', l.about ? '' : 'city'],
            onPress: () => setOpenId(l._id),
          }))}
        />
      )}
      {open ? <LinkSheet key={open._id} link={open} asAdmin onClose={() => setOpenId(undefined)} /> : null}
      {adding ? <AddLinkSheet target={{ citySlug: slug }} onClose={() => setAdding(false)} /> : null}
    </AdminScreen>
  );
}
