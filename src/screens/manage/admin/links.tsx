import { useQuery } from 'convex/react';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';
import { DEFAULT_CITY_NAME } from '@/utils/entry';

import { LinkRow, LinkSheet, LinksSection } from '../links';
import { AdminScreen, ListSkeleton, MoreRow, StaggerRow, useShown } from './panes';

/**
 * /manage/admin/links: the links about the city on top (with the row that adds one), then every link of the city as a
 * row that says whose it is and whether it is in Discover. A tap opens the link's settings on a sheet.
 */
export function AdminLinks() {
  // The admin's current region (Account).
  const { slug, city } = useCity();
  const links = useQuery(api.links.adminList, { citySlug: slug });
  const { shown, rest, more } = useShown(links ?? []);
  const [openId, setOpenId] = useState<string>();
  const open = links?.find((l) => l._id === openId);

  return (
    <AdminScreen title={t('links.edit.admin')} section="links">
      <LinksSection citySlug={slug} />
      {!links ? (
        <ListSkeleton />
      ) : links.length === 0 ? (
        <Message icon="calm-blob" title={t('manage.more.links.emptyTitle')} body={t('links.edit.empty')} />
      ) : (
        <Section title={t('manage.more.links.all', { count: links.length, shown: links.filter((l) => l.inFeed).length })} footer={t('links.edit.adminHint', { city: city?.name ?? DEFAULT_CITY_NAME })}>
          {shown.map((l, i) => (
            <StaggerRow key={l._id} index={i}>
              <LinkRow link={l} asAdmin about={l.about?.name ?? t('links.edit.city')} onPress={() => setOpenId(l._id)} />
            </StaggerRow>
          ))}
          {/* Only while rows wait: an empty child would still get the section's hairline. */}
          {rest > 0 ? <MoreRow key="more" rest={rest} onPress={more} /> : null}
        </Section>
      )}
      {open ? <LinkSheet key={open._id} link={open} asAdmin onClose={() => setOpenId(undefined)} /> : null}
    </AdminScreen>
  );
}
