import { useQuery } from 'convex/react';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Section } from '@/components/form';
import { Message } from '@/components/screen-state';
import { t } from '@/i18n';

import { LinkRow, LinksSection } from '../links';
import { AdminScreen, ListSkeleton } from './panes';

const CITY = 'chemnitz';

/** /manage/admin/links: links about the city (they start in Discover), then every link of the city with its Discover switch. */
export function AdminLinks() {
  const links = useQuery(api.links.adminList, { citySlug: CITY });
  const [openId, setOpenId] = useState<string>();

  return (
    <AdminScreen title={t('links.edit.admin')} section="links">
      <LinksSection citySlug={CITY} />
      {!links ? (
        <ListSkeleton />
      ) : links.length === 0 ? (
        <Message icon="link" title={t('links.edit.admin')} body={t('links.edit.empty')} />
      ) : (
        <Section title={t('links.edit.all')} footer={t('links.edit.adminHint')}>
          {links.map((l) => (
            <LinkRow
              key={l._id}
              link={l}
              asAdmin
              about={l.about?.name ?? t('links.edit.city')}
              open={l._id === openId}
              onToggle={() => setOpenId(l._id === openId ? undefined : l._id)}
            />
          ))}
        </Section>
      )}
    </AdminScreen>
  );
}
